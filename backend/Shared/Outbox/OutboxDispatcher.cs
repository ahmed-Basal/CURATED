using System.Diagnostics;
using System.Text.Json;
using api.Basket;
using api.Emails;
using Hangfire;
using Microsoft.EntityFrameworkCore;

namespace api.Shared.Outbox;

public sealed record OrderCreatedOutboxPayload(
    int OrderId,
    string UserId,
    string BuyerEmail,
    decimal Total,
    string TrackingId);

public sealed record OrderPaymentStatusOutboxPayload(
    int OrderId,
    string BuyerEmail,
    bool Succeeded,
    string TrackingId);

public sealed record OrderExpiredOutboxPayload(
    int OrderId,
    string BuyerEmail,
    string TrackingId);

public sealed class OutboxDispatcher(
    AppDbContext db,
    IBasketStore basketStore,
    IBackgroundJobClient jobs,
    EmailEventBroadcaster broadcaster,
    ILogger<OutboxDispatcher> logger)
{
    private const int MaxAttempts = 5;
    private static readonly int[] RetryDelaysSeconds = [10, 30, 120, 600, 1800];

    public async Task<int> ProcessBatchAsync(int batchSize = 20, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;

        var pending = await db.OutboxMessages
            .Where(m => m.ProcessedAtUtc == null
                        && m.DeadLetteredAtUtc == null
                        && (m.NextRetryAtUtc == null || m.NextRetryAtUtc <= now))
            .OrderBy(m => m.OccurredAtUtc)
            .Take(batchSize)
            .ToListAsync(ct);

        if (pending.Count == 0)
            return 0;

        var processedCount = 0;

        foreach (var message in pending)
        {
            var sw = Stopwatch.StartNew();
            using var activity = CuratedDiagnostics.ActivitySource.StartActivity($"outbox.dispatch.{message.Type}");
            activity?.SetTag("outbox.message_id", message.Id);
            activity?.SetTag("correlation.id", message.CorrelationId);

            try
            {
                await DispatchSingleAsync(message, ct);
                message.ProcessedAtUtc = DateTime.UtcNow;
                message.LastError = null;
                processedCount++;

                CuratedDiagnostics.OutboxDispatched.Add(1, new KeyValuePair<string, object?>("type", message.Type));
            }
            catch (Exception ex)
            {
                message.Attempts++;
                message.LastError = ex.Message.Length > 1000 ? ex.Message[..1000] : ex.Message;

                if (message.Attempts >= MaxAttempts)
                {
                    message.DeadLetteredAtUtc = DateTime.UtcNow;
                    CuratedDiagnostics.OutboxDeadLettered.Add(1, new KeyValuePair<string, object?>("type", message.Type));
                    logger.LogError(ex, "Outbox message {MessageId} ({Type}) dead-lettered after {Attempts} attempts.",
                        message.Id, message.Type, message.Attempts);
                }
                else
                {
                    var delaySeconds = RetryDelaysSeconds[Math.Min(message.Attempts - 1, RetryDelaysSeconds.Length - 1)];
                    message.NextRetryAtUtc = DateTime.UtcNow.AddSeconds(delaySeconds);
                    logger.LogWarning(ex, "Outbox message {MessageId} ({Type}) failed attempt {Attempt}/{Max}; retrying in {Delay}s.",
                        message.Id, message.Type, message.Attempts, MaxAttempts, delaySeconds);
                }
            }
            finally
            {
                sw.Stop();
                CuratedDiagnostics.OutboxDispatchDurationMs.Record(sw.Elapsed.TotalMilliseconds);
            }
        }

        await db.SaveChangesAsync(ct);
        return processedCount;
    }

    private async Task DispatchSingleAsync(OutboxMessage message, CancellationToken ct)
    {
        switch (message.Type)
        {
            case OutboxEventTypes.OrderCreated:
            {
                var payload = JsonSerializer.Deserialize<OrderCreatedOutboxPayload>(message.PayloadJson)
                              ?? throw new InvalidOperationException("Invalid OrderCreated outbox payload.");

                // Idempotent Redis basket cleanup guaranteed even if initial post-commit delete failed.
                await basketStore.DeleteAsync(payload.UserId, ct);

                EmailBackgroundJob.EnqueueWithTrackingId(
                    jobs,
                    broadcaster,
                    payload.TrackingId,
                    payload.BuyerEmail,
                    $"Order #{payload.OrderId} Confirmed",
                    EmailTemplates.OrderConfirmationEmail(payload.OrderId, payload.Total));
                break;
            }
            case OutboxEventTypes.OrderPaymentStatus:
            {
                var payload = JsonSerializer.Deserialize<OrderPaymentStatusOutboxPayload>(message.PayloadJson)
                              ?? throw new InvalidOperationException("Invalid OrderPaymentStatus outbox payload.");

                var subject = payload.Succeeded
                    ? $"Payment Received - Order #{payload.OrderId}"
                    : $"Payment Failed - Order #{payload.OrderId}";

                EmailBackgroundJob.EnqueueWithTrackingId(
                    jobs,
                    broadcaster,
                    payload.TrackingId,
                    payload.BuyerEmail,
                    subject,
                    EmailTemplates.PaymentStatusEmail(payload.OrderId, payload.Succeeded));
                break;
            }
            case OutboxEventTypes.OrderExpired:
            {
                var payload = JsonSerializer.Deserialize<OrderExpiredOutboxPayload>(message.PayloadJson)
                              ?? throw new InvalidOperationException("Invalid OrderExpired outbox payload.");

                EmailBackgroundJob.EnqueueWithTrackingId(
                    jobs,
                    broadcaster,
                    payload.TrackingId,
                    payload.BuyerEmail,
                    $"Order #{payload.OrderId} Cancelled (Payment Timed Out)",
                    $"<p>Your pending Order #{payload.OrderId} expired without completed payment and has been cancelled. Reserved stock has been released.</p>");
                break;
            }
            default:
                throw new InvalidOperationException($"Unknown outbox message type '{message.Type}'.");
        }
    }
}
