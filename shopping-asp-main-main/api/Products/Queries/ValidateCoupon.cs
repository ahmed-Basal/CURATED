using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Products.Queries;

public static class ValidateCoupon
{
    public sealed record Request(string Code, IReadOnlyList<int>? ProductIds = null);

    public sealed record Response(
        bool Valid,
        string Code,
        decimal DiscountPercent,
        IReadOnlyList<int> ApplicableProductIds,
        string Message);

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/coupons/validate", async (
                Request request,
                AppDbContext db,
                CancellationToken ct) =>
            {
                var normalized = request.Code?.Trim().ToUpperInvariant() ?? string.Empty;
                if (string.IsNullOrWhiteSpace(normalized))
                {
                    return Results.Ok(new Response(false, string.Empty, 0m, [], "Enter a coupon code."));
                }

                var matchingProducts = await db.Products
                    .AsNoTracking()
                    .Where(p => p.CouponCode != null && p.CouponCode.ToUpper() == normalized && p.CouponDiscountPercent > 0)
                    .Select(p => new { p.Id, p.CouponDiscountPercent })
                    .ToListAsync(ct);

                if (matchingProducts.Count == 0)
                {
                    return Results.Ok(new Response(false, normalized, 0m, [], $"Coupon '{normalized}' is invalid or expired."));
                }

                var applicableIds = request.ProductIds is { Count: > 0 }
                    ? matchingProducts.Where(p => request.ProductIds.Contains(p.Id)).Select(p => p.Id).ToList()
                    : matchingProducts.Select(p => p.Id).ToList();

                if (request.ProductIds is { Count: > 0 } && applicableIds.Count == 0)
                {
                    return Results.Ok(new Response(
                        false,
                        normalized,
                        matchingProducts[0].CouponDiscountPercent,
                        [],
                        $"Coupon '{normalized}' does not apply to the items currently in your bag."));
                }

                var discountPercent = matchingProducts.Max(p => p.CouponDiscountPercent);
                return Results.Ok(new Response(
                    true,
                    normalized,
                    discountPercent,
                    applicableIds,
                    $"{normalized} applied ({discountPercent:0.##}% off qualifying pieces)."));
            })
            .WithTags("Products")
            .Produces<Response>();
        }
    }
}
