using System.Security.Claims;
using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Favorites.Queries;

public static class GetMyFavorites
{
    public sealed record Query(string UserId) : IQuery<IReadOnlyList<Response>>;

    public sealed record Response(
        int ProductId,
        string Name,
        string Brand,
        decimal NewPrice,
        decimal OldPrice,
        int StockQuantity,
        string CategoryName,
        string PictureUrl,
        DateTime FavoritedAt);

    public sealed class Handler(AppDbContext db) : IQueryHandler<Query, IReadOnlyList<Response>>
    {
        public async Task<Result<IReadOnlyList<Response>>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var items = await db.Favorites
                .AsNoTracking()
                .Where(f => f.UserId == query.UserId)
                .OrderByDescending(f => f.CreatedAt)
                .Select(f => new Response(
                    f.ProductId,
                    f.Product.Name,
                    f.Product.Brand,
                    f.Product.NewPrice,
                    f.Product.OldPrice,
                    f.Product.StockQuantity,
                    f.Product.Category.Name,
                    f.Product.Photos.Select(ph => ph.ImageName).FirstOrDefault() ?? string.Empty,
                    f.CreatedAt))
                .ToListAsync(ct);

            return Result<IReadOnlyList<Response>>.Success(items);
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/favorites", async (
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
            .WithTags("Favorites")
            .RequireAuthorization()
            .Produces<IReadOnlyList<Response>>();
        }
    }
}
