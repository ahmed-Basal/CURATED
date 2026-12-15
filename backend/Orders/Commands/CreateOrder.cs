using System.Diagnostics;
using System.Security.Claims;
using System.Text.Json;
using api.Basket;
using api.Shared;
using api.Shared.Outbox;
using FluentValidation;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;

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

    // BasketId kept optional for backward payload compatibility but ALWAYS ignored (zero IDOR).
    public sealed record Request(
        string? BasketId,
        int DeliveryMethodId,
        AddressRequest ShippingAddress,
        string? CouponCode = null);

    public sealed record Command(
        string UserId,
        string BuyerEmail,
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
        IBasketStore basketStore,
        AppDbContext db,
        OutboxSignal outboxSignal,
        IOutputCacheStore cache) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            // Strictly scope basket lookup to the authenticated user (eliminates BasketId IDOR).
            var basket = await basketStore.GetAsync(command.UserId, ct);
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

            var orderItems = new List<OrderItem>();
            foreach (var item in basket.Items)
            {
                if (!productsById.TryGetValue(item.ProductId, out var product))
                    return Result<Response>.BadRequest($"Product with id {item.ProductId} not found.");

                if (product.StockQuantity < item.Quantity)
                    return Result<Response>.BadRequest($"Insufficient stock for '{product.Name}'. Available: {product.StockQuantity}.");

                product.StockQuantity -= item.Quantity;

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

            var pricing = OrderPricingCalculator.Calculate(
                basket.Items,
                productsById,
                deliveryMethod.Price,
                command.CouponCode);

            var order = new Order
            {
                UserId = command.UserId,
                BuyerEmail = command.BuyerEmail,
                OrderDate = DateTime.UtcNow,
                DeliveryMethodId = deliveryMethod.Id,
                ShippingPrice = pricing.ShippingPrice,
                Subtotal = pricing.FinalSubtotal,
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

            var trackingId = Guid.NewGuid().ToString("N");
            var strategy = db.Database.CreateExecutionStrategy();

            try
            {
                await strategy.ExecuteAsync(async () =>
                {
                    await using var tx = await db.Database.BeginTransactionAsync(ct);

                    db.Orders.Add(order);
                    await db.SaveChangesAsync(ct);

                    db.OutboxMessages.Add(new OutboxMessage
                    {
                        Type = OutboxEventTypes.OrderCreated,
                        CorrelationId = Activity.Current?.TraceId.ToString(),
                        PayloadJson = JsonSerializer.Serialize(new OrderCreatedOutboxPayload(
                            order.Id,
                            command.UserId,
                            command.BuyerEmail,
                            order.Total,
                            trackingId))
                    });
                    await db.SaveChangesAsync(ct);

                    await tx.CommitAsync(ct);
                });
            }
            catch (DbUpdateConcurrencyException)
            {
                CuratedDiagnostics.OrderConcurrencyConflicts.Add(1);
                return Result<Response>.Conflict("Stock changed while placing your order. Please try again.");
            }
            catch (DbUpdateException ex) when (IsUniquePaymentIntentViolation(ex))
            {
                return Result<Response>.Conflict("An order for this payment intent already exists.");
            }

            outboxSignal.Notify();

            CuratedDiagnostics.OrdersCreated.Add(1);
            await cache.EvictByTagAsync("catalog", ct);

            try
            {
                await basketStore.DeleteAsync(command.UserId, ct);
            }
            catch
            {
                // OutboxDispatcher guarantees idempotent Redis basket deletion if this immediate delete fails.
            }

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

        private static bool IsUniquePaymentIntentViolation(DbUpdateException ex)
        {
            var message = ex.InnerException?.Message ?? ex.Message;
            return message.Contains("PaymentIntentId", StringComparison.OrdinalIgnoreCase)
                || message.Contains("23505", StringComparison.Ordinal)
                || message.Contains("2601", StringComparison.Ordinal)
                || message.Contains("2627", StringComparison.Ordinal);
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
                    new Command(userId, buyerEmail, request.DeliveryMethodId, request.ShippingAddress, request.CouponCode), ct);

                return result.ToCreatedResult(r => $"/api/v1/orders/{r.Id}");
            })
            .WithTags("Orders")
            .RequireAuthorization()
            .WithValidation<Request>()
            .WithIdempotency()
            .Produces<Response>(StatusCodes.Status201Created)
            .ProducesValidationProblem();
        }
    }
}
