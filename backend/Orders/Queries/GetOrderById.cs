using System.Security.Claims;
using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Orders.Queries;

public static class GetOrderById
{
    public sealed record Query(int OrderId, string UserId) : IQuery<Response>;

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
        string BuyerEmail,
        DateTime OrderDate,
        string Status,
        string DeliveryMethod,
        ShippingAddress ShippingAddress,
        decimal Subtotal,
        decimal ShippingPrice,
        decimal Total,
        IReadOnlyList<OrderItemDto> Items);

    public sealed class Handler(AppDbContext db) : IQueryHandler<Query, Response>
    {
        public async Task<Result<Response>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var order = await db.Orders
                .AsNoTracking()
                .Where(o => o.Id == query.OrderId && o.UserId == query.UserId)
                .Select(o => new Response(
                    o.Id,
                    o.BuyerEmail,
                    o.OrderDate,
                    o.Status.ToString(),
                    o.DeliveryMethod.Name,
                    o.ShippingAddress,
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
                .FirstOrDefaultAsync(ct);

            return order is null
                ? Result<Response>.NotFound($"Order with id={query.OrderId} was not found.")
                : Result<Response>.Success(order);
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/orders/{id:int}", async (
                int id,
                ClaimsPrincipal user,
                IQueryHandler<Query, Response> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Query(id, userId), ct);
                return result.ToHttpResult();
            })
            .WithTags("Orders")
            .RequireAuthorization()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound);
        }
    }
}
