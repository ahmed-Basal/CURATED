using System.Security.Claims;
using api.Products;
using api.Shared;
using Microsoft.EntityFrameworkCore;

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

    public sealed class Handler(AppDbContext db, IBasketStore basketStore)
        : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var validRequests = command.Items.Where(i => i.Quantity > 0).ToList();
            var basketItems = new List<BasketItem>();

            if (validRequests.Count > 0)
            {
                var requestedIds = validRequests
                    .Where(i => i.ProductId.HasValue)
                    .Select(i => i.ProductId!.Value)
                    .Distinct()
                    .ToList();

                var requestedNames = validRequests
                    .Where(i => !i.ProductId.HasValue && !string.IsNullOrWhiteSpace(i.ProductName))
                    .Select(i => i.ProductName!.Trim())
                    .Distinct()
                    .ToList();

                var products = await db.Products.AsNoTracking()
                    .Include(p => p.Photos)
                    .Where(p => requestedIds.Contains(p.Id) || requestedNames.Contains(p.Name))
                    .ToListAsync(ct);

                var productsById = products.ToDictionary(p => p.Id);
                var productsByName = products.ToDictionary(p => p.Name, StringComparer.OrdinalIgnoreCase);
                var qtyByProductId = new Dictionary<int, int>();

                foreach (var dto in validRequests)
                {
                    Product? product = null;
                    if (dto.ProductId.HasValue)
                        productsById.TryGetValue(dto.ProductId.Value, out product);
                    else if (!string.IsNullOrWhiteSpace(dto.ProductName))
                        productsByName.TryGetValue(dto.ProductName.Trim(), out product);

                    if (product is null)
                    {
                        var label = dto.ProductId?.ToString() ?? dto.ProductName ?? "unknown";
                        return Result<Response>.BadRequest($"Product '{label}' not found.");
                    }

                    var normalizedColor = string.IsNullOrWhiteSpace(dto.Color) ? null : dto.Color.Trim();
                    var normalizedSize = string.IsNullOrWhiteSpace(dto.Size) ? null : dto.Size.Trim();

                    if (normalizedColor is not null && product.Colors.Count > 0 &&
                        !product.Colors.Any(c => string.Equals(c, normalizedColor, StringComparison.OrdinalIgnoreCase)))
                    {
                        return Result<Response>.BadRequest($"Color '{normalizedColor}' is not available for '{product.Name}'.");
                    }

                    if (normalizedSize is not null && product.Sizes.Count > 0 &&
                        !product.Sizes.Any(s => string.Equals(s, normalizedSize, StringComparison.OrdinalIgnoreCase)))
                    {
                        return Result<Response>.BadRequest($"Size '{normalizedSize}' is not available for '{product.Name}'.");
                    }

                    var cumulativeQty = qtyByProductId.GetValueOrDefault(product.Id) + dto.Quantity;
                    if (product.StockQuantity < cumulativeQty)
                    {
                        return Result<Response>.BadRequest(
                            $"Insufficient stock for '{product.Name}'. Available: {product.StockQuantity}.");
                    }
                    qtyByProductId[product.Id] = cumulativeQty;

                    basketItems.Add(new BasketItem
                    {
                        ProductId = product.Id,
                        Name = product.Name,
                        Price = product.NewPrice,
                        PictureUrl = product.Photos.FirstOrDefault()?.ImageName ?? string.Empty,
                        Color = normalizedColor,
                        Size = normalizedSize,
                        Quantity = dto.Quantity
                    });
                }
            }

            var basket = new CustomerBasket
            {
                Id = command.UserId,
                Items = basketItems
            };

            var saved = await basketStore.SaveAsync(basket, ct);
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
