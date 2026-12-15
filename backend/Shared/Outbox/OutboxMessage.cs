using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Shared.Outbox;

public static class OutboxEventTypes
{
    public const string OrderCreated = "OrderCreated";
    public const string OrderPaymentStatus = "OrderPaymentStatus";
    public const string OrderExpired = "OrderExpired";
}

public sealed class OutboxMessage
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Type { get; set; } = string.Empty;
    public string PayloadJson { get; set; } = string.Empty;
    public string? CorrelationId { get; set; }
    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ProcessedAtUtc { get; set; }
    public int Attempts { get; set; }
    public DateTime? NextRetryAtUtc { get; set; }
    public DateTime? DeadLetteredAtUtc { get; set; }
    public string? LastError { get; set; }
}

public sealed class OutboxMessageConfiguration : IEntityTypeConfiguration<OutboxMessage>
{
    public void Configure(EntityTypeBuilder<OutboxMessage> builder)
    {
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Type).IsRequired().HasMaxLength(100);
        builder.Property(x => x.PayloadJson).IsRequired();
        builder.Property(x => x.CorrelationId).HasMaxLength(64);
        builder.Property(x => x.LastError).HasMaxLength(1000);

        builder.HasIndex(x => new { x.NextRetryAtUtc, x.OccurredAtUtc })
            .HasFilter("\"ProcessedAtUtc\" IS NULL AND \"DeadLetteredAtUtc\" IS NULL");

        builder.HasIndex(x => x.DeadLetteredAtUtc)
            .HasFilter("\"DeadLetteredAtUtc\" IS NOT NULL");
    }
}
