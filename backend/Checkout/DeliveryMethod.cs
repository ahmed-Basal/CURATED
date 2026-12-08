using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Checkout;

public sealed class DeliveryMethod
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public string DeliveryTime { get; set; } = string.Empty;
}

public sealed class DeliveryMethodConfiguration : IEntityTypeConfiguration<DeliveryMethod>
{
    public void Configure(EntityTypeBuilder<DeliveryMethod> builder)
    {
        builder.Property(x => x.Name).IsRequired();
        builder.Property(x => x.Description).IsRequired();
        builder.Property(x => x.DeliveryTime).IsRequired();
        builder.Property(x => x.Price).HasPrecision(18, 2);

        builder.HasData(
            new DeliveryMethod
            {
                Id = 1,
                DeliveryTime = "only a week",
                Description = "the first fast delivery",
                Name = "DHL",
                Price = 15m
            },
            new DeliveryMethod
            {
                Id = 2,
                DeliveryTime = "only two weeks",
                Description = "Make your product safe",
                Name = "Express",
                Price = 121m
            });
    }
}
