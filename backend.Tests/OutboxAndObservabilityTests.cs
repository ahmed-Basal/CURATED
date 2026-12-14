using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using api.Account;
using api.Shared;
using api.Shared.Outbox;
using backend.Tests.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests;

public sealed class OutboxAndObservabilityTests
{
    [Fact]
    public async Task CorrelationIdMiddleware_EchoesIncomingHeader_AndGeneratesWhenMissing()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var client = factory.CreateClient();

        // 1. Generated when omitted
        var resGenerated = await client.GetAsync("/api/v1/categories");
        Assert.True(resGenerated.Headers.TryGetValues(CorrelationIdMiddleware.HeaderName, out var generatedValues));
        Assert.False(string.IsNullOrWhiteSpace(generatedValues.FirstOrDefault()));

        // 2. Echoed when provided
        const string expectedId = "req-corr-123456";
        using var req = new HttpRequestMessage(HttpMethod.Get, "/api/v1/categories");
        req.Headers.Add(CorrelationIdMiddleware.HeaderName, expectedId);
        var resEchoed = await client.SendAsync(req);
        Assert.True(resEchoed.Headers.TryGetValues(CorrelationIdMiddleware.HeaderName, out var echoedValues));
        Assert.Equal(expectedId, echoedValues.FirstOrDefault());
    }

    [Fact]
    public async Task OutboxDispatcher_MovesPermanentFailuresToDeadLetter_AndAdminCanRetry()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, adminClient) = await factory.CreateAuthenticatedUserAsync("admin-outbox@curated.test", role: Roles.Admin);
        var (_, _, _, customerClient) = await factory.CreateAuthenticatedUserAsync("cust-outbox@curated.test", role: Roles.Customer);

        var deadLetterId = Guid.NewGuid();
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.OutboxMessages.Add(new OutboxMessage
            {
                Id = deadLetterId,
                Type = "UnknownEventType",
                PayloadJson = "{}",
                OccurredAtUtc = DateTime.UtcNow
            });
            await db.SaveChangesAsync();

            var dispatcher = scope.ServiceProvider.GetRequiredService<OutboxDispatcher>();
            for (var attempt = 0; attempt < 5; attempt++)
            {
                var row = await db.OutboxMessages.SingleAsync(m => m.Id == deadLetterId);
                row.NextRetryAtUtc = DateTime.UtcNow.AddSeconds(-1);
                await db.SaveChangesAsync();
                await dispatcher.ProcessBatchAsync();
            }

            var finalRow = await db.OutboxMessages.AsNoTracking().SingleAsync(m => m.Id == deadLetterId);
            Assert.Equal(5, finalRow.Attempts);
            Assert.NotNull(finalRow.DeadLetteredAtUtc);
            Assert.Contains("Unknown outbox message type", finalRow.LastError);
        }

        // Non-admin rejected with 403 Forbidden
        var forbiddenRes = await customerClient.GetAsync("/api/v1/admin/outbox/dead-letters");
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenRes.StatusCode);

        // Admin can inspect dead-letters
        var listRes = await adminClient.GetAsync("/api/v1/admin/outbox/dead-letters");
        Assert.Equal(HttpStatusCode.OK, listRes.StatusCode);
        using var doc = JsonDocument.Parse(await listRes.Content.ReadAsStringAsync());
        Assert.Contains(doc.RootElement.EnumerateArray(), e => e.GetProperty("id").GetGuid() == deadLetterId);

        // Admin can re-queue dead-lettered message
        var retryRes = await adminClient.PostAsync($"/api/v1/admin/outbox/{deadLetterId}/retry", null);
        Assert.Equal(HttpStatusCode.OK, retryRes.StatusCode);

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var requeued = await db.OutboxMessages.AsNoTracking().SingleAsync(m => m.Id == deadLetterId);
            Assert.Null(requeued.DeadLetteredAtUtc);
            Assert.Equal(0, requeued.Attempts);
        }
    }
}
