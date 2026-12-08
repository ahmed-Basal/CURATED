using System.Net.ServerSentEvents;
using System.Runtime.CompilerServices;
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
               .WithSummary("Stream real-time email job statuses over Server-Sent Events (SSE).")
               .Produces(StatusCodes.Status200OK, contentType: "text/event-stream");
        }
    }

    public static IResult Handle(
        [FromQuery] string? email,
        EmailEventBroadcaster broadcaster,
        CancellationToken ct)
    {
        return TypedResults.ServerSentEvents(StreamAsync(email, broadcaster, ct));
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
