using api.Checkout;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Orders;

public enum OrderStatus
{
    Pending = 0,
    PaymentReceived = 1,
    PaymentFailed = 2,
    Shipped = 3,
    Cancelled = 4
}

public sealed class ShippingAddress
{
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Street { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;
    public string ZipCode { get; set; } = string.Empty;
}

public sealed class Order
{
    public int Id { get; set; }
    public string BuyerEmail { get; set; } = string.Empty;
    public string UserId { get; set; } = string.Empty;
    public DateTime OrderDate { get; set; } = DateTime.UtcNow;
    public decimal Subtotal { get; set; }
    public decimal ShippingPrice { get; set; }
    public decimal Total => Subtotal + ShippingPrice;
    public string? PaymentIntentId { get; set; }
    public OrderStatus Status { get; set; } = OrderStatus.Pending;

    public ShippingAddress ShippingAddress { get; set; } = new();

    public int DeliveryMethodId { get; set; }
    public DeliveryMethod DeliveryMethod { get; set; } = null!;

    public List<OrderItem> Items { get; set; } = [];
}

public sealed class OrderItem
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public string PictureUrl { get; set; } = string.Empty;
    public string? Color { get; set; }
    public string? Size { get; set; }
    public decimal Price { get; set; }
    public int Quantity { get; set; }

    public int OrderId { get; set; }
    public Order Order { get; set; } = null!;
}

public sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        builder.Property(o => o.BuyerEmail).IsRequired().HasMaxLength(256);
        builder.Property(o => o.UserId).IsRequired().HasMaxLength(128);
        builder.Property(o => o.PaymentIntentId).HasMaxLength(128);
        builder.Property(o => o.Subtotal).HasPrecision(18, 2);
        builder.Property(o => o.ShippingPrice).HasPrecision(18, 2);
        builder.Property(o => o.Status).HasConversion<string>().HasMaxLength(32);

        builder.HasIndex(o => o.PaymentIntentId)
            .IsUnique()
            .HasFilter("\"PaymentIntentId\" IS NOT NULL");

        builder.HasIndex(o => new { o.UserId, o.OrderDate })
            .IsDescending(false, true);

        builder.HasIndex(o => new { o.Status, o.OrderDate })
            .HasFilter("\"Status\" = 'Pending'");

        builder.OwnsOne(o => o.ShippingAddress, sa =>
        {
            sa.Property(a => a.FirstName).IsRequired().HasMaxLength(100);
            sa.Property(a => a.LastName).IsRequired().HasMaxLength(100);
            sa.Property(a => a.Street).IsRequired().HasMaxLength(200);
            sa.Property(a => a.City).IsRequired().HasMaxLength(100);
            sa.Property(a => a.State).IsRequired().HasMaxLength(100);
            sa.Property(a => a.ZipCode).IsRequired().HasMaxLength(30);
        });

        builder.HasOne(o => o.DeliveryMethod)
            .WithMany()
            .HasForeignKey(o => o.DeliveryMethodId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(o => o.Items)
            .WithOne(i => i.Order)
            .HasForeignKey(i => i.OrderId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class OrderItemConfiguration : IEntityTypeConfiguration<OrderItem>
{
    public void Configure(EntityTypeBuilder<OrderItem> builder)
    {
        builder.Property(i => i.ProductName).IsRequired().HasMaxLength(200);
        builder.Property(i => i.Color).HasMaxLength(50);
        builder.Property(i => i.Size).HasMaxLength(50);
        builder.Property(i => i.Price).HasPrecision(18, 2);
    }
}
