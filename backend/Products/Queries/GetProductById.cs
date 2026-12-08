using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Products.Queries;

public static class GetProductById
{
    public sealed record Query(int Id) : IQuery<Response>;

    public sealed record Response(
        int Id,
        string Name,
        string Description,
        string Brand,
        string Material,
        decimal NewPrice,
        decimal OldPrice,
        int StockQuantity,
        IReadOnlyList<string> Colors,
        IReadOnlyList<string> Sizes,
        string? CouponCode,
        decimal CouponDiscountPercent,
        int CategoryId,
        string CategoryName,
        IReadOnlyList<string> Photos);

    public sealed class Handler(AppDbContext db) : IQueryHandler<Query, Response>
    {
        public async Task<Result<Response>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var product = await db.Products
                .AsNoTracking()
                .Where(p => p.Id == query.Id)
                .Select(p => new Response(
                    p.Id,
                    p.Name,
                    p.Description,
                    p.Brand,
                    p.Material,
                    p.NewPrice,
                    p.OldPrice,
                    p.StockQuantity,
                    p.Colors,
                    p.Sizes,
                    p.CouponCode,
                    p.CouponDiscountPercent,
                    p.CategoryId,
                    p.Category.Name,
                    p.Photos.Select(ph => ph.ImageName).ToList()))
                .FirstOrDefaultAsync(ct);

            return product is null
                ? Result<Response>.NotFound($"Product with id={query.Id} was not found.")
                : Result<Response>.Success(product);
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/products/{id:int}", async (
                int id,
                IQueryHandler<Query, Response> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(new Query(id), ct);
                return result.ToHttpResult();
            })
            .WithTags("Products")
            .CacheOutput("catalog")
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound);
        }
    }
}
