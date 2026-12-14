using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using api.Categories;
using api.Checkout;
using api.Orders;
using api.Products;
using api.Shared;
using backend.Tests.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests;

[Collection("SqlServerRedis")]
[Trait("Category", "Containers")]
public sealed class ConcurrencyAndReliabilityIntegrationTests(SqlServerRedisApiFactory factory)
{
    private async Task<(int ProductId, int DeliveryMethodId)> SeedProductAndDeliveryAsync(int stock = 2, decimal price = 150m)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var category = new Category
        {
            Name = "TC-" + Guid.NewGuid().ToString("N")[..6],
            Description = "Testcontainers Category"
        };
        db.Categories.Add(category);
        await db.SaveChangesAsync();

        var product = new Product
        {
            Name = "Limited Cashmere Coat " + Guid.NewGuid().ToString("N")[..6],
            Description = "Strict concurrency test product",
            Brand = "Curated",
            Material = "Cashmere",
            NewPrice = price,
            OldPrice = price + 40m,
            StockQuantity = stock,
            Colors = ["#1A1C1E"],
            Sizes = ["M"],
            CategoryId = category.Id
        };
        db.Products.Add(product);

        var delivery = new DeliveryMethod
        {
            Name = "Express " + Guid.NewGuid().ToString("N")[..4],
            Description = "Next day",
            DeliveryTime = "1-2 days",
            Price = 20m
        };
        db.DeliveryMethods.Add(delivery);
        await db.SaveChangesAsync();

        return (product.Id, delivery.Id);
    }

    private static string ComputeStripeSignature(string payload, string secret)
    {
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var signedPayload = $"{timestamp}.{payload}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(signedPayload))).ToLowerInvariant();
        return $"t={timestamp},v1={hash}";
    }

    [Fact]
    public async Task CreateOrder_ConcurrentRequestsForLastTwoUnits_NeverOversellsStock()
    {
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(stock: 2);

        const int buyersCount = 10;
        var clients = new List<HttpClient>(buyersCount);
        for (var i = 0; i < buyersCount; i++)
        {
            var (_, _, client) = await factory.CreateAuthenticatedUserAsync($"race-{i}-{Guid.NewGuid():N}@curated.test");
            var putRes = await client.PutAsJsonAsync("/api/v1/basket/items", new
            {
                productId,
                color = "#1A1C1E",
                size = "M",
                quantity = 1
            });
            Assert.Equal(HttpStatusCode.OK, putRes.StatusCode);
            clients.Add(client);
        }

        var startBarrier = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var orderTasks = clients.Select(async (client, idx) =>
        {
            await startBarrier.Task;
            return await client.PostAsJsonAsync("/api/v1/orders", new
            {
                deliveryMethodId = deliveryId,
                shippingAddress = new
                {
                    firstName = $"Buyer{idx}",
                    lastName = "Race",
                    street = "100 Concurrency Ave",
                    city = "Cairo",
                    state = "Cairo",
                    zipCode = "11511"
                }
            });
        }).ToArray();

        startBarrier.SetResult();
        var responses = await Task.WhenAll(orderTasks);

        var createdCount = responses.Count(r => r.StatusCode == HttpStatusCode.Created);
        var rejectedCount = responses.Count(r => r.StatusCode is HttpStatusCode.Conflict or HttpStatusCode.BadRequest);

        Assert.Equal(2, createdCount);
        Assert.Equal(buyersCount - 2, rejectedCount);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var product = await db.Products.AsNoTracking().SingleAsync(p => p.Id == productId);
        Assert.Equal(0, product.StockQuantity);

        var ordersForProduct = await db.OrderItems.AsNoTracking().CountAsync(oi => oi.ProductId == productId);
        Assert.Equal(2, ordersForProduct);
    }

    [Fact]
    public async Task CreateOrder_SameIdempotencyKeyFiredConcurrently_CreatesSingleOrderAndReplaysResponse()
    {
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(stock: 5);
        var (_, _, client) = await factory.CreateAuthenticatedUserAsync($"idem-tc-{Guid.NewGuid():N}@curated.test");

        await client.PutAsJsonAsync("/api/v1/basket/items", new
        {
            productId,
            color = "#1A1C1E",
            size = "M",
            quantity = 1
        });

        var key = Guid.NewGuid().ToString("N");
        var payload = new
        {
            deliveryMethodId = deliveryId,
            shippingAddress = new
            {
                firstName = "Same",
                lastName = "Key",
                street = "12 Zamalek",
                city = "Cairo",
                state = "Cairo",
                zipCode = "11211"
            }
        };

        var barrier = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks = Enumerable.Range(0, 5).Select(async _ =>
        {
            await barrier.Task;
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/orders")
            {
                Content = JsonContent.Create(payload)
            };
            req.Headers.Add("Idempotency-Key", key);
            return await client.SendAsync(req);
        }).ToArray();

        barrier.SetResult();
        var responses = await Task.WhenAll(tasks);

        Assert.Equal(1, responses.Count(r => r.StatusCode == HttpStatusCode.Created));

        using var replayReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/orders")
        {
            Content = JsonContent.Create(payload)
        };
        replayReq.Headers.Add("Idempotency-Key", key);
        var replayRes = await client.SendAsync(replayReq);
        Assert.Equal(HttpStatusCode.Created, replayRes.StatusCode);
        Assert.True(replayRes.Headers.TryGetValues("X-Idempotent-Replayed", out var values) && values.Contains("true"));

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var product = await db.Products.AsNoTracking().SingleAsync(p => p.Id == productId);
        Assert.Equal(4, product.StockQuantity);
    }

    [Fact]
    public async Task StripeWebhook_ArrivingBeforeOrderCreated_Returns503ThenSucceedsOnRetry()
    {
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(stock: 5);
        var (_, _, client) = await factory.CreateAuthenticatedUserAsync($"wh-tc-{Guid.NewGuid():N}@curated.test");

        await client.PutAsJsonAsync("/api/v1/basket/items", new { productId, color = "#1A1C1E", size = "M", quantity = 1 });
        var intentRes = await client.PostAsJsonAsync("/api/v1/checkout/payment-intent", new { deliveryMethodId = deliveryId });
        using var intentDoc = JsonDocument.Parse(await intentRes.Content.ReadAsStringAsync());
        var paymentIntentId = intentDoc.RootElement.GetProperty("paymentIntentId").GetString()!;

        var eventId = $"evt_tc_race_{Guid.NewGuid():N}";
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var payload = $$"""
        {
          "id": "{{eventId}}",
          "object": "event",
          "api_version": "{{Stripe.StripeConfiguration.ApiVersion}}",
          "created": {{now}},
          "livemode": false,
          "pending_webhooks": 1,
          "request": { "id": "req_tc_1", "idempotency_key": null },
          "type": "payment_intent.succeeded",
          "data": {
            "object": {
              "id": "{{paymentIntentId}}",
              "object": "payment_intent",
              "amount": 17000,
              "currency": "usd",
              "created": {{now}},
              "livemode": false,
              "status": "succeeded"
            }
          }
        }
        """;

        var anonClient = factory.CreateClient();
        var sig = ComputeStripeSignature(payload, CuratedApiFactory.TestWebhookSecret);

        using var earlyReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        earlyReq.Headers.Add("Stripe-Signature", sig);
        var earlyRes = await anonClient.SendAsync(earlyReq);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, earlyRes.StatusCode);

        var orderRes = await client.PostAsJsonAsync("/api/v1/orders", new
        {
            deliveryMethodId = deliveryId,
            shippingAddress = new { firstName = "Karim", lastName = "Nabil", street = "8 Nile St", city = "Cairo", state = "Cairo", zipCode = "11511" }
        });
        Assert.Equal(HttpStatusCode.Created, orderRes.StatusCode);

        using var retryReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        retryReq.Headers.Add("Stripe-Signature", sig);
        var retryRes = await anonClient.SendAsync(retryReq);
        Assert.Equal(HttpStatusCode.OK, retryRes.StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var order = await db.Orders.AsNoTracking().SingleAsync(o => o.PaymentIntentId == paymentIntentId);
        Assert.Equal(OrderStatus.PaymentReceived, order.Status);
    }

    [Fact]
    public async Task PendingOrderExpirationJob_CancelsStaleOrdersAndRestoresStock()
    {
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(stock: 5);
        var (_, _, client) = await factory.CreateAuthenticatedUserAsync($"exp-tc-{Guid.NewGuid():N}@curated.test");

        await client.PutAsJsonAsync("/api/v1/basket/items", new { productId, color = "#1A1C1E", size = "M", quantity = 2 });
        var intentRes = await client.PostAsJsonAsync("/api/v1/checkout/payment-intent", new { deliveryMethodId = deliveryId });
        using var intentDoc = JsonDocument.Parse(await intentRes.Content.ReadAsStringAsync());
        var paymentIntentId = intentDoc.RootElement.GetProperty("paymentIntentId").GetString()!;

        var orderRes = await client.PostAsJsonAsync("/api/v1/orders", new
        {
            deliveryMethodId = deliveryId,
            shippingAddress = new { firstName = "Salma", lastName = "Zaki", street = "3 Garden City", city = "Cairo", state = "Cairo", zipCode = "11519" }
        });
        Assert.Equal(HttpStatusCode.Created, orderRes.StatusCode);
        using var orderDoc = JsonDocument.Parse(await orderRes.Content.ReadAsStringAsync());
        var orderId = orderDoc.RootElement.GetProperty("id").GetInt32();

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var order = await db.Orders.SingleAsync(o => o.Id == orderId);
            order.OrderDate = DateTime.UtcNow.AddMinutes(-45);
            await db.SaveChangesAsync();
        }

        using (var scope = factory.Services.CreateScope())
        {
            var job = scope.ServiceProvider.GetRequiredService<PendingOrderExpirationJob>();
            var expired = await job.ExpireAsync();
            Assert.True(expired >= 1);
        }

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var order = await db.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId);
            var product = await db.Products.AsNoTracking().SingleAsync(p => p.Id == productId);
            Assert.Equal(OrderStatus.Cancelled, order.Status);
            Assert.Equal(5, product.StockQuantity);
        }
        Assert.Contains(paymentIntentId, factory.PaymentGateway.CancelledPaymentIntents);
    }
}
