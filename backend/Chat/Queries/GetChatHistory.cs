using System.Security.Claims;
using api.Account;
using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Chat.Queries;

public static class GetChatHistory
{
    public sealed record ChatConversationDto(
        string UserId,
        string DisplayName,
        string Email,
        string LastMessage,
        DateTime LastSentAt,
        int UnreadCount);

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/chat/messages", async (
                string? userId,
                int? beforeId,
                int? limit,
                ClaimsPrincipal user,
                AppDbContext db,
                CancellationToken ct) =>
            {
                var currentUserId = user.FindFirstValue(ClaimTypes.NameIdentifier);
                if (string.IsNullOrWhiteSpace(currentUserId))
                    return Results.Unauthorized();

                var isAdmin = user.IsInRole(Roles.Admin);
                var targetId = isAdmin && !string.IsNullOrWhiteSpace(userId)
                    ? userId.Trim()
                    : currentUserId;

                var take = Math.Clamp(limit ?? 100, 1, 100);

                var query = db.ChatMessages
                    .AsNoTracking()
                    .Where(m => m.ConversationUserId == targetId);

                if (beforeId.HasValue && beforeId.Value > 0)
                    query = query.Where(m => m.Id < beforeId.Value);

                // Fetch the LATEST N messages, then return them in ascending chronological order.
                var latestDescending = await query
                    .OrderByDescending(m => m.Id)
                    .Take(take)
                    .Select(m => new ChatHub.ChatMessageDto(
                        m.Id,
                        m.ConversationUserId,
                        m.SenderId,
                        m.SenderName,
                        m.SenderRole,
                        m.Content,
                        m.SentAt,
                        m.IsRead))
                    .ToListAsync(ct);

                latestDescending.Reverse();
                return Results.Ok(latestDescending);
            })
            .WithTags("Chat")
            .RequireAuthorization()
            .Produces<IReadOnlyList<ChatHub.ChatMessageDto>>();

            app.MapGet("/chat/conversations", async (
                ClaimsPrincipal user,
                AppDbContext db,
                CancellationToken ct) =>
            {
                var adminId = user.FindFirstValue(ClaimTypes.NameIdentifier);

                var grouped = await db.ChatMessages
                    .AsNoTracking()
                    .GroupBy(m => m.ConversationUserId)
                    .Select(g => new
                    {
                        UserId = g.Key,
                        LastMessage = g.OrderByDescending(m => m.Id).Select(m => m.Content).FirstOrDefault() ?? "",
                        LastSentAt = g.Max(m => m.SentAt),
                        UnreadCount = g.Count(m => !m.IsRead && m.SenderId != adminId)
                    })
                    .OrderByDescending(x => x.LastSentAt)
                    .ToListAsync(ct);

                var userIds = grouped.Select(x => x.UserId).ToList();
                var users = await db.Users
                    .AsNoTracking()
                    .Where(u => userIds.Contains(u.Id))
                    .ToDictionaryAsync(u => u.Id, ct);

                var result = grouped.Select(g =>
                {
                    users.TryGetValue(g.UserId, out var u);
                    return new ChatConversationDto(
                        g.UserId,
                        u?.DisplayName ?? u?.UserName ?? "Client",
                        u?.Email ?? "",
                        g.LastMessage,
                        g.LastSentAt,
                        g.UnreadCount);
                }).ToList();

                return Results.Ok(result);
            })
            .WithTags("Chat")
            .RequireAuthorization("AdminOnly")
            .Produces<IReadOnlyList<ChatConversationDto>>();
        }
    }
}
