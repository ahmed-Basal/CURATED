using System.Security.Claims;
using api.Account;
using api.Shared;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace api.Chat;

[Authorize]
public sealed class ChatHub(AppDbContext db) : Hub
{
    public sealed record ChatMessageDto(
        int Id,
        string ConversationUserId,
        string SenderId,
        string SenderName,
        string SenderRole,
        string Content,
        DateTime SentAt,
        bool IsRead);

    public override async Task OnConnectedAsync()
    {
        var userId = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.IsNullOrWhiteSpace(userId))
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"chat:{userId}");
        }

        if (Context.User?.IsInRole(Roles.Admin) == true)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, "chat:admins");
        }

        await base.OnConnectedAsync();
    }

    public async Task SendMessage(string content, string? targetUserId = null)
    {
        var trimmed = content?.Trim();
        if (string.IsNullOrWhiteSpace(trimmed))
            throw new HubException("Message cannot be empty.");

        if (trimmed.Length > 1500)
            trimmed = trimmed[..1500];

        var senderId = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(senderId))
            throw new HubException("Unauthorized.");

        var isAdmin = Context.User?.IsInRole(Roles.Admin) == true;
        var conversationUserId = isAdmin && !string.IsNullOrWhiteSpace(targetUserId)
            ? targetUserId.Trim()
            : senderId;

        var sender = await db.Users
            .AsNoTracking()
            .Where(u => u.Id == senderId)
            .Select(u => new { u.DisplayName, u.UserName })
            .FirstOrDefaultAsync();

        var senderName = sender?.DisplayName ?? sender?.UserName ?? "Client";
        var senderRole = isAdmin ? Roles.Admin : Roles.Customer;

        var message = new ChatMessage
        {
            ConversationUserId = conversationUserId,
            SenderId = senderId,
            SenderName = senderName,
            SenderRole = senderRole,
            Content = trimmed,
            SentAt = DateTime.UtcNow,
            IsRead = false
        };

        db.ChatMessages.Add(message);
        await db.SaveChangesAsync();

        var dto = new ChatMessageDto(
            message.Id,
            message.ConversationUserId,
            message.SenderId,
            message.SenderName,
            message.SenderRole,
            message.Content,
            message.SentAt,
            message.IsRead);

        // Single multi-group broadcast avoids duplicate delivery when an admin belongs to both groups.
        await Clients.Groups([$"chat:{conversationUserId}", "chat:admins"]).SendAsync("ReceiveMessage", dto);
    }

    public async Task MarkAsRead(string conversationUserId)
    {
        var userId = Context.User?.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(userId) || string.IsNullOrWhiteSpace(conversationUserId))
            return;

        var isAdmin = Context.User?.IsInRole(Roles.Admin) == true;
        var targetId = isAdmin ? conversationUserId.Trim() : userId;

        var updatedCount = await db.ChatMessages
            .Where(m => m.ConversationUserId == targetId && !m.IsRead && m.SenderId != userId)
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.IsRead, true));

        if (updatedCount == 0)
            return;

        await Clients.Groups([$"chat:{targetId}", "chat:admins"]).SendAsync("MessagesRead", new
        {
            conversationUserId = targetId,
            readByUserId = userId,
            readByRole = isAdmin ? Roles.Admin : Roles.Customer
        });
    }
}
