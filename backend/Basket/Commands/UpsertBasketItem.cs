using System.Security.Claims;
using api.Shared;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace api.Basket.Commands;

public static class UpsertBasketItem
{
    public sealed record Request(
        int? ProductId,
        string? ProductName,
        string? Color,
        string? Size,
        int Quantity,
        bool Increment = false);

    public sealed record Command(
        string UserId,
        int? ProductId,
        string? ProductName,
        string? Color,
        string? Size,
        int Quantity,
        bool Increment = false) : ICommand<Response>;

    public sealed record ItemResponse(
        int ProductId,
        string Name,
        decimal Price,
        string PictureUrl,
        string? Color,
        string? Size,
        int Quantity);

    public sealed record Response(string Id, IReadOnlyList<ItemResponse> Items);

    public sealed class Validator : AbstractValidator<Request>
    {
        public Validator()
        {
            RuleFor(x => x)
                .Must(x => (x.ProductId.HasValue && x.ProductId.Value > 0) || !string.IsNullOrWhiteSpace(x.ProductName))
                .WithMessage("Either a valid ProductId or ProductName is required.");

            RuleFor(x => x.Quantity).InclusiveBetween(-99, 99);
            RuleFor(x => x.Color).MaximumLength(50).When(x => x.Color is not null);
            RuleFor(x => x.Size).MaximumLength(50).When(x => x.Size is not null);
        }
    }

    public sealed class Handler(AppDbContext db, IBasketStore basketStore)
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

            var basket = await basketStore.GetAsync(command.UserId, ct)
                         ?? new CustomerBasket { Id = command.UserId };

            var existingItem = basket.Items.FirstOrDefault(x =>
                (x.ProductId == product.Id || x.Name.Equals(product.Name, StringComparison.OrdinalIgnoreCase)) &&
                string.Equals(x.Color, normalizedColor, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(x.Size, normalizedSize, StringComparison.OrdinalIgnoreCase));

            var targetQuantity = command.Increment
                ? (existingItem?.Quantity ?? 0) + command.Quantity
                : command.Quantity;

            if (targetQuantity <= 0)
            {
                if (existingItem is not null)
                    basket.Items.Remove(existingItem);
            }
            else
            {
                // Enforce aggregate stock across all variants of the same product in the basket.
                var otherVariantsQty = basket.Items
                    .Where(x => !ReferenceEquals(x, existingItem) &&
                                (x.ProductId == product.Id || x.Name.Equals(product.Name, StringComparison.OrdinalIgnoreCase)))
                    .Sum(x => x.Quantity);

                if (product.StockQuantity < otherVariantsQty + targetQuantity)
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
                    existingItem.Quantity = targetQuantity;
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
                        Quantity = targetQuantity
                    });
                }
            }

            // Invalidate any previously created Stripe intent so totals are always recomputed accurately.
            basket.PaymentIntentId = null;
            basket.ClientSecret = null;

            await basketStore.SaveAsync(basket, ct);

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
                    request.Quantity,
                    request.Increment), ct);
                return result.ToHttpResult();
            })
            .WithTags("Basket")
            .RequireAuthorization()
            .WithValidation<Request>()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound)
            .ProducesValidationProblem();
        }
    }
}
