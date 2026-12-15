using System.Net.Http.Headers;
using api.Account;
using api.Checkout.Commands;
using api.Shared;
using Hangfire;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Testcontainers.PostgreSql;
using Testcontainers.Redis;

namespace backend.Tests.Infrastructure;

[CollectionDefinition("SqlServerRedis")]
public sealed class SqlServerRedisCollection : ICollectionFixture<SqlServerRedisApiFactory>;

public sealed class SqlServerRedisApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgresContainer = new PostgreSqlBuilder("postgres:17-alpine")
        .WithDatabase("curated_tests")
        .WithUsername("postgres")
        .WithPassword("postgres")
        .Build();

    private readonly RedisContainer _redisContainer = new RedisBuilder("redis:7-alpine")
        .Build();

    public string TempWebRoot { get; }
    public FakePaymentIntentGateway PaymentGateway { get; } = new();
    public RecordingBackgroundJobClient JobClient { get; } = new();

    public SqlServerRedisApiFactory()
    {
        TempWebRoot = Path.Combine(Path.GetTempPath(), $"curated-tc-{Guid.NewGuid():N}");
        Directory.CreateDirectory(Path.Combine(TempWebRoot, "images"));
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseWebRoot(TempWebRoot);

        builder.UseSetting("ConnectionStrings:DefaultConnection", _postgresContainer.GetConnectionString());
        builder.UseSetting("ConnectionStrings:Redis", _redisContainer.GetConnectionString());
        builder.UseSetting("Token:Secret", CuratedApiFactory.TestJwtSecret);
        builder.UseSetting("Token:Issuer", CuratedApiFactory.TestIssuer);
        builder.UseSetting("Token:Audience", CuratedApiFactory.TestIssuer);
        builder.UseSetting("StripeSettings:SecretKey", "sk_test_fake");
        builder.UseSetting("StripeSettings:WebhookSecret", CuratedApiFactory.TestWebhookSecret);
        builder.UseSetting("EmailSetting:BaseUrl", "https://web.curated.local");
        builder.UseSetting("Hangfire:UseInMemory", "true");
        builder.UseSetting("RateLimiting:Disabled", "true");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.RemoveAll<AppDbContext>();

            services.AddDbContext<AppDbContext>(options =>
                options.UseNpgsql(_postgresContainer.GetConnectionString(), npgsql =>
                    npgsql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(10), errorCodesToAdd: null)));

            services.RemoveAll<IPaymentIntentGateway>();
            services.AddSingleton<IPaymentIntentGateway>(PaymentGateway);

            services.RemoveAll<IBackgroundJobClient>();
            services.AddSingleton<IBackgroundJobClient>(JobClient);
        });
    }

    public async Task InitializeAsync()
    {
        await Task.WhenAll(_postgresContainer.StartAsync(), _redisContainer.StartAsync());

        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.SetCommandTimeout(TimeSpan.FromSeconds(120));
        await db.Database.MigrateAsync();

        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        foreach (var role in new[] { Roles.Admin, Roles.Customer })
        {
            if (!await roleManager.RoleExistsAsync(role))
                await roleManager.CreateAsync(new IdentityRole(role));
        }
    }

    public async Task<(AppUser User, string AccessToken, HttpClient Client)> CreateAuthenticatedUserAsync(
        string email,
        string password = "Password@123",
        string role = Roles.Customer)
    {
        using var scope = Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
        var tokenGenerator = scope.ServiceProvider.GetRequiredService<TokenGenerator>();

        var user = new AppUser
        {
            Email = email,
            UserName = email.Split('@')[0] + "_" + Guid.NewGuid().ToString("N")[..6],
            DisplayName = email.Split('@')[0],
            EmailConfirmed = true,
            IsEmailConfirmed = true,
            IsFirstLogin = false
        };

        var createResult = await userManager.CreateAsync(user, password);
        if (!createResult.Succeeded)
            throw new InvalidOperationException(string.Join(", ", createResult.Errors.Select(e => e.Description)));

        await userManager.AddToRoleAsync(user, role);

        var roles = await userManager.GetRolesAsync(user);
        var accessToken = tokenGenerator.CreateAccessToken(user, roles);

        var client = CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false
        });
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        return (user, accessToken, client);
    }

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        await Task.WhenAll(_postgresContainer.DisposeAsync().AsTask(), _redisContainer.DisposeAsync().AsTask());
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
