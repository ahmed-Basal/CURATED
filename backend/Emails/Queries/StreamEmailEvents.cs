using System.Net.ServerSentEvents;
using System.Runtime.CompilerServices;
using System.Security.Claims;
using api.Account;
using api.Shared;
using Microsoft.AspNetCore.Mvc;

namespace api.Emails.Queries;

public static class StreamEmailEvents
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/emails/stream", Handle)
               .WithTags("Emails")
               .RequireAuthorization()
               .WithSummary("Stream real-time email job statuses over Server-Sent Events (SSE).")
               .Produces(StatusCodes.Status200OK, contentType: "text/event-stream")
               .Produces(StatusCodes.Status401Unauthorized);
        }
    }

    public static IResult Handle(
        [FromQuery] string? email,
        ClaimsPrincipal user,
        EmailEventBroadcaster broadcaster,
        CancellationToken ct)
    {
        var isAdmin = user.IsInRole(Roles.Admin);
        var effectiveEmail = isAdmin
            ? (string.IsNullOrWhiteSpace(email) ? null : email.Trim())
            : user.GetUserEmail();

        if (!isAdmin && string.IsNullOrWhiteSpace(effectiveEmail))
            return Results.Unauthorized();

        return TypedResults.ServerSentEvents(StreamAsync(effectiveEmail, broadcaster, ct));
    }

    private static async IAsyncEnumerable<SseItem<EmailStatusEvent>> StreamAsync(
        string? email,
        EmailEventBroadcaster broadcaster,
        [EnumeratorCancellation] CancellationToken ct)
    {
        var (clientId, reader) = broadcaster.Subscribe();

        try
        {
            yield return new SseItem<EmailStatusEvent>(
                new EmailStatusEvent(
                    "system",
                    email ?? "*",
                    "SSE Stream",
                    "connected",
                    "Subscribed to email status events.",
                    DateTime.UtcNow),
                eventType: "connected");

            await foreach (var evt in reader.ReadAllAsync(ct))
            {
                if (!string.IsNullOrWhiteSpace(email) &&
                    !evt.To.Equals(email, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                yield return new SseItem<EmailStatusEvent>(evt, eventType: "email-status");
            }
        }
        finally
        {
            broadcaster.Unsubscribe(clientId);
        }
    }
}
