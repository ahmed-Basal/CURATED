using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Products;

public sealed class Photo
{
    public int Id { get; set; }
    public string ImageName { get; set; } = string.Empty;
    public int ProductId { get; set; }
    public Product Product { get; set; } = null!;
}

public sealed class PhotoConfiguration : IEntityTypeConfiguration<Photo>
{
    public void Configure(EntityTypeBuilder<Photo> builder)
    {
        builder.Property(x => x.ImageName).IsRequired();

        builder.HasOne(x => x.Product)
            .WithMany(p => p.Photos)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasData(new Photo
        {
            Id = 1,
            ImageName = "image1.jpg",
            ProductId = 1
        });
    }
}
