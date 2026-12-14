using Microsoft.EntityFrameworkCore;

namespace api.Shared.Outbox;

public static class OutboxAdminEndpoints
{
    public sealed record DeadLetterItem(
        Guid Id,
        string Type,
        string? CorrelationId,
        DateTime OccurredAtUtc,
        int Attempts,
        DateTime DeadLetteredAtUtc,
        string? LastError);

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/admin/outbox/dead-letters", async (AppDbContext db, CancellationToken ct) =>
            {
                var items = await db.OutboxMessages
                    .AsNoTracking()
                    .Where(m => m.DeadLetteredAtUtc != null)
                    .OrderByDescending(m => m.DeadLetteredAtUtc)
                    .Take(100)
                    .Select(m => new DeadLetterItem(
                        m.Id,
                        m.Type,
                        m.CorrelationId,
                        m.OccurredAtUtc,
                        m.Attempts,
                        m.DeadLetteredAtUtc!.Value,
                        m.LastError))
                    .ToListAsync(ct);

                return Results.Ok(items);
            })
            .WithTags("Admin")
            .RequireAuthorization("AdminOnly")
            .Produces<List<DeadLetterItem>>();

            app.MapPost("/admin/outbox/{id:guid}/retry", async (
                Guid id,
                AppDbContext db,
                OutboxSignal signal,
                CancellationToken ct) =>
            {
                var message = await db.OutboxMessages.FirstOrDefaultAsync(m => m.Id == id, ct);
                if (message is null)
                    return Results.NotFound(new ApiResponse(404, $"Outbox message '{id}' not found."));

                message.DeadLetteredAtUtc = null;
                message.Attempts = 0;
                message.NextRetryAtUtc = DateTime.UtcNow;
                message.LastError = null;
                await db.SaveChangesAsync(ct);

                signal.Notify();
                return Results.Ok(new ApiResponse(200, "Outbox message re-queued for dispatch."));
            })
            .WithTags("Admin")
            .RequireAuthorization("AdminOnly")
            .Produces<ApiResponse>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound);
        }
    }
}
