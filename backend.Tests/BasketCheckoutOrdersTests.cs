using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using api.Account;
using api.Basket;
using api.Categories;
using api.Checkout;
using api.Orders;
using api.Products;
using api.Shared;
using api.Shared.Outbox;
using backend.Tests.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests;

public sealed class BasketCheckoutOrdersTests
{
    private static async Task<(int ProductId, int DeliveryMethodId)> SeedProductAndDeliveryAsync(
        CuratedApiFactory factory,
        int stock = 5,
        decimal price = 200m,
        string? couponCode = "VIP20",
        decimal couponPercent = 20m)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var cat = new Category { Name = "Tailoring-" + Guid.NewGuid().ToString("N")[..4], Description = "Suits" };
        db.Categories.Add(cat);
        await db.SaveChangesAsync();

        var product = new Product
        {
            Name = "Wool Blazer " + Guid.NewGuid().ToString("N")[..4],
            Description = "Structured blazer",
            Brand = "Curated",
            NewPrice = price,
            OldPrice = price + 50m,
            StockQuantity = stock,
            Colors = ["#1A1C1E", "#FFFFFF"],
            Sizes = ["M", "L"],
            CouponCode = couponCode,
            CouponDiscountPercent = couponPercent,
            CategoryId = cat.Id
        };
        db.Products.Add(product);

        var delivery = new DeliveryMethod
        {
            Name = "Insured Courier",
            Description = "Tracked delivery",
            DeliveryTime = "2-3 days",
            Price = 15m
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
    public async Task UpsertBasketItem_IncrementTrueAddsToQuantity_AndEnforcesAggregateVariantStock()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, client) = await factory.CreateAuthenticatedUserAsync("bag@curated.test");
        var (productId, _) = await SeedProductAndDeliveryAsync(factory, stock: 3);

        // Quick-Add #1 with increment=true -> qty 1
        var r1 = await client.PutAsJsonAsync("/api/v1/basket/items", new
        {
            productId,
            color = "#1A1C1E",
            size = "M",
            quantity = 1,
            increment = true
        });
        Assert.Equal(HttpStatusCode.OK, r1.StatusCode);

        // Quick-Add #2 with increment=true -> qty 2 (NOT overwritten to 1!)
        var r2 = await client.PutAsJsonAsync("/api/v1/basket/items", new
        {
            productId,
            color = "#1A1C1E",
            size = "M",
            quantity = 1,
            increment = true
        });
        Assert.Equal(HttpStatusCode.OK, r2.StatusCode);
        using (var doc = JsonDocument.Parse(await r2.Content.ReadAsStringAsync()))
        {
            Assert.Equal(2, doc.RootElement.GetProperty("items")[0].GetProperty("quantity").GetInt32());
        }

        // Adding another variant of same product (size L, qty 2) exceeds aggregate stock (2 + 2 > 3) -> 400
        var overStock = await client.PutAsJsonAsync("/api/v1/basket/items", new
        {
            productId,
            color = "#1A1C1E",
            size = "L",
            quantity = 2
        });
        Assert.Equal(HttpStatusCode.BadRequest, overStock.StatusCode);

        // Invalid color rejected -> 400
        var badColor = await client.PutAsJsonAsync("/api/v1/basket/items", new
        {
            productId,
            color = "#NEONPINK",
            size = "M",
            quantity = 1
        });
        Assert.Equal(HttpStatusCode.BadRequest, badColor.StatusCode);

        // Absolute quantity 0 removes item cleanly
        var removeRes = await client.PutAsJsonAsync("/api/v1/basket/items", new
        {
            productId,
            color = "#1A1C1E",
            size = "M",
            quantity = 0
        });
        Assert.Equal(HttpStatusCode.OK, removeRes.StatusCode);
        using var emptyDoc = JsonDocument.Parse(await removeRes.Content.ReadAsStringAsync());
        Assert.Equal(0, emptyDoc.RootElement.GetProperty("items").GetArrayLength());
    }

    [Fact]
    public async Task CreatePaymentIntent_AndCreateOrder_PreventBasketIdIdor_AndMatchCouponTotalExactly()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (victim, _, _, victimClient) = await factory.CreateAuthenticatedUserAsync("victim-cart@curated.test");
        var (_, _, _, attackerClient) = await factory.CreateAuthenticatedUserAsync("attacker@curated.test");
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(factory, stock: 5, price: 200m, couponCode: "VIP20", couponPercent: 20m);

        // Victim puts 2 items ($400 raw, 20% off = $320 subtotal + $15 shipping = $335 = 33500 cents)
        await victimClient.PutAsJsonAsync("/api/v1/basket/items", new { productId, color = "#1A1C1E", size = "M", quantity = 2 });

        // Attacker passes Victim's userId as BasketId -> MUST NOT read victim's basket (400 empty basket)
        var idorIntent = await attackerClient.PostAsJsonAsync("/api/v1/checkout/payment-intent", new
        {
            basketId = victim.Id,
            deliveryMethodId = deliveryId,
            couponCode = "VIP20"
        });
        Assert.Equal(HttpStatusCode.BadRequest, idorIntent.StatusCode);

        var idorOrder = await attackerClient.PostAsJsonAsync("/api/v1/orders", new
        {
            basketId = victim.Id,
            deliveryMethodId = deliveryId,
            couponCode = "VIP20",
            shippingAddress = new { firstName = "Att", lastName = "Acker", street = "1 Evil St", city = "NY", state = "NY", zipCode = "10001" }
        });
        Assert.Equal(HttpStatusCode.BadRequest, idorOrder.StatusCode);

        // Victim creates PaymentIntent WITH couponCode -> 33500 cents ($335.00), discount $80.00
        var intentRes = await victimClient.PostAsJsonAsync("/api/v1/checkout/payment-intent", new
        {
            deliveryMethodId = deliveryId,
            couponCode = "VIP20"
        });
        Assert.Equal(HttpStatusCode.OK, intentRes.StatusCode);
        using var intentDoc = JsonDocument.Parse(await intentRes.Content.ReadAsStringAsync());
        Assert.Equal(33500, intentDoc.RootElement.GetProperty("amountInCents").GetInt64());
        Assert.Equal(80m, intentDoc.RootElement.GetProperty("discountTotal").GetDecimal());

        // Victim places order -> exact same $335.00 total, stock decremented 5 -> 3, basket cleared
        var orderRes = await victimClient.PostAsJsonAsync("/api/v1/orders", new
        {
            deliveryMethodId = deliveryId,
            couponCode = "VIP20",
            shippingAddress = new { firstName = "Jane", lastName = "Doe", street = "10 Mercer St", city = "NY", state = "NY", zipCode = "10012" }
        });
        Assert.Equal(HttpStatusCode.Created, orderRes.StatusCode);
        using var orderDoc = JsonDocument.Parse(await orderRes.Content.ReadAsStringAsync());
        Assert.Equal(320m, orderDoc.RootElement.GetProperty("subtotal").GetDecimal());
        Assert.Equal(15m, orderDoc.RootElement.GetProperty("shippingPrice").GetDecimal());
        Assert.Equal(335m, orderDoc.RootElement.GetProperty("total").GetDecimal());

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var prod = await db.Products.FindAsync(productId);
        Assert.Equal(3, prod!.StockQuantity);
    }

    [Fact]
    public async Task StripeWebhook_PaymentFailedRestoresStock_AndReplayIsIdempotent_AndBadSignatureRejected()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, client) = await factory.CreateAuthenticatedUserAsync("webhook-buyer@curated.test");
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(factory, stock: 5, price: 100m, couponCode: null, couponPercent: 0m);

        // Put 2 items, create intent, place order (stock 5 -> 3)
        await client.PutAsJsonAsync("/api/v1/basket/items", new { productId, color = "#1A1C1E", size = "M", quantity = 2 });
        var intentRes = await client.PostAsJsonAsync("/api/v1/checkout/payment-intent", new { deliveryMethodId = deliveryId });
        using var intentDoc = JsonDocument.Parse(await intentRes.Content.ReadAsStringAsync());
        var paymentIntentId = intentDoc.RootElement.GetProperty("paymentIntentId").GetString()!;

        var orderRes = await client.PostAsJsonAsync("/api/v1/orders", new
        {
            deliveryMethodId = deliveryId,
            shippingAddress = new { firstName = "Alex", lastName = "Smith", street = "123 Fifth Ave", city = "NY", state = "NY", zipCode = "10010" }
        });
        Assert.Equal(HttpStatusCode.Created, orderRes.StatusCode);
        using var orderDoc = JsonDocument.Parse(await orderRes.Content.ReadAsStringAsync());
        var orderId = orderDoc.RootElement.GetProperty("id").GetInt32();

        var jobsBeforeWebhook = factory.JobClient.EnqueuedJobs.Count;

        var payload = $$"""
        {
          "id": "evt_test_failed_1",
          "object": "event",
          "api_version": "{{Stripe.StripeConfiguration.ApiVersion}}",
          "created": {{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}},
          "livemode": false,
          "pending_webhooks": 1,
          "request": {
            "id": "req_test_1",
            "idempotency_key": null
          },
          "type": "payment_intent.payment_failed",
          "data": {
            "object": {
              "id": "{{paymentIntentId}}",
              "object": "payment_intent",
              "amount": 21500,
              "currency": "usd",
              "created": {{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}},
              "livemode": false,
              "status": "requires_payment_method"
            }
          }
        }
        """;

        // 1. Invalid signature rejected with 400
        var anonClient = factory.CreateClient();
        using var badReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        badReq.Headers.Add("Stripe-Signature", "t=12345,v1=deadbeef");
        var badRes = await anonClient.SendAsync(badReq);
        Assert.Equal(HttpStatusCode.BadRequest, badRes.StatusCode);

        // 2. Valid signed payment_failed restores stock 3 -> 5 and marks order PaymentFailed
        var validSig = ComputeStripeSignature(payload, CuratedApiFactory.TestWebhookSecret);
        using var okReq1 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        okReq1.Headers.Add("Stripe-Signature", validSig);
        var okRes1 = await anonClient.SendAsync(okReq1);
        Assert.Equal(HttpStatusCode.OK, okRes1.StatusCode);

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var prod = await db.Products.AsNoTracking().SingleAsync(p => p.Id == productId);
            var order = await db.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId);
            Assert.Equal(5, prod.StockQuantity);
            Assert.Equal(OrderStatus.PaymentFailed, order.Status);

            var dispatcher = scope.ServiceProvider.GetRequiredService<OutboxDispatcher>();
            await dispatcher.ProcessBatchAsync();
        }
        // 1 OrderCreated outbox email + 1 OrderPaymentStatus outbox email
        Assert.Equal(jobsBeforeWebhook + 2, factory.JobClient.EnqueuedJobs.Count);

        // 3. Replaying the exact same webhook MUST NOT double-restock (stays 5, not 7!) or re-enqueue email
        using var okReq2 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        okReq2.Headers.Add("Stripe-Signature", validSig);
        var okRes2 = await anonClient.SendAsync(okReq2);
        Assert.Equal(HttpStatusCode.OK, okRes2.StatusCode);

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var prod = await db.Products.AsNoTracking().SingleAsync(p => p.Id == productId);
            Assert.Equal(5, prod.StockQuantity);

            var dispatcher = scope.ServiceProvider.GetRequiredService<OutboxDispatcher>();
            await dispatcher.ProcessBatchAsync();
        }
        Assert.Equal(jobsBeforeWebhook + 2, factory.JobClient.EnqueuedJobs.Count);
    }

    [Fact]
    public async Task StripeWebhook_PaymentSucceeded_TransitionsToPaymentReceived_AndIgnoresReplay()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, client) = await factory.CreateAuthenticatedUserAsync("paid-buyer@curated.test");
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(factory, stock: 5, price: 150m, couponCode: null, couponPercent: 0m);

        await client.PutAsJsonAsync("/api/v1/basket/items", new { productId, color = "#1A1C1E", size = "M", quantity = 1 });
        var intentRes = await client.PostAsJsonAsync("/api/v1/checkout/payment-intent", new { deliveryMethodId = deliveryId });
        using var intentDoc = JsonDocument.Parse(await intentRes.Content.ReadAsStringAsync());
        var paymentIntentId = intentDoc.RootElement.GetProperty("paymentIntentId").GetString()!;

        var orderRes = await client.PostAsJsonAsync("/api/v1/orders", new
        {
            deliveryMethodId = deliveryId,
            shippingAddress = new { firstName = "Mona", lastName = "Ali", street = "42 Nile St", city = "Cairo", state = "Cairo", zipCode = "11511" }
        });
        Assert.Equal(HttpStatusCode.Created, orderRes.StatusCode);
        using var orderDoc = JsonDocument.Parse(await orderRes.Content.ReadAsStringAsync());
        var orderId = orderDoc.RootElement.GetProperty("id").GetInt32();

        var jobsBefore = factory.JobClient.EnqueuedJobs.Count;
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var payload = $$"""
        {
          "id": "evt_test_succeeded_1",
          "object": "event",
          "api_version": "{{Stripe.StripeConfiguration.ApiVersion}}",
          "created": {{now}},
          "livemode": false,
          "pending_webhooks": 1,
          "request": { "id": "req_test_ok", "idempotency_key": null },
          "type": "payment_intent.succeeded",
          "data": {
            "object": {
              "id": "{{paymentIntentId}}",
              "object": "payment_intent",
              "amount": 16500,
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

        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout/webhook")
            {
                Content = new StringContent(payload, Encoding.UTF8, "application/json")
            };
            req.Headers.Add("Stripe-Signature", sig);
            var res = await anonClient.SendAsync(req);
            Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        }

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var order = await db.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId);
        var prod = await db.Products.AsNoTracking().SingleAsync(p => p.Id == productId);
        Assert.Equal(OrderStatus.PaymentReceived, order.Status);
        Assert.Equal(4, prod.StockQuantity);

        var dispatcher = scope.ServiceProvider.GetRequiredService<OutboxDispatcher>();
        await dispatcher.ProcessBatchAsync();
        Assert.Equal(jobsBefore + 2, factory.JobClient.EnqueuedJobs.Count);
    }

    [Fact]
    public void OrderPricingCalculator_ComputesExactCentsAndIgnoresNonMatchingCoupons()
    {
        var products = new Dictionary<int, Product>
        {
            [1] = new() { Id = 1, Name = "Coat", NewPrice = 250m, CouponCode = "SAVE10", CouponDiscountPercent = 10m },
            [2] = new() { Id = 2, Name = "Cap", NewPrice = 50m, CouponCode = null, CouponDiscountPercent = 0m }
        };
        var items = new List<BasketItem>
        {
            new() { ProductId = 1, Quantity = 2 },
            new() { ProductId = 2, Quantity = 1 }
        };

        // Matching coupon: 10% off $500 = $50 discount -> $500 final subtotal + $15 shipping = $515 (51500 cents)
        var withCoupon = OrderPricingCalculator.Calculate(items, products, 15m, "save10");
        Assert.Equal(550m, withCoupon.RawSubtotal);
        Assert.Equal(50m, withCoupon.DiscountTotal);
        Assert.Equal(500m, withCoupon.FinalSubtotal);
        Assert.Equal(515m, withCoupon.Total);
        Assert.Equal(51500, withCoupon.AmountInCents);

        // Non-matching coupon: $0 discount -> $565 total (56500 cents)
        var wrongCoupon = OrderPricingCalculator.Calculate(items, products, 15m, "WRONG");
        Assert.Equal(0m, wrongCoupon.DiscountTotal);
        Assert.Equal(56500, wrongCoupon.AmountInCents);
    }

    [Fact]
    public async Task CreateOrder_WithIdempotencyKey_ReplaysIdenticalResponse_AndRejectsPayloadMismatch()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, client) = await factory.CreateAuthenticatedUserAsync("idem@curated.test");
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(factory, stock: 5, price: 120m, couponCode: null, couponPercent: 0m);

        await client.PutAsJsonAsync("/api/v1/basket/items", new { productId, color = "#1A1C1E", size = "M", quantity = 1 });

        var key = Guid.NewGuid().ToString("N");
        var payload = new
        {
            deliveryMethodId = deliveryId,
            shippingAddress = new { firstName = "Nadia", lastName = "Omar", street = "5 Zamalek St", city = "Cairo", state = "Cairo", zipCode = "11211" }
        };

        using var req1 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/orders")
        {
            Content = JsonContent.Create(payload)
        };
        req1.Headers.Add("Idempotency-Key", key);
        var res1 = await client.SendAsync(req1);
        Assert.Equal(HttpStatusCode.Created, res1.StatusCode);
        Assert.False(res1.Headers.Contains("X-Idempotent-Replayed"));
        var body1 = await res1.Content.ReadAsStringAsync();

        // Replay with exact same key & payload -> 201 Created + X-Idempotent-Replayed: true, stock still 4
        using var req2 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/orders")
        {
            Content = JsonContent.Create(payload)
        };
        req2.Headers.Add("Idempotency-Key", key);
        var res2 = await client.SendAsync(req2);
        Assert.Equal(HttpStatusCode.Created, res2.StatusCode);
        Assert.True(res2.Headers.TryGetValues("X-Idempotent-Replayed", out var replayVals) && replayVals.Contains("true"));
        var body2 = await res2.Content.ReadAsStringAsync();
        Assert.Equal(body1, body2);

        // Reuse same key with different payload -> 422 Unprocessable Entity
        var differentPayload = new
        {
            deliveryMethodId = deliveryId,
            shippingAddress = new { firstName = "Different", lastName = "User", street = "99 Other St", city = "Giza", state = "Giza", zipCode = "12511" }
        };
        using var req3 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/orders")
        {
            Content = JsonContent.Create(differentPayload)
        };
        req3.Headers.Add("Idempotency-Key", key);
        var res3 = await client.SendAsync(req3);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, res3.StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var prod = await db.Products.AsNoTracking().SingleAsync(p => p.Id == productId);
        Assert.Equal(4, prod.StockQuantity);
        Assert.Equal(1, await db.Orders.CountAsync());
    }

    [Fact]
    public async Task StripeWebhook_BeforeOrderCreated_Returns503ThenSucceedsOnRetry()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, client) = await factory.CreateAuthenticatedUserAsync("race-webhook@curated.test");
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(factory, stock: 5, price: 100m, couponCode: null, couponPercent: 0m);

        await client.PutAsJsonAsync("/api/v1/basket/items", new { productId, color = "#1A1C1E", size = "M", quantity = 1 });
        var intentRes = await client.PostAsJsonAsync("/api/v1/checkout/payment-intent", new { deliveryMethodId = deliveryId });
        using var intentDoc = JsonDocument.Parse(await intentRes.Content.ReadAsStringAsync());
        var paymentIntentId = intentDoc.RootElement.GetProperty("paymentIntentId").GetString()!;

        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var payload = $$"""
        {
          "id": "evt_race_order_1",
          "object": "event",
          "api_version": "{{Stripe.StripeConfiguration.ApiVersion}}",
          "created": {{now}},
          "livemode": false,
          "pending_webhooks": 1,
          "request": { "id": "req_race_1", "idempotency_key": null },
          "type": "payment_intent.succeeded",
          "data": {
            "object": {
              "id": "{{paymentIntentId}}",
              "object": "payment_intent",
              "amount": 11500,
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

        // 1. Webhook arrives BEFORE CreateOrder commits -> 503 Service Unavailable with Retry-After
        using var earlyReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/checkout/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        earlyReq.Headers.Add("Stripe-Signature", sig);
        var earlyRes = await anonClient.SendAsync(earlyReq);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, earlyRes.StatusCode);

        // 2. Now CreateOrder commits
        var orderRes = await client.PostAsJsonAsync("/api/v1/orders", new
        {
            deliveryMethodId = deliveryId,
            shippingAddress = new { firstName = "Tariq", lastName = "Hassan", street = "1 Nile Corniche", city = "Cairo", state = "Cairo", zipCode = "11511" }
        });
        Assert.Equal(HttpStatusCode.Created, orderRes.StatusCode);

        // 3. Stripe retries the exact same webhook -> 200 OK & Order transitions to PaymentReceived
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
        Assert.True(await db.ProcessedWebhookEvents.AnyAsync(e => e.EventId == "evt_race_order_1"));
    }

    [Fact]
    public async Task PendingOrderExpirationJob_CancelsStaleOrder_RestoresStock_AndCancelsPaymentIntent()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, client) = await factory.CreateAuthenticatedUserAsync("stale@curated.test");
        var (productId, deliveryId) = await SeedProductAndDeliveryAsync(factory, stock: 5, price: 80m, couponCode: null, couponPercent: 0m);

        await client.PutAsJsonAsync("/api/v1/basket/items", new { productId, color = "#1A1C1E", size = "M", quantity = 2 });
        var intentRes = await client.PostAsJsonAsync("/api/v1/checkout/payment-intent", new { deliveryMethodId = deliveryId });
        using var intentDoc = JsonDocument.Parse(await intentRes.Content.ReadAsStringAsync());
        var paymentIntentId = intentDoc.RootElement.GetProperty("paymentIntentId").GetString()!;

        var orderRes = await client.PostAsJsonAsync("/api/v1/orders", new
        {
            deliveryMethodId = deliveryId,
            shippingAddress = new { firstName = "Layla", lastName = "Adel", street = "7 Maadi", city = "Cairo", state = "Cairo", zipCode = "11431" }
        });
        Assert.Equal(HttpStatusCode.Created, orderRes.StatusCode);
        using var orderDoc = JsonDocument.Parse(await orderRes.Content.ReadAsStringAsync());
        var orderId = orderDoc.RootElement.GetProperty("id").GetInt32();

        // Backdate OrderDate past the 30-minute expiration window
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
            Assert.Equal(1, expired);
        }

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var order = await db.Orders.AsNoTracking().SingleAsync(o => o.Id == orderId);
            var prod = await db.Products.AsNoTracking().SingleAsync(p => p.Id == productId);
            Assert.Equal(OrderStatus.Cancelled, order.Status);
            Assert.Equal(5, prod.StockQuantity);
        }
        Assert.Contains(paymentIntentId, factory.PaymentGateway.CancelledPaymentIntents);
    }
}
