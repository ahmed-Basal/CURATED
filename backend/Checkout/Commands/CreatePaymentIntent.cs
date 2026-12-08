using System.Security.Claims;
using api.Basket;
using api.Shared;
using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;
using Stripe;

namespace api.Checkout.Commands;

public static class CreatePaymentIntent
{
    public sealed record Request(string? BasketId, int? DeliveryMethodId);
    public sealed record Command(string UserId, string? BasketId, int? DeliveryMethodId) : ICommand<Response>;

    public sealed record Response(
        string BasketId,
        string PaymentIntentId,
        string ClientSecret,
        long AmountInCents);

    public sealed class Handler(
        IConnectionMultiplexer redis,
        AppDbContext db,
        IConfiguration configuration) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var basketId = string.IsNullOrWhiteSpace(command.BasketId)
                ? command.UserId
                : command.BasketId;

            var basket = await BasketRedisStore.GetAsync(redis, basketId);
            if (basket is null || basket.Items.Count == 0)
                return Result<Response>.BadRequest("Problem with your basket.");

            var stripeKey = configuration["StripeSettings:SecretKey"];
            if (string.IsNullOrWhiteSpace(stripeKey))
                return Result<Response>.ServerError("Stripe API key is not configured.");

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

            decimal subtotal = 0m;
            foreach (var item in basket.Items)
            {
                if (!productsById.TryGetValue(item.ProductId, out var product))
                    return Result<Response>.BadRequest($"Product with id {item.ProductId} not found.");

                subtotal += product.NewPrice * item.Quantity;
            }

            var amount = (long)((subtotal + shippingPrice) * 100);
            var stripeClient = new StripeClient(stripeKey);
            var paymentIntentService = new PaymentIntentService(stripeClient);

            if (string.IsNullOrEmpty(basket.PaymentIntentId))
            {
                var intent = await paymentIntentService.CreateAsync(new PaymentIntentCreateOptions
                {
                    Amount = amount,
                    Currency = "usd",
                    PaymentMethodTypes = ["card"]
                }, cancellationToken: ct);

                basket.PaymentIntentId = intent.Id;
                basket.ClientSecret = intent.ClientSecret;
            }
            else
            {
                try
                {
                    await paymentIntentService.UpdateAsync(
                        basket.PaymentIntentId,
                        new PaymentIntentUpdateOptions { Amount = amount },
                        cancellationToken: ct);
                }
                catch (StripeException ex) when (ex.StripeError?.Code == "resource_missing")
                {
                    var intent = await paymentIntentService.CreateAsync(new PaymentIntentCreateOptions
                    {
                        Amount = amount,
                        Currency = "usd",
                        PaymentMethodTypes = ["card"]
                    }, cancellationToken: ct);

                    basket.PaymentIntentId = intent.Id;
                    basket.ClientSecret = intent.ClientSecret;
                }
            }

            await BasketRedisStore.SaveAsync(redis, basket);

            return Result<Response>.Success(new Response(
                basket.Id,
                basket.PaymentIntentId!,
                basket.ClientSecret!,
                amount));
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
                    new Command(userId, request.BasketId, request.DeliveryMethodId), ct);

                return result.ToHttpResult();
            })
            .WithTags("Checkout")
            .RequireAuthorization()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status400BadRequest);
        }
    }
}
