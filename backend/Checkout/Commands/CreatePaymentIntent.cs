using System.Security.Claims;
using api.Basket;
using api.Orders;
using api.Shared;
using Microsoft.EntityFrameworkCore;
using Stripe;

namespace api.Checkout.Commands;

public interface IPaymentIntentGateway
{
    Task<(string PaymentIntentId, string ClientSecret)> CreateAsync(
        long amountInCents,
        string currency,
        CancellationToken ct = default);

    Task<(string PaymentIntentId, string ClientSecret)> UpdateOrRecreateAsync(
        string existingPaymentIntentId,
        string? existingClientSecret,
        long amountInCents,
        string currency,
        CancellationToken ct = default);

    Task CancelAsync(string paymentIntentId, CancellationToken ct = default);
}

public sealed class StripePaymentIntentGateway(IConfiguration configuration) : IPaymentIntentGateway
{
    private PaymentIntentService CreateService()
    {
        var stripeKey = configuration["StripeSettings:SecretKey"];
        if (string.IsNullOrWhiteSpace(stripeKey))
            throw new InvalidOperationException("Stripe API key is not configured.");

        return new PaymentIntentService(new StripeClient(stripeKey));
    }

    public async Task<(string PaymentIntentId, string ClientSecret)> CreateAsync(
        long amountInCents,
        string currency,
        CancellationToken ct = default)
    {
        var service = CreateService();
        var intent = await service.CreateAsync(new PaymentIntentCreateOptions
        {
            Amount = amountInCents,
            Currency = currency,
            PaymentMethodTypes = ["card"]
        }, cancellationToken: ct);

        return (intent.Id, intent.ClientSecret);
    }

    public async Task<(string PaymentIntentId, string ClientSecret)> UpdateOrRecreateAsync(
        string existingPaymentIntentId,
        string? existingClientSecret,
        long amountInCents,
        string currency,
        CancellationToken ct = default)
    {
        var service = CreateService();
        try
        {
            var updated = await service.UpdateAsync(
                existingPaymentIntentId,
                new PaymentIntentUpdateOptions { Amount = amountInCents },
                cancellationToken: ct);

            return (updated.Id, updated.ClientSecret ?? existingClientSecret ?? string.Empty);
        }
        catch (StripeException ex) when (ex.StripeError?.Code == "resource_missing")
        {
            return await CreateAsync(amountInCents, currency, ct);
        }
    }

    public async Task CancelAsync(string paymentIntentId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(paymentIntentId))
            return;

        var service = CreateService();
        try
        {
            await service.CancelAsync(paymentIntentId, cancellationToken: ct);
        }
        catch (StripeException ex) when (ex.StripeError?.Code is "resource_missing" or "payment_intent_unexpected_state")
        {
            // Already cancelled, succeeded, or missing in Stripe — treat cancellation as idempotent.
        }
    }
}

public static class CreatePaymentIntent
{
    // BasketId kept optional in Request for backward payload compatibility but ALWAYS ignored for authorization (zero IDOR).
    public sealed record Request(string? BasketId, int? DeliveryMethodId, string? CouponCode = null);
    public sealed record Command(string UserId, int? DeliveryMethodId, string? CouponCode = null) : ICommand<Response>;

    public sealed record Response(
        string BasketId,
        string PaymentIntentId,
        string ClientSecret,
        long AmountInCents,
        decimal DiscountTotal = 0m);

    public sealed class Handler(
        IBasketStore basketStore,
        AppDbContext db,
        IPaymentIntentGateway paymentGateway) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var basket = await basketStore.GetAsync(command.UserId, ct);
            if (basket is null || basket.Items.Count == 0)
                return Result<Response>.BadRequest("Problem with your basket.");

            decimal shippingPrice = 0m;
            if (command.DeliveryMethodId.HasValue)
            {
                var delivery = await db.DeliveryMethods
                    .AsNoTracking()
                    .FirstOrDefaultAsync(d => d.Id == command.DeliveryMethodId.Value, ct);

                if (delivery is null)
                    return Result<Response>.BadRequest("Delivery method not found.");

                shippingPrice = delivery.Price;
            }

            var productIds = basket.Items
                .Select(i => i.ProductId)
                .Where(id => id > 0)
                .Distinct()
                .ToList();

            var productsById = await db.Products
                .AsNoTracking()
                .Where(p => productIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, ct);

            // Validate product existence and aggregate stock per product across all variants.
            var requestedByProduct = basket.Items
                .GroupBy(i => i.ProductId)
                .ToDictionary(g => g.Key, g => g.Sum(i => i.Quantity));

            foreach (var (productId, totalQty) in requestedByProduct)
            {
                if (!productsById.TryGetValue(productId, out var product))
                    return Result<Response>.BadRequest($"Product with id {productId} not found.");

                if (product.StockQuantity < totalQty)
                {
                    return Result<Response>.BadRequest(
                        $"Insufficient stock for '{product.Name}'. Available: {product.StockQuantity}.");
                }
            }

            var pricing = OrderPricingCalculator.Calculate(
                basket.Items,
                productsById,
                shippingPrice,
                command.CouponCode);

            if (pricing.AmountInCents <= 0)
                return Result<Response>.BadRequest("Order total must be greater than zero to create a payment intent.");

            try
            {
                var (intentId, clientSecret) = string.IsNullOrEmpty(basket.PaymentIntentId)
                    ? await paymentGateway.CreateAsync(pricing.AmountInCents, "usd", ct)
                    : await paymentGateway.UpdateOrRecreateAsync(
                        basket.PaymentIntentId,
                        basket.ClientSecret,
                        pricing.AmountInCents,
                        "usd",
                        ct);

                basket.PaymentIntentId = intentId;
                basket.ClientSecret = clientSecret;
            }
            catch (InvalidOperationException ex)
            {
                return Result<Response>.ServerError(ex.Message);
            }

            await basketStore.SaveAsync(basket, ct);

            return Result<Response>.Success(new Response(
                basket.Id,
                basket.PaymentIntentId!,
                basket.ClientSecret!,
                pricing.AmountInCents,
                pricing.DiscountTotal));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/checkout/payment-intent", async (
                Request request,
                ClaimsPrincipal user,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(
                    new Command(userId, request.DeliveryMethodId, request.CouponCode), ct);

                return result.ToHttpResult();
            })
            .WithTags("Checkout")
            .RequireAuthorization()
            .WithIdempotency()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status400BadRequest);
        }
    }
}
