using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using api.Account;
using api.Categories;
using api.Chat;
using api.Emails;
using api.Products;
using api.Shared;
using backend.Tests.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests;

public sealed class CommentsChatEmailsSecurityTests
{
    [Fact]
    public async Task Comments_EnforceMaxDepthOne_AndAllowAdminModerationWhileBlockingOtherCustomers()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, authorClient) = await factory.CreateAuthenticatedUserAsync("author@curated.test", role: Roles.Customer);
        var (_, _, _, otherClient) = await factory.CreateAuthenticatedUserAsync("other@curated.test", role: Roles.Customer);
        var (_, _, _, adminClient) = await factory.CreateAuthenticatedUserAsync("mod@curated.test", role: Roles.Admin);

        int productId;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var cat = new Category { Name = "Accessories", Description = "Leather goods" };
            db.Categories.Add(cat);
            await db.SaveChangesAsync();

            var prod = new Product { Name = "Saddle Bag", Description = "Leather", Brand = "Curated", NewPrice = 420m, StockQuantity = 5, CategoryId = cat.Id };
            db.Products.Add(prod);
            await db.SaveChangesAsync();
            productId = prod.Id;
        }

        // Top-level comment (depth 0)
        var topRes = await authorClient.PostAsJsonAsync("/api/v1/comments", new { content = "Top level review", productId, parentCommentId = (int?)null });
        Assert.Equal(HttpStatusCode.Created, topRes.StatusCode);
        using var topDoc = JsonDocument.Parse(await topRes.Content.ReadAsStringAsync());
        var topId = topDoc.RootElement.GetProperty("id").GetInt32();

        // Reply to top-level comment (depth 1) -> allowed
        var replyRes = await otherClient.PostAsJsonAsync("/api/v1/comments", new { content = "Reply depth 1", productId, parentCommentId = topId });
        Assert.Equal(HttpStatusCode.Created, replyRes.StatusCode);
        using var replyDoc = JsonDocument.Parse(await replyRes.Content.ReadAsStringAsync());
        var replyId = replyDoc.RootElement.GetProperty("id").GetInt32();

        // Reply to reply (depth 2) -> rejected with 400!
        var nestedRes = await authorClient.PostAsJsonAsync("/api/v1/comments", new { content = "Too deep", productId, parentCommentId = replyId });
        Assert.Equal(HttpStatusCode.BadRequest, nestedRes.StatusCode);

        // Other customer cannot delete author's comment (403 Forbidden)
        var forbiddenDel = await otherClient.DeleteAsync($"/api/v1/comments/{topId}");
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenDel.StatusCode);

        // Admin CAN moderate and delete author's comment cleanly (including its depth-1 reply, no 500!)
        var adminDel = await adminClient.DeleteAsync($"/api/v1/comments/{topId}");
        Assert.Equal(HttpStatusCode.OK, adminDel.StatusCode);
    }

    [Fact]
    public async Task GetChatHistory_ReturnsLatestMessagesInChronologicalOrder_AndSupportsBeforeIdCursor()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (customer, _, _, customerClient) = await factory.CreateAuthenticatedUserAsync("chatter@curated.test", role: Roles.Customer);

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var baseTime = DateTime.UtcNow.AddMinutes(-200);
            for (var i = 1; i <= 120; i++)
            {
                db.ChatMessages.Add(new ChatMessage
                {
                    ConversationUserId = customer.Id,
                    SenderId = customer.Id,
                    SenderName = "Chatter",
                    SenderRole = Roles.Customer,
                    Content = $"Message #{i}",
                    SentAt = baseTime.AddSeconds(i),
                    IsRead = false
                });
            }
            await db.SaveChangesAsync();
        }

        // Default fetch returns LATEST 100 messages (#21..#120), NOT oldest (#1..#100)!
        var latestRes = await customerClient.GetAsync("/api/v1/chat/messages");
        Assert.Equal(HttpStatusCode.OK, latestRes.StatusCode);
        using var doc = JsonDocument.Parse(await latestRes.Content.ReadAsStringAsync());
        var arr = doc.RootElement;
        Assert.Equal(100, arr.GetArrayLength());
        Assert.Equal("Message #21", arr[0].GetProperty("content").GetString());
        Assert.Equal("Message #120", arr[99].GetProperty("content").GetString());

        // Cursor pagination via beforeId fetches older messages (#11..#20)
        var firstId = arr[0].GetProperty("id").GetInt32();
        var olderRes = await customerClient.GetAsync($"/api/v1/chat/messages?beforeId={firstId}&limit=10");
        Assert.Equal(HttpStatusCode.OK, olderRes.StatusCode);
        using var olderDoc = JsonDocument.Parse(await olderRes.Content.ReadAsStringAsync());
        Assert.Equal(10, olderDoc.RootElement.GetArrayLength());
        Assert.Equal("Message #11", olderDoc.RootElement[0].GetProperty("content").GetString());
        Assert.Equal("Message #20", olderDoc.RootElement[9].GetProperty("content").GetString());
    }

    [Fact]
    public async Task SendEmail_EnforcesAdminOnly_ClosingOpenRelay()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var anonClient = factory.CreateClient();
        var (_, _, _, customerClient) = await factory.CreateAuthenticatedUserAsync("cust-email@curated.test", role: Roles.Customer);
        var (_, _, _, adminClient) = await factory.CreateAuthenticatedUserAsync("admin-email@curated.test", role: Roles.Admin);

        var payload = new { to = "someone@example.com", subject = "Hello", htmlBody = "<p>Hi</p>" };

        Assert.Equal(HttpStatusCode.Unauthorized, (await anonClient.PostAsJsonAsync("/api/v1/emails/send", payload)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PostAsJsonAsync("/api/v1/emails/send", payload)).StatusCode);
        Assert.Equal(HttpStatusCode.Accepted, (await adminClient.PostAsJsonAsync("/api/v1/emails/send", payload)).StatusCode);
    }

    [Fact]
    public async Task StreamEmailEvents_RequiresAuth_AndScopesCustomerToOwnEmailOnly()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var anonClient = factory.CreateClient();
        var (customer, _, _, customerClient) = await factory.CreateAuthenticatedUserAsync("me@curated.test", role: Roles.Customer);

        // Anonymous rejected with 401
        var anonRes = await anonClient.GetAsync("/api/v1/emails/stream", HttpCompletionOption.ResponseHeadersRead);
        Assert.Equal(HttpStatusCode.Unauthorized, anonRes.StatusCode);

        // Authenticated customer trying to spy on another user's email via ?email= gets scoped to their own JWT email
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        using var streamRes = await customerClient.GetAsync(
            "/api/v1/emails/stream?email=admin@curated.test",
            HttpCompletionOption.ResponseHeadersRead,
            cts.Token);

        Assert.Equal(HttpStatusCode.OK, streamRes.StatusCode);
        await using var stream = await streamRes.Content.ReadAsStreamAsync(cts.Token);
        using var reader = new StreamReader(stream);

        // Read initial "connected" event block (event + data)
        var line1 = await reader.ReadLineAsync(cts.Token);
        var line2 = await reader.ReadLineAsync(cts.Token);
        var combined = $"{line1}\n{line2}";
        Assert.Contains(customer.Email!, combined);
        Assert.DoesNotContain("admin@curated.test", combined);
    }

    [Fact]
    public void EmailService_UsesConfiguredSmtpUsername_AndVerificationTemplateLinksToFrontend()
    {
        var configWithUser = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["EmailSetting:From"] = "noreply@curated.shop",
                ["EmailSetting:Username"] = "apikey-sendgrid"
            })
            .Build();

        Assert.Equal("apikey-sendgrid", EmailService.ResolveSmtpUsername(configWithUser, "noreply@curated.shop"));

        var configWithoutUser = new ConfigurationBuilder().Build();
        Assert.Equal("noreply@curated.shop", EmailService.ResolveSmtpUsername(configWithoutUser, "noreply@curated.shop"));

        var html = EmailTemplates.VerificationEmail("Ahmed", "ahmed@test.com", "123456", "https://curated.example.com");
        Assert.Contains("https://curated.example.com/auth/activate?email=ahmed%40test.com&code=123456", html);
        Assert.DoesNotContain("/api/v1/auth/activate-email", html);
    }

    [Fact]
    public async Task AuthRateLimiter_EnforcesLimit_AndIgnoresSpoofedXForwardedForHeader()
    {
        // Enable rate limiter with tight auth limit (2 requests / 60s) from an untrusted public IP
        await using var factory = new CuratedApiFactory(
            disableRateLimiting: false,
            authPermitLimit: 2,
            simulatedRemoteIp: "198.51.100.10");
        await factory.InitializeAsync();
        var client = factory.CreateClient();

        for (var i = 1; i <= 3; i++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/forgot-password")
            {
                Content = JsonContent.Create(new { email = $"probe{i}@curated.test" })
            };
            // Attacker rotates spoofed X-Forwarded-For on every request
            req.Headers.Add("X-Forwarded-For", $"203.0.113.{i}");

            var res = await client.SendAsync(req);
            if (i <= 2)
                Assert.Equal(HttpStatusCode.OK, res.StatusCode);
            else
                Assert.Equal(HttpStatusCode.TooManyRequests, res.StatusCode);
        }
    }
}
