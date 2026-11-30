using System.Security.Claims;
using api.Shared;
using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;

namespace api.Basket.Commands;

public static class UpsertBasketItem
{
    public sealed record Request(
        int? ProductId,
        string? ProductName,
        string? Color,
        string? Size,
        int Quantity);

    public sealed record Command(
        string UserId,
        int? ProductId,
        string? ProductName,
        string? Color,
        string? Size,
        int Quantity) : ICommand<Response>;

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
            var product = command.ProductId.HasValue
                ? await db.Products.AsNoTracking()
                    .Include(p => p.Photos)
                    .FirstOrDefaultAsync(p => p.Id == command.ProductId.Value, ct)
                : await db.Products.AsNoTracking()
                    .Include(p => p.Photos)
                    .FirstOrDefaultAsync(p => p.Name == command.ProductName, ct);

            if (product is null)
                return Result<Response>.NotFound("Product not found.");

            var normalizedColor = string.IsNullOrWhiteSpace(command.Color) ? null : command.Color.Trim();
            var normalizedSize = string.IsNullOrWhiteSpace(command.Size) ? null : command.Size.Trim();

            var basket = await BasketRedisStore.GetAsync(redis, command.UserId)
                         ?? new CustomerBasket { Id = command.UserId };

            var existingItem = basket.Items.FirstOrDefault(x =>
                (x.ProductId == product.Id || x.Name.Equals(product.Name, StringComparison.OrdinalIgnoreCase)) &&
                string.Equals(x.Color, normalizedColor, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(x.Size, normalizedSize, StringComparison.OrdinalIgnoreCase));

            if (command.Quantity <= 0)
            {
                if (existingItem is not null)
                    basket.Items.Remove(existingItem);
            }
            else
            {
                if (product.StockQuantity < command.Quantity)
                {
                    return Result<Response>.BadRequest(
                        $"Insufficient stock for '{product.Name}'. Available: {product.StockQuantity}.");
                }

                if (existingItem is not null)
                {
                    existingItem.ProductId = product.Id;
                    existingItem.Name = product.Name;
                    existingItem.Color = normalizedColor;
                    existingItem.Size = normalizedSize;
                    existingItem.Quantity = command.Quantity;
                    existingItem.Price = product.NewPrice;
                    existingItem.PictureUrl = product.Photos.FirstOrDefault()?.ImageName ?? existingItem.PictureUrl;
                }
                else
                {
                    basket.Items.Add(new BasketItem
                    {
                        ProductId = product.Id,
                        Name = product.Name,
                        Price = product.NewPrice,
                        PictureUrl = product.Photos.FirstOrDefault()?.ImageName ?? string.Empty,
                        Color = normalizedColor,
                        Size = normalizedSize,
                        Quantity = command.Quantity
                    });
                }
            }

            await BasketRedisStore.SaveAsync(redis, basket);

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
            app.MapPut("/basket/items", async (
                Request request,
                ClaimsPrincipal user,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Command(
                    userId,
                    request.ProductId,
                    request.ProductName,
                    request.Color,
                    request.Size,
                    request.Quantity), ct);
                return result.ToHttpResult();
            })
            .WithTags("Basket")
            .RequireAuthorization()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound);
        }
    }
}
