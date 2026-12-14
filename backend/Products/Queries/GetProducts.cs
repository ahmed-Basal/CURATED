using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Products.Queries;

public static class GetProducts
{
    public sealed record Query(
        string? Search,
        int? CategoryId,
        string? Brand,
        bool? InStockOnly,
        string? Sort,
        int PageNumber = 1,
        int PageSize = 10) : IQuery<PagedResponse<ProductItem>>;

    public sealed record ProductItem(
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

    public sealed class Handler(AppDbContext db) : IQueryHandler<Query, PagedResponse<ProductItem>>
    {
        public async Task<Result<PagedResponse<ProductItem>>> HandleAsync(Query request, CancellationToken ct = default)
        {
            var pageNumber = request.PageNumber <= 0 ? 1 : request.PageNumber;
            var pageSize = request.PageSize <= 0 ? 10 : Math.Min(request.PageSize, 50);

            var query = db.Products.AsNoTracking();

            if (request.CategoryId.HasValue)
                query = query.Where(p => p.CategoryId == request.CategoryId.Value);

            if (!string.IsNullOrWhiteSpace(request.Brand))
            {
                var brandPattern = $"%{EscapeLikePattern(request.Brand.Trim())}%";
                query = query.Where(p => EF.Functions.Like(p.Brand, brandPattern, "\\"));
            }

            if (request.InStockOnly == true)
                query = query.Where(p => p.StockQuantity > 0);

            if (!string.IsNullOrWhiteSpace(request.Search))
            {
                var words = request.Search.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                foreach (var word in words)
                {
                    var pattern = $"%{EscapeLikePattern(word)}%";
                    query = query.Where(p =>
                        EF.Functions.Like(p.Name, pattern, "\\") ||
                        EF.Functions.Like(p.Description, pattern, "\\") ||
                        EF.Functions.Like(p.Brand, pattern, "\\"));
                }
            }

            var totalCount = await query.CountAsync(ct);

            query = request.Sort?.ToLowerInvariant() switch
            {
                "priceasc" => query.OrderBy(p => p.NewPrice),
                "pricedesc" => query.OrderByDescending(p => p.NewPrice),
                _ => query.OrderBy(p => p.Name)
            };

            var items = await query
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .Select(p => new ProductItem(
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
                .ToListAsync(ct);

            return Result<PagedResponse<ProductItem>>.Success(
                new PagedResponse<ProductItem>(pageNumber, pageSize, totalCount, items));
        }

        public static string EscapeLikePattern(string input) =>
            input
                .Replace("\\", "\\\\")
                .Replace("%", "\\%")
                .Replace("_", "\\_")
                .Replace("[", "\\[");
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/products", async (
                [AsParameters] Query query,
                IQueryHandler<Query, PagedResponse<ProductItem>> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(query, ct);
                return result.ToHttpResult();
            })
            .WithTags("Products")
            .CacheOutput("catalog")
            .Produces<PagedResponse<ProductItem>>();
        }
    }
}
