using System.Security.Claims;
using api.Shared;
using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;

namespace api.Basket.Commands;

public static class CreateBasket
{
    public sealed record ItemRequest(
        int? ProductId,
        string? ProductName,
        string? Color,
        string? Size,
        int Quantity);

    public sealed record Command(string UserId, List<ItemRequest> Items) : ICommand<Response>;

    public sealed record ItemResponse(
        int ProductId,
        string Name,
        decimal Price,
        string PictureUrl,
        string? Color,
        string? Size,
        int Quantity);

    public sealed record Response(string Id, IReadOnlyList<ItemResponse> Items);

    public sealed class Handler(AppDbContext db, IConnectionMultiplexer redis)
        : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var validRequests = command.Items.Where(i => i.Quantity > 0).ToList();
            var basketItems = new List<BasketItem>();

            foreach (var dto in validRequests)
            {
                var product = dto.ProductId.HasValue
                    ? await db.Products.AsNoTracking()
                        .Include(p => p.Photos)
                        .FirstOrDefaultAsync(p => p.Id == dto.ProductId.Value, ct)
                    : await db.Products.AsNoTracking()
                        .Include(p => p.Photos)
                        .FirstOrDefaultAsync(p => p.Name == dto.ProductName, ct);

                if (product is null)
                {
                    var label = dto.ProductId?.ToString() ?? dto.ProductName ?? "unknown";
                    return Result<Response>.BadRequest($"Product '{label}' not found.");
                }

                if (product.StockQuantity < dto.Quantity)
                {
                    return Result<Response>.BadRequest(
                        $"Insufficient stock for '{product.Name}'. Available: {product.StockQuantity}.");
                }

                basketItems.Add(new BasketItem
                {
                    ProductId = product.Id,
                    Name = product.Name,
                    Price = product.NewPrice,
                    PictureUrl = product.Photos.FirstOrDefault()?.ImageName ?? string.Empty,
                    Color = string.IsNullOrWhiteSpace(dto.Color) ? null : dto.Color.Trim(),
                    Size = string.IsNullOrWhiteSpace(dto.Size) ? null : dto.Size.Trim(),
                    Quantity = dto.Quantity
                });
            }

            var basket = new CustomerBasket
            {
                Id = command.UserId,
                Items = basketItems
            };

            var saved = await BasketRedisStore.SaveAsync(redis, basket);
            if (!saved)
                return Result<Response>.ServerError("Failed to save basket in Redis.");

            return Result<Response>.Success(new Response(
                basket.Id,
                basket.Items.Select(i => new ItemResponse(
                    i.ProductId,
                    i.Name,
                    i.Price,
                    i.PictureUrl,
                    i.Color,
                    i.Size,
                    i.Quantity)).ToList()));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/basket", async (
                List<ItemRequest> items,
                ClaimsPrincipal user,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Command(userId, items), ct);
                return result.ToHttpResult();
            })
            .WithTags("Basket")
            .RequireAuthorization()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status400BadRequest);
        }
    }
}
