using api.Basket;
using api.Products;

namespace api.Orders;

public static class OrderPricingCalculator
{
    public sealed record PricingResult(
        decimal RawSubtotal,
        decimal DiscountTotal,
        decimal FinalSubtotal,
        decimal ShippingPrice,
        decimal Total,
        long AmountInCents);

    public static PricingResult Calculate(
        IReadOnlyList<BasketItem> items,
        IReadOnlyDictionary<int, Product> productsById,
        decimal shippingPrice,
        string? couponCode)
    {
        var normalizedCoupon = string.IsNullOrWhiteSpace(couponCode)
            ? null
            : couponCode.Trim().ToUpperInvariant();

        decimal rawSubtotal = 0m;
        decimal discountTotal = 0m;

        foreach (var item in items)
        {
            if (!productsById.TryGetValue(item.ProductId, out var product))
                continue;

            var lineTotal = product.NewPrice * item.Quantity;
            rawSubtotal += lineTotal;

            if (normalizedCoupon is not null &&
                !string.IsNullOrWhiteSpace(product.CouponCode) &&
                string.Equals(product.CouponCode, normalizedCoupon, StringComparison.OrdinalIgnoreCase) &&
                product.CouponDiscountPercent > 0)
            {
                discountTotal += Math.Round(lineTotal * (product.CouponDiscountPercent / 100m), 2);
            }
        }

        var finalSubtotal = Math.Max(0m, rawSubtotal - discountTotal);
        var total = finalSubtotal + shippingPrice;
        var amountInCents = (long)Math.Round(total * 100m, MidpointRounding.AwayFromZero);

        return new PricingResult(rawSubtotal, discountTotal, finalSubtotal, shippingPrice, total, amountInCents);
    }
}
