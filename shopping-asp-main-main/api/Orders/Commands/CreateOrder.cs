using System.Security.Claims;
using api.Basket;
using api.Emails;
using api.Shared;
using FluentValidation;
using Hangfire;
using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;

namespace api.Orders.Commands;

public static class CreateOrder
{
    public sealed record AddressRequest(
        string FirstName,
        string LastName,
        string Street,
        string City,
        string State,
        string ZipCode);

    public sealed record Request(
        string? BasketId,
        int DeliveryMethodId,
        AddressRequest ShippingAddress,
        string? CouponCode = null);

    public sealed record Command(
        string UserId,
        string BuyerEmail,
        string? BasketId,
        int DeliveryMethodId,
        AddressRequest ShippingAddress,
        string? CouponCode = null) : ICommand<Response>;

    public sealed record Response(
        int Id,
        string BuyerEmail,
        string Status,
        decimal Subtotal,
        decimal ShippingPrice,
        decimal Total,
        DateTime OrderDate,
        string? EmailTrackingId);

    public sealed class Validator : AbstractValidator<Request>
    {
        public Validator()
        {
            RuleFor(x => x.DeliveryMethodId).GreaterThan(0);
            RuleFor(x => x.ShippingAddress).NotNull();
            RuleFor(x => x.ShippingAddress.FirstName).NotEmpty().MaximumLength(100);
            RuleFor(x => x.ShippingAddress.LastName).NotEmpty().MaximumLength(100);
            RuleFor(x => x.ShippingAddress.Street).NotEmpty().MaximumLength(200);
            RuleFor(x => x.ShippingAddress.City).NotEmpty().MaximumLength(100);
            RuleFor(x => x.ShippingAddress.State).NotEmpty().MaximumLength(100);
            RuleFor(x => x.ShippingAddress.ZipCode).NotEmpty().MaximumLength(30);
        }
    }

    public sealed class Handler(
        IConnectionMultiplexer redis,
        AppDbContext db,
        IBackgroundJobClient jobs,
        EmailEventBroadcaster broadcaster) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var basketId = string.IsNullOrWhiteSpace(command.BasketId) ? command.UserId : command.BasketId;
            var basket = await BasketRedisStore.GetAsync(redis, basketId);
            if (basket is null || basket.Items.Count == 0)
                return Result<Response>.BadRequest("Basket is empty or not found.");

            var deliveryMethod = await db.DeliveryMethods
                .AsNoTracking()
                .FirstOrDefaultAsync(d => d.Id == command.DeliveryMethodId, ct);

            if (deliveryMethod is null)
                return Result<Response>.BadRequest("Delivery method not found.");

            var productIds = basket.Items.Select(i => i.ProductId).Distinct().ToList();
            // Tracked load so SQL Server rowversion concurrency guards StockQuantity decrements
            var productsById = await db.Products
                .Include(p => p.Photos)
                .Where(p => productIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, ct);

            var normalizedCoupon = string.IsNullOrWhiteSpace(command.CouponCode)
                ? null
                : command.CouponCode.Trim().ToUpperInvariant();

            decimal discountTotal = 0m;
            var orderItems = new List<OrderItem>();
            foreach (var item in basket.Items)
            {
                if (!productsById.TryGetValue(item.ProductId, out var product))
                    return Result<Response>.BadRequest($"Product with id {item.ProductId} not found.");

                if (product.StockQuantity < item.Quantity)
                    return Result<Response>.BadRequest($"Insufficient stock for '{product.Name}'. Available: {product.StockQuantity}.");

                product.StockQuantity -= item.Quantity;

                if (normalizedCoupon is not null &&
                    !string.IsNullOrWhiteSpace(product.CouponCode) &&
                    string.Equals(product.CouponCode, normalizedCoupon, StringComparison.OrdinalIgnoreCase) &&
                    product.CouponDiscountPercent > 0)
                {
                    discountTotal += Math.Round(product.NewPrice * item.Quantity * (product.CouponDiscountPercent / 100m), 2);
                }

                orderItems.Add(new OrderItem
                {
                    ProductId = product.Id,
                    ProductName = product.Name,
                    PictureUrl = product.Photos.FirstOrDefault()?.ImageName ?? item.PictureUrl,
                    Color = item.Color,
                    Size = item.Size,
                    Price = product.NewPrice,
                    Quantity = item.Quantity
                });
            }

            var rawSubtotal = orderItems.Sum(i => i.Price * i.Quantity);
            var finalSubtotal = Math.Max(0m, rawSubtotal - discountTotal);

            var order = new Order
            {
                UserId = command.UserId,
                BuyerEmail = command.BuyerEmail,
                OrderDate = DateTime.UtcNow,
                DeliveryMethodId = deliveryMethod.Id,
                ShippingPrice = deliveryMethod.Price,
                Subtotal = finalSubtotal,
                PaymentIntentId = basket.PaymentIntentId,
                Status = OrderStatus.Pending,
                ShippingAddress = new ShippingAddress
                {
                    FirstName = command.ShippingAddress.FirstName.Trim(),
                    LastName = command.ShippingAddress.LastName.Trim(),
                    Street = command.ShippingAddress.Street.Trim(),
                    City = command.ShippingAddress.City.Trim(),
                    State = command.ShippingAddress.State.Trim(),
                    ZipCode = command.ShippingAddress.ZipCode.Trim()
                },
                Items = orderItems
            };

            db.Orders.Add(order);

            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (DbUpdateConcurrencyException)
            {
                return Result<Response>.BadRequest("Stock changed while placing your order. Please try again.");
            }

            await BasketRedisStore.DeleteAsync(redis, basketId);

            var trackingId = EmailBackgroundJob.Enqueue(
                jobs,
                broadcaster,
                command.BuyerEmail,
                $"Order #{order.Id} Confirmed",
                EmailTemplates.OrderConfirmationEmail(order.Id, order.Total));

            return Result<Response>.Success(new Response(
                order.Id,
                order.BuyerEmail,
                order.Status.ToString(),
                order.Subtotal,
                order.ShippingPrice,
                order.Total,
                order.OrderDate,
                trackingId));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/orders", async (
                Request request,
                ClaimsPrincipal user,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                var buyerEmail = user.GetUserEmail();
                if (string.IsNullOrEmpty(userId) || string.IsNullOrEmpty(buyerEmail))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(
                    new Command(userId, buyerEmail, request.BasketId, request.DeliveryMethodId, request.ShippingAddress, request.CouponCode), ct);

                return result.ToCreatedResult(r => $"/api/v1/orders/{r.Id}");
            })
            .WithTags("Orders")
            .RequireAuthorization()
            .WithValidation<Request>()
            .Produces<Response>(StatusCodes.Status201Created)
            .ProducesValidationProblem();
        }
    }
}
