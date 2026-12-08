using System.Security.Claims;
using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Orders.Queries;

public static class GetMyOrders
{
    public sealed record Query(string UserId) : IQuery<IReadOnlyList<Response>>;

    public sealed record OrderItemDto(
        int ProductId,
        string ProductName,
        string PictureUrl,
        string? Color,
        string? Size,
        decimal Price,
        int Quantity);

    public sealed record Response(
        int Id,
        DateTime OrderDate,
        string Status,
        string DeliveryMethod,
        decimal Subtotal,
        decimal ShippingPrice,
        decimal Total,
        IReadOnlyList<OrderItemDto> Items);

    public sealed class Handler(AppDbContext db) : IQueryHandler<Query, IReadOnlyList<Response>>
    {
        public async Task<Result<IReadOnlyList<Response>>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var orders = await db.Orders
                .AsNoTracking()
                .Where(o => o.UserId == query.UserId)
                .OrderByDescending(o => o.OrderDate)
                .Select(o => new Response(
                    o.Id,
                    o.OrderDate,
                    o.Status.ToString(),
                    o.DeliveryMethod.Name,
                    o.Subtotal,
                    o.ShippingPrice,
                    o.Subtotal + o.ShippingPrice,
                    o.Items.Select(i => new OrderItemDto(
                        i.ProductId,
                        i.ProductName,
                        i.PictureUrl,
                        i.Color,
                        i.Size,
                        i.Price,
                        i.Quantity)).ToList()))
                .ToListAsync(ct);

            return Result<IReadOnlyList<Response>>.Success(orders);
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/orders", async (
                ClaimsPrincipal user,
                IQueryHandler<Query, IReadOnlyList<Response>> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Query(userId), ct);
                return result.ToHttpResult();
            })
            .WithTags("Orders")
            .RequireAuthorization()
            .Produces<IReadOnlyList<Response>>();
        }
    }
}
