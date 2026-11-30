using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Account;

public sealed class Address
{
    public int Id { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string ZipCode { get; set; } = string.Empty;
    public string Street { get; set; } = string.Empty;
    public string State { get; set; } = string.Empty;

    public string AppUserId { get; set; } = string.Empty;
    public AppUser AppUser { get; set; } = null!;
}

public sealed class AddressConfiguration : IEntityTypeConfiguration<Address>
{
    public void Configure(EntityTypeBuilder<Address> builder)
    {
        builder.HasIndex(a => a.AppUserId).IsUnique();

        builder.HasOne(a => a.AppUser)
            .WithOne(u => u.Address)
            .HasForeignKey<Address>(a => a.AppUserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
