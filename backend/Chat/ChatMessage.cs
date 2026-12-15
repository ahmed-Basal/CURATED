using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace api.Chat;

public sealed class ChatMessage
{
    public int Id { get; set; }
    public string ConversationUserId { get; set; } = string.Empty;
    public string SenderId { get; set; } = string.Empty;
    public string SenderName { get; set; } = string.Empty;
    public string SenderRole { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public DateTime SentAt { get; set; } = DateTime.UtcNow;
    public bool IsRead { get; set; }
}

public sealed class ChatMessageConfiguration : IEntityTypeConfiguration<ChatMessage>
{
    public void Configure(EntityTypeBuilder<ChatMessage> builder)
    {
        builder.Property(x => x.ConversationUserId).IsRequired().HasMaxLength(128);
        builder.Property(x => x.SenderId).IsRequired().HasMaxLength(128);
        builder.Property(x => x.SenderName).IsRequired().HasMaxLength(120);
        builder.Property(x => x.SenderRole).IsRequired().HasMaxLength(32);
        builder.Property(x => x.Content).IsRequired().HasMaxLength(1500);
        builder.HasIndex(x => new { x.ConversationUserId, x.SentAt });
        builder.HasIndex(x => new { x.ConversationUserId, x.IsRead })
            .HasFilter("\"IsRead\" = false");
    }
}
