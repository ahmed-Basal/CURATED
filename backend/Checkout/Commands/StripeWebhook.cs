using System.Diagnostics;
using System.Text.Json;
using api.Orders;
using api.Shared;
using api.Shared.Outbox;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;
using Stripe;

namespace api.Checkout.Commands;

public enum WebhookProcessingOutcome
{
    Processed = 0,
    Duplicate = 1,
    OrderPendingRetry = 2,
    Ignored = 3
}

public static class StripeWebhook
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/checkout/webhook", HandleAsync)
               .WithTags("Checkout")
               .Produces(StatusCodes.Status200OK)
               .Produces<ApiResponse>(StatusCodes.Status400BadRequest)
               .Produces(StatusCodes.Status503ServiceUnavailable);
        }
    }

    public static async Task<IResult> HandleAsync(
        HttpRequest request,
        AppDbContext db,
        IConfiguration configuration,
        OutboxSignal outboxSignal,
        IOutputCacheStore cache,
        ILoggerFactory loggerFactory,
        CancellationToken ct)
    {
        var webhookSecret = configuration["StripeSettings:WebhookSecret"];
        if (string.IsNullOrWhiteSpace(webhookSecret))
            return Results.BadRequest(new ApiResponse(400, "Stripe WebhookSecret is not configured."));

        using var reader = new StreamReader(request.Body);
        var json = await reader.ReadToEndAsync(ct);

        Event stripeEvent;
        try
        {
            var signature = request.Headers["Stripe-Signature"].ToString();
            stripeEvent = EventUtility.ConstructEvent(json, signature, webhookSecret, throwOnApiVersionMismatch: false);
        }
        catch (StripeException ex)
        {
            return Results.BadRequest(new ApiResponse(400, $"Invalid Stripe webhook signature: {ex.Message}"));
        }

        var logger = loggerFactory.CreateLogger(typeof(StripeWebhook).FullName ?? nameof(StripeWebhook));
        var outcome = await ProcessStripeEventAsync(stripeEvent, db, outboxSignal, cache, logger, ct);
        if (outcome == WebhookProcessingOutcome.OrderPendingRetry)
        {
            request.HttpContext.Response.Headers.RetryAfter = "5";
            return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
        }

        return Results.Ok();
    }

    public static async Task<WebhookProcessingOutcome> ProcessStripeEventAsync(
        Event stripeEvent,
        AppDbContext db,
        OutboxSignal? outboxSignal,
        IOutputCacheStore cache,
        ILogger? logger = null,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(stripeEvent.Id))
            return WebhookProcessingOutcome.Ignored;

        var alreadyProcessed = await db.ProcessedWebhookEvents
            .AsNoTracking()
            .AnyAsync(e => e.EventId == stripeEvent.Id, ct);
        if (alreadyProcessed)
        {
            CuratedDiagnostics.WebhooksDuplicates.Add(1);
            return WebhookProcessingOutcome.Duplicate;
        }

        if (stripeEvent.Data.Object is not PaymentIntent intent || string.IsNullOrWhiteSpace(intent.Id))
            return WebhookProcessingOutcome.Ignored;

        var order = await db.Orders
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.PaymentIntentId == intent.Id, ct);

        if (order is null)
        {
            if (stripeEvent.Type is EventTypes.PaymentIntentSucceeded
                or EventTypes.PaymentIntentPaymentFailed
                or EventTypes.PaymentIntentCanceled)
            {
                if (DateTime.UtcNow - stripeEvent.Created < TimeSpan.FromHours(24))
                {
                    logger?.LogWarning(
                        "Stripe webhook {EventId} ({EventType}) arrived before order for PaymentIntent {PaymentIntentId} was committed; requesting retry.",
                        stripeEvent.Id, stripeEvent.Type, intent.Id);
                    return WebhookProcessingOutcome.OrderPendingRetry;
                }

                logger?.LogWarning(
                    "Stale Stripe webhook {EventId} ({EventType}) for unknown PaymentIntent {PaymentIntentId} (>24h old); recording and ignoring.",
                    stripeEvent.Id, stripeEvent.Type, intent.Id);

                db.ProcessedWebhookEvents.Add(new ProcessedWebhookEvent
                {
                    EventId = stripeEvent.Id,
                    EventType = stripeEvent.Type,
                    PaymentIntentId = intent.Id,
                    ProcessedAtUtc = DateTime.UtcNow
                });
                await db.SaveChangesAsync(ct);
            }

            return WebhookProcessingOutcome.Ignored;
        }

        // Guard: if payment succeeded after the order was auto-cancelled by PendingOrderExpirationJob, alert ops for refund.
        if (order.Status == OrderStatus.Cancelled && stripeEvent.Type == EventTypes.PaymentIntentSucceeded)
        {
            CuratedDiagnostics.WebhooksLatePaymentAlerts.Add(1);
            logger?.LogCritical(
                "Late payment_intent.succeeded received for already-cancelled Order #{OrderId} (PaymentIntent {PaymentIntentId}). Manual refund review required.",
                order.Id, intent.Id);

            db.ProcessedWebhookEvents.Add(new ProcessedWebhookEvent
            {
                EventId = stripeEvent.Id,
                EventType = stripeEvent.Type,
                PaymentIntentId = intent.Id,
                ProcessedAtUtc = DateTime.UtcNow
            });
            await db.SaveChangesAsync(ct);
            return WebhookProcessingOutcome.Processed;
        }

        // Idempotency guard: only transition orders that are still Pending so replays never double-restock or re-email.
        if (order.Status != OrderStatus.Pending)
        {
            CuratedDiagnostics.WebhooksDuplicates.Add(1);
            return WebhookProcessingOutcome.Duplicate;
        }

        var trackingId = Guid.NewGuid().ToString("N");
        var correlationId = Activity.Current?.TraceId.ToString();

        if (stripeEvent.Type == EventTypes.PaymentIntentSucceeded)
        {
            order.Status = OrderStatus.PaymentReceived;
            db.ProcessedWebhookEvents.Add(new ProcessedWebhookEvent
            {
                EventId = stripeEvent.Id,
                EventType = stripeEvent.Type,
                PaymentIntentId = intent.Id,
                ProcessedAtUtc = DateTime.UtcNow
            });
            db.OutboxMessages.Add(new OutboxMessage
            {
                Type = OutboxEventTypes.OrderPaymentStatus,
                CorrelationId = correlationId,
                PayloadJson = JsonSerializer.Serialize(new OrderPaymentStatusOutboxPayload(
                    order.Id, order.BuyerEmail, Succeeded: true, trackingId))
            });
            await db.SaveChangesAsync(ct);
            outboxSignal?.Notify();
            CuratedDiagnostics.WebhooksProcessed.Add(1, new KeyValuePair<string, object?>("type", stripeEvent.Type));
            return WebhookProcessingOutcome.Processed;
        }

        if (stripeEvent.Type == EventTypes.PaymentIntentPaymentFailed ||
            stripeEvent.Type == EventTypes.PaymentIntentCanceled)
        {
            order.Status = stripeEvent.Type == EventTypes.PaymentIntentCanceled
                ? OrderStatus.Cancelled
                : OrderStatus.PaymentFailed;

            // Atomically restore inventory for every item in the failed/canceled order.
            var productIds = order.Items.Select(i => i.ProductId).Distinct().ToList();
            if (productIds.Count > 0)
            {
                var productsById = await db.Products
                    .Where(p => productIds.Contains(p.Id))
                    .ToDictionaryAsync(p => p.Id, ct);

                foreach (var item in order.Items)
                {
                    if (productsById.TryGetValue(item.ProductId, out var product))
                    {
                        product.StockQuantity += item.Quantity;
                    }
                }
            }

            db.ProcessedWebhookEvents.Add(new ProcessedWebhookEvent
            {
                EventId = stripeEvent.Id,
                EventType = stripeEvent.Type,
                PaymentIntentId = intent.Id,
                ProcessedAtUtc = DateTime.UtcNow
            });
            db.OutboxMessages.Add(new OutboxMessage
            {
                Type = OutboxEventTypes.OrderPaymentStatus,
                CorrelationId = correlationId,
                PayloadJson = JsonSerializer.Serialize(new OrderPaymentStatusOutboxPayload(
                    order.Id, order.BuyerEmail, Succeeded: false, trackingId))
            });
            await db.SaveChangesAsync(ct);
            outboxSignal?.Notify();
            await cache.EvictByTagAsync("catalog", ct);
            CuratedDiagnostics.WebhooksProcessed.Add(1, new KeyValuePair<string, object?>("type", stripeEvent.Type));
            return WebhookProcessingOutcome.Processed;
        }

        return WebhookProcessingOutcome.Ignored;
    }
}
