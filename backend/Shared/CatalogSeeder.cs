using api.Categories;
using api.Products;
using Microsoft.EntityFrameworkCore;

namespace api.Shared;

public static class CatalogSeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("CatalogSeeder");

        try
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            var categoryCount = await db.Categories.CountAsync();
            var hasOnlyDefaultSeed = categoryCount <= 1 &&
                                     await db.Categories.AnyAsync(c => c.Name == "test");

            if (categoryCount > 1 || (categoryCount == 1 && !hasOnlyDefaultSeed))
            {
                await EnsureDefaultCouponsAsync(db);
                return;
            }

            // Remove starter "test" seed rows so curated fashion catalog takes over cleanly
            var testProducts = await db.Products
                .Include(p => p.Photos)
                .Where(p => p.Name == "test")
                .ToListAsync();

            if (testProducts.Count > 0)
            {
                db.Products.RemoveRange(testProducts);
            }

            var testCategories = await db.Categories.Where(c => c.Name == "test").ToListAsync();
            if (testCategories.Count > 0)
            {
                db.Categories.RemoveRange(testCategories);
            }

            await db.SaveChangesAsync();

            var clothing = new Category { Name = "Clothing", Description = "Tailored outerwear, knitwear, and studio essentials." };
            var shoes = new Category { Name = "Shoes", Description = "Italian suede sneakers and minimalist leather footwear." };
            var bags = new Category { Name = "Bags", Description = "Architectural leather totes and sculpted everyday bags." };
            var accessories = new Category { Name = "Accessories", Description = "Cashmere headwear, belts, and refined accents." };

            db.Categories.AddRange(clothing, shoes, bags, accessories);
            await db.SaveChangesAsync();

            var products = new List<Product>
            {
                new()
                {
                    Name = "Merino Turtleneck",
                    Description = "Heavyweight ribbed merino wool knit in deep espresso with a structured fold-over collar.",
                    Brand = "Curated",
                    Material = "100% Extra-Fine Merino Wool",
                    NewPrice = 185m,
                    OldPrice = 220m,
                    StockQuantity = 18,
                    Colors = ["#2B231E", "#1A1C1E", "#D8D2C8"],
                    Sizes = ["S", "M", "L", "XL"],
                    CouponCode = "MERINO15",
                    CouponDiscountPercent = 15m,
                    CategoryId = clothing.Id,
                    Photos = [new Photo { ImageName = "/images/products/merino-turtleneck.jpg" }]
                },
                new()
                {
                    Name = "Pleated Trousers",
                    Description = "Relaxed double-pleated wide-leg trousers cut from crisp Italian wool-gabardine.",
                    Brand = "Studio Atelier",
                    Material = "96% Virgin Wool / 4% Elastane",
                    NewPrice = 210m,
                    OldPrice = 0m,
                    StockQuantity = 14,
                    Colors = ["#B59876", "#1A1C1E", "#4A4E54"],
                    Sizes = ["S", "M", "L", "XL"],
                    CategoryId = clothing.Id,
                    Photos = [new Photo { ImageName = "/images/products/pleated-trousers.jpg" }]
                },
                new()
                {
                    Name = "Poplin Shirt",
                    Description = "Oversized crisp organic cotton poplin shirt with tonal mother-of-pearl buttons.",
                    Brand = "Curated",
                    Material = "100% Organic Cotton Poplin",
                    NewPrice = 150m,
                    OldPrice = 0m,
                    StockQuantity = 22,
                    Colors = ["#F8F7F4", "#1A1C1E"],
                    Sizes = ["XS", "S", "M", "L", "XL"],
                    CategoryId = clothing.Id,
                    Photos = [new Photo { ImageName = "/images/products/poplin-shirt.jpg" }]
                },
                new()
                {
                    Name = "Striped Knit Polo",
                    Description = "Short-sleeve open-collar knit polo crafted with breathable combed cotton yarn.",
                    Brand = "Originals",
                    Material = "85% Organic Cotton / 15% Polyamide",
                    NewPrice = 62m,
                    OldPrice = 90m,
                    StockQuantity = 25,
                    Colors = ["#1A1C1E", "#D14949", "#EAE6DF"],
                    Sizes = ["S", "M", "L", "XL"],
                    CategoryId = clothing.Id,
                    Photos = [new Photo { ImageName = "/images/products/striped-knit-polo.jpg" }]
                },
                new()
                {
                    Name = "Wool Trench Coat",
                    Description = "Double-breasted charcoal wool overcoat with storm lapels and belted waist.",
                    Brand = "Studio Atelier",
                    Material = "80% Wool / 20% Cashmere",
                    NewPrice = 420m,
                    OldPrice = 490m,
                    StockQuantity = 9,
                    Colors = ["#2B2E33", "#3E352B"],
                    Sizes = ["S", "M", "L"],
                    CouponCode = "TRENCH20",
                    CouponDiscountPercent = 20m,
                    CategoryId = clothing.Id,
                    Photos = [new Photo { ImageName = "/images/products/wool-trench-coat.jpg" }]
                },
                new()
                {
                    Name = "Suede Low Sneaker",
                    Description = "Low-profile Italian calf-suede court trainer anchored on a gum rubber cupsole.",
                    Brand = "Originals",
                    Material = "Italian Suede / Natural Rubber",
                    NewPrice = 148m,
                    OldPrice = 0m,
                    StockQuantity = 16,
                    Colors = ["#6E5544", "#1A1C1E", "#EAE6DF"],
                    Sizes = ["40", "41", "42", "43", "44"],
                    CategoryId = shoes.Id,
                    Photos = [new Photo { ImageName = "/images/products/suede-sneaker.jpg" }]
                },
                new()
                {
                    Name = "Sculpted Leather Bag",
                    Description = "Minimalist curved shoulder silhouette in full-grain vegetable-tanned leather.",
                    Brand = "Curated",
                    Material = "100% Full-Grain Calfskin",
                    NewPrice = 260m,
                    OldPrice = 310m,
                    StockQuantity = 11,
                    Colors = ["#1A1C1E", "#4A3B31"],
                    Sizes = ["One Size"],
                    CouponCode = "BAG10",
                    CouponDiscountPercent = 10m,
                    CategoryId = bags.Id,
                    Photos = [new Photo { ImageName = "/images/products/leather-bag.jpg" }]
                },
                new()
                {
                    Name = "Cashmere Cap",
                    Description = "Unstructured six-panel cap tailored from brushed Scottish cashmere blend.",
                    Brand = "Curated",
                    Material = "70% Cashmere / 30% Wool",
                    NewPrice = 75m,
                    OldPrice = 0m,
                    StockQuantity = 3,
                    Colors = ["#1A1C1E", "#5C534A"],
                    Sizes = ["One Size"],
                    CategoryId = accessories.Id,
                    Photos = [new Photo { ImageName = "/images/products/cashmere-cap.jpg" }]
                }
            };

            db.Products.AddRange(products);
            await db.SaveChangesAsync();

            logger.LogInformation("Seeded Curated Fashion catalog ({CategoryCount} categories, {ProductCount} products).", 4, products.Count);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Skipping CatalogSeeder at startup.");
        }
    }

    private static async Task EnsureDefaultCouponsAsync(AppDbContext db)
    {
        var defaults = new Dictionary<string, (string Code, decimal Percent)>
        {
            ["Merino Turtleneck"] = ("MERINO15", 15m),
            ["Wool Trench Coat"] = ("TRENCH20", 20m),
            ["Sculpted Leather Bag"] = ("BAG10", 10m),
        };

        var candidates = await db.Products
            .Where(p => defaults.Keys.Contains(p.Name) && p.CouponCode == null)
            .ToListAsync();

        if (candidates.Count == 0)
            return;

        foreach (var product in candidates)
        {
            if (defaults.TryGetValue(product.Name, out var coupon))
            {
                product.CouponCode = coupon.Code;
                product.CouponDiscountPercent = coupon.Percent;
            }
        }

        await db.SaveChangesAsync();
    }
}
