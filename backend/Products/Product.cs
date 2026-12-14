using api.Categories;
using api.Comments;
using api.Favorites;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Products;

public sealed class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Brand { get; set; } = string.Empty;
    public string Material { get; set; } = string.Empty;
    public decimal NewPrice { get; set; }
    public decimal OldPrice { get; set; }
    public int StockQuantity { get; set; }
    public List<string> Colors { get; set; } = [];
    public List<string> Sizes { get; set; } = [];
    public string? CouponCode { get; set; }
    public decimal CouponDiscountPercent { get; set; }

    // Mapped to SQL Server rowversion for optimistic concurrency
    public byte[]? Version { get; set; }

    public int CategoryId { get; set; }
    public Category Category { get; set; } = null!;

    public List<Photo> Photos { get; set; } = [];
    public List<Comment> Comments { get; set; } = [];
    public List<Favorite> Favorites { get; set; } = [];
}

public sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.Property(x => x.Name).IsRequired();
        builder.Property(x => x.Description).IsRequired();
        builder.Property(x => x.Brand).HasMaxLength(100);
        builder.Property(x => x.Material).HasMaxLength(200);
        builder.Property(x => x.OldPrice).HasPrecision(18, 2);
        builder.Property(x => x.NewPrice).HasPrecision(18, 2);
        builder.Property(x => x.CouponCode).HasMaxLength(50);
        builder.Property(x => x.CouponDiscountPercent).HasPrecision(5, 2);
        builder.Property(x => x.Version).IsRowVersion();

        builder.HasIndex(x => new { x.CategoryId, x.NewPrice });
        builder.HasIndex(x => x.Brand);
        builder.HasIndex(x => x.StockQuantity);

        builder.HasOne(x => x.Category)
            .WithMany(c => c.Products)
            .HasForeignKey(x => x.CategoryId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasData(new Product
        {
            Id = 1,
            Name = "test",
            Description = "test",
            Brand = "Curated",
            Material = "100% Cotton",
            CategoryId = 1,
            NewPrice = 20.5m,
            OldPrice = 0m,
            StockQuantity = 25,
            Colors = ["#1A1C1E", "#D14949", "#FFFFFF"],
            Sizes = ["S", "M", "L", "XL"]
        });
    }
}
