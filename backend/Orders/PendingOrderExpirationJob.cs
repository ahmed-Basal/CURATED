using System.Diagnostics;
using System.Text.Json;
using api.Checkout.Commands;
using api.Shared;
using api.Shared.Outbox;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;

namespace api.Orders;

public sealed class PendingOrderExpirationJob(
    AppDbContext db,
    IPaymentIntentGateway paymentGateway,
    OutboxSignal outboxSignal,
    IOutputCacheStore cache,
    IConfiguration configuration,
    ILogger<PendingOrderExpirationJob> logger)
{
    public async Task<int> ExpireAsync(CancellationToken ct = default)
    {
        var expirationMinutes = configuration.GetValue<int>("Orders:PendingExpirationMinutes", 30);
        if (expirationMinutes <= 0)
            expirationMinutes = 30;

        var cutoffUtc = DateTime.UtcNow.AddMinutes(-expirationMinutes);

        var staleOrderIds = await db.Orders
            .AsNoTracking()
            .Where(o => o.Status == OrderStatus.Pending && o.OrderDate <= cutoffUtc)
            .OrderBy(o => o.OrderDate)
            .Take(50)
            .Select(o => o.Id)
            .ToListAsync(ct);

        if (staleOrderIds.Count == 0)
            return 0;

        var expiredCount = 0;

        foreach (var orderId in staleOrderIds)
        {
            string? paymentIntentToCancel = null;
            var committed = false;

            for (var attempt = 0; attempt < 3 && !committed; attempt++)
            {
                db.ChangeTracker.Clear();

                var order = await db.Orders
                    .Include(o => o.Items)
                    .FirstOrDefaultAsync(o => o.Id == orderId, ct);

                if (order is null || order.Status != OrderStatus.Pending)
                    break;

                order.Status = OrderStatus.Cancelled;
                paymentIntentToCancel = order.PaymentIntentId;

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

                db.OutboxMessages.Add(new OutboxMessage
                {
                    Type = OutboxEventTypes.OrderExpired,
                    CorrelationId = Activity.Current?.TraceId.ToString(),
                    PayloadJson = JsonSerializer.Serialize(new OrderExpiredOutboxPayload(
                        order.Id,
                        order.BuyerEmail,
                        Guid.NewGuid().ToString("N")))
                });

                try
                {
                    await db.SaveChangesAsync(ct);
                    committed = true;
                    expiredCount++;
                    outboxSignal.Notify();
                    CuratedDiagnostics.OrdersExpired.Add(1);
                }
                catch (DbUpdateConcurrencyException) when (attempt < 2)
                {
                    logger.LogWarning("Concurrency conflict while expiring Order #{OrderId}, retrying ({Attempt}/3).", orderId, attempt + 1);
                }
            }

            if (committed && !string.IsNullOrWhiteSpace(paymentIntentToCancel))
            {
                try
                {
                    await paymentGateway.CancelAsync(paymentIntentToCancel, ct);
                }
                catch (Exception ex)
                {
                    logger.LogWarning(ex, "Best-effort Stripe PaymentIntent {PaymentIntentId} cancellation failed for expired Order #{OrderId}.", paymentIntentToCancel, orderId);
                }
            }
        }

        if (expiredCount > 0)
        {
            await cache.EvictByTagAsync("catalog", ct);
            logger.LogInformation("PendingOrderExpirationJob cancelled {Count} stale pending orders and restored inventory.", expiredCount);
        }

        return expiredCount;
    }
}
