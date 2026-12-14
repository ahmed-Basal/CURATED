using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using api.Account;
using api.Basket;
using api.Checkout.Commands;
using api.Shared;
using Hangfire;
using Hangfire.Common;
using Hangfire.States;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace backend.Tests.Infrastructure;

public sealed class InMemoryBasketStore : IBasketStore
{
    private readonly ConcurrentDictionary<string, string> _store = new(StringComparer.Ordinal);

    public Task<CustomerBasket?> GetAsync(string basketId, CancellationToken ct = default)
    {
        if (!_store.TryGetValue(basketId, out var json))
            return Task.FromResult<CustomerBasket?>(null);

        return Task.FromResult(JsonSerializer.Deserialize<CustomerBasket>(json));
    }

    public Task<bool> SaveAsync(CustomerBasket basket, CancellationToken ct = default)
    {
        _store[basket.Id] = JsonSerializer.Serialize(basket);
        return Task.FromResult(true);
    }

    public Task<bool> DeleteAsync(string basketId, CancellationToken ct = default)
    {
        return Task.FromResult(_store.TryRemove(basketId, out _));
    }

    public void Clear() => _store.Clear();
}

public sealed class FakePaymentIntentGateway : IPaymentIntentGateway
{
    public List<(string Action, long AmountInCents, string Currency)> Calls { get; } = [];
    public List<string> CancelledPaymentIntents { get; } = [];
    private int _counter;

    public Task<(string PaymentIntentId, string ClientSecret)> CreateAsync(
        long amountInCents,
        string currency,
        CancellationToken ct = default)
    {
        var id = $"pi_test_{Interlocked.Increment(ref _counter)}";
        var secret = $"{id}_secret_test";
        Calls.Add(("create", amountInCents, currency));
        return Task.FromResult((id, secret));
    }

    public Task<(string PaymentIntentId, string ClientSecret)> UpdateOrRecreateAsync(
        string existingPaymentIntentId,
        string? existingClientSecret,
        long amountInCents,
        string currency,
        CancellationToken ct = default)
    {
        Calls.Add(("update", amountInCents, currency));
        return Task.FromResult((existingPaymentIntentId, existingClientSecret ?? $"{existingPaymentIntentId}_secret_test"));
    }

    public Task CancelAsync(string paymentIntentId, CancellationToken ct = default)
    {
        CancelledPaymentIntents.Add(paymentIntentId);
        return Task.CompletedTask;
    }
}

public sealed class RecordingBackgroundJobClient : IBackgroundJobClient
{
    public ConcurrentQueue<Job> EnqueuedJobs { get; } = new();
    private int _counter;

    public string Create(Job job, IState state)
    {
        EnqueuedJobs.Enqueue(job);
        return $"job_{Interlocked.Increment(ref _counter)}";
    }

    public bool ChangeState(string jobId, IState state, string expectedState) => true;
}

public sealed class CuratedApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string TestJwtSecret = "CuratedTestSigningSecret_AtLeast64CharactersLong_ForHmacSha512_2026!!";
    public const string TestIssuer = "https://tests.curated.local";
    public const string TestWebhookSecret = "whsec_test_curated_webhook_secret_123456";

    private readonly SqliteConnection _sqliteConnection;
    private readonly bool _disableRateLimiting;
    private readonly int _authPermitLimit;
    private readonly IPAddress? _simulatedRemoteIp;
    public string TempWebRoot { get; }
    public InMemoryBasketStore BasketStore { get; } = new();
    public InMemoryIdempotencyStore IdempotencyStore { get; } = new();
    public FakePaymentIntentGateway PaymentGateway { get; } = new();
    public RecordingBackgroundJobClient JobClient { get; } = new();

    public CuratedApiFactory(bool disableRateLimiting = true, int authPermitLimit = 15, string? simulatedRemoteIp = null)
    {
        _disableRateLimiting = disableRateLimiting;
        _authPermitLimit = authPermitLimit;
        _simulatedRemoteIp = string.IsNullOrWhiteSpace(simulatedRemoteIp) ? null : IPAddress.Parse(simulatedRemoteIp);
        _sqliteConnection = new SqliteConnection("DataSource=:memory:");
        _sqliteConnection.Open();
        TempWebRoot = Path.Combine(Path.GetTempPath(), $"curated-tests-{Guid.NewGuid():N}");
        Directory.CreateDirectory(Path.Combine(TempWebRoot, "images"));
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseWebRoot(TempWebRoot);

        // UseSetting populates host configuration BEFORE top-level Program.cs reads builder.Configuration.
        builder.UseSetting("Token:Secret", TestJwtSecret);
        builder.UseSetting("Token:Issuer", TestIssuer);
        builder.UseSetting("Token:Audience", TestIssuer);
        builder.UseSetting("StripeSettings:SecretKey", "sk_test_fake");
        builder.UseSetting("StripeSettings:WebhookSecret", TestWebhookSecret);
        builder.UseSetting("EmailSetting:BaseUrl", "https://web.curated.local");
        builder.UseSetting("Hangfire:UseInMemory", "true");
        builder.UseSetting("RateLimiting:Disabled", _disableRateLimiting ? "true" : "false");
        builder.UseSetting("RateLimiting:AuthPermitLimit", _authPermitLimit.ToString());
        builder.UseSetting("RateLimiting:GlobalPermitLimit", "1000");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.RemoveAll<AppDbContext>();

            services.AddDbContext<AppDbContext>(options =>
                options.UseSqlite(_sqliteConnection));

            services.RemoveAll<IBasketStore>();
            services.AddSingleton<IBasketStore>(BasketStore);

            services.RemoveAll<IIdempotencyStore>();
            services.AddSingleton<IIdempotencyStore>(IdempotencyStore);

            services.RemoveAll<IPaymentIntentGateway>();
            services.AddSingleton<IPaymentIntentGateway>(PaymentGateway);

            services.RemoveAll<IBackgroundJobClient>();
            services.AddSingleton<IBackgroundJobClient>(JobClient);

            if (_simulatedRemoteIp is not null)
            {
                services.AddSingleton<IStartupFilter>(new RemoteIpStartupFilter(_simulatedRemoteIp));
            }
        });
    }

    private sealed class RemoteIpStartupFilter(IPAddress ip) : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Use((ctx, nxt) =>
            {
                ctx.Connection.RemoteIpAddress = ip;
                return nxt();
            });
            next(app);
        };
    }

    public async Task InitializeAsync()
    {
        // Trigger host build & ensure SQLite schema + seed roles/catalog exist.
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.EnsureCreatedAsync();

        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        foreach (var role in new[] { Roles.Admin, Roles.Customer })
        {
            if (!await roleManager.RoleExistsAsync(role))
                await roleManager.CreateAsync(new IdentityRole(role));
        }
    }

    public async Task<(AppUser User, string AccessToken, string RefreshToken, HttpClient Client)> CreateAuthenticatedUserAsync(
        string email,
        string password = "Password@123",
        string role = Roles.Customer,
        bool emailConfirmed = true)
    {
        using var scope = Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
        var tokenGenerator = scope.ServiceProvider.GetRequiredService<TokenGenerator>();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var user = new AppUser
        {
            Email = email,
            UserName = email.Split('@')[0] + "_" + Guid.NewGuid().ToString("N")[..6],
            DisplayName = email.Split('@')[0],
            EmailConfirmed = emailConfirmed,
            IsEmailConfirmed = emailConfirmed,
            IsFirstLogin = false
        };

        var createResult = await userManager.CreateAsync(user, password);
        if (!createResult.Succeeded)
            throw new InvalidOperationException(string.Join(", ", createResult.Errors.Select(e => e.Description)));

        await userManager.AddToRoleAsync(user, role);

        var roles = await userManager.GetRolesAsync(user);
        var accessToken = tokenGenerator.CreateAccessToken(user, roles);
        var (refreshTokenEntity, rawRefreshToken) = tokenGenerator.CreateRefreshToken(user.Id);
        db.RefreshTokens.Add(refreshTokenEntity);
        await db.SaveChangesAsync();

        var client = CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        return (user, accessToken, rawRefreshToken, client);
    }

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        await _sqliteConnection.DisposeAsync();
        try
        {
            if (Directory.Exists(TempWebRoot))
                Directory.Delete(TempWebRoot, recursive: true);
        }
        catch
        {
            // Ignore temp cleanup race on Windows
        }
    }
}
