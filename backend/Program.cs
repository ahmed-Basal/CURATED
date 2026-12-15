using System.Net;
using System.Text;
using System.Threading.RateLimiting;
using api.Account;
using api.Basket;
using api.Chat;
using api.Checkout.Commands;
using api.Emails;
using api.Orders;
using api.Shared;
using api.Shared.Outbox;
using FluentValidation;
using Hangfire;
using Hangfire.Dashboard;
using Hangfire.PostgreSql;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Npgsql;
using StackExchange.Redis;

var builder = WebApplication.CreateBuilder(args);

var isTesting = builder.Environment.IsEnvironment("Testing");

builder.AddCuratedObservability();
builder.Configuration.AddUserSecrets<Program>();

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddValidatorsFromAssembly(typeof(Program).Assembly);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.CustomSchemaIds(type => (type.FullName ?? type.Name).Replace("+", "."));
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Description = "Enter JWT Bearer token"
    });
    options.AddSecurityRequirement(doc => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", doc)] = []
    });
});

var rawConnection = builder.Configuration.GetConnectionString("DefaultConnection")
                    ?? (isTesting
                        ? "Host=localhost;Port=5432;Database=curated_tests;Username=postgres;Password=postgres"
                        : throw new InvalidOperationException("ConnectionStrings:DefaultConnection is not configured."));
var postgresConnection = PostgresConnectionHelper.Normalize(rawConnection);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(postgresConnection, npgsql =>
        npgsql.EnableRetryOnFailure(
            maxRetryCount: 5,
            maxRetryDelay: TimeSpan.FromSeconds(15),
            errorCodesToAdd: null))
        .ConfigureWarnings(w => w.Ignore(RelationalEventId.PendingModelChangesWarning)));

builder.Services.AddIdentity<AppUser, IdentityRole>()
    .AddEntityFrameworkStores<AppDbContext>()
    .AddDefaultTokenProviders();

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
    options.SaveToken = true;

    var secret = builder.Configuration["Token:Secret"]
                 ?? throw new InvalidOperationException("Token:Secret is not configured.");
    var issuer = builder.Configuration["Token:Issuer"];
    var audience = builder.Configuration["Token:Audience"] ?? issuer;

    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
        ValidateIssuer = true,
        ValidIssuer = issuer,
        ValidateAudience = !string.IsNullOrWhiteSpace(audience),
        ValidAudience = audience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero
    };

    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var token = context.Request.Cookies["authToken"];
            if (string.IsNullOrEmpty(token) && context.HttpContext.Request.Path.StartsWithSegments("/hubs/chat"))
            {
                token = context.Request.Query["access_token"];
            }
            if (!string.IsNullOrEmpty(token))
                context.Token = token;
            return Task.CompletedTask;
        }
    };
});

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("AdminOnly", policy => policy.RequireRole(Roles.Admin));

var disableRateLimiting = isTesting && builder.Configuration.GetValue<bool>("RateLimiting:Disabled", false);
var authRateLimitPermit = builder.Configuration.GetValue<int>("RateLimiting:AuthPermitLimit", 15);
var globalRateLimitPermit = builder.Configuration.GetValue<int>("RateLimiting:GlobalPermitLimit", 80);

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    if (disableRateLimiting)
    {
        options.AddPolicy("auth", _ => RateLimitPartition.GetNoLimiter("testing"));
        return;
    }

    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
    {
        var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(ip, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = globalRateLimitPermit,
            Window = TimeSpan.FromSeconds(30),
            QueueLimit = 0
        });
    });

    options.AddPolicy("auth", context =>
    {
        var ip = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter($"auth:{ip}", _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = authRateLimitPermit,
            Window = TimeSpan.FromSeconds(60),
            QueueLimit = 0
        });
    });
});

var redisConnectionString = builder.Configuration.GetConnectionString("Redis") ?? "localhost:6379";
var enableRedisBackplane = !isTesting && builder.Configuration.GetValue<bool>("Redis:EnableBackplane", true);

builder.Services.AddOutputCache(options =>
{
    options.AddPolicy("catalog", policy =>
        policy.Expire(TimeSpan.FromSeconds(30)).Tag("catalog"));
});

if (enableRedisBackplane)
{
    builder.Services.AddStackExchangeRedisOutputCache(options =>
    {
        options.ConfigurationOptions = ParseRedisConfiguration(redisConnectionString);
        options.InstanceName = "curated:oc:";
    });
}

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 2;

    // Only trust explicitly configured proxies/networks (or opt-in managed cloud ingress).
    // Never unconditionally clear KnownProxies/KnownNetworks for direct public internet requests.
    if (builder.Configuration.GetValue<bool>("ForwardedHeaders:TrustAllProxies", false))
    {
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
    }
    else
    {
        var knownProxies = builder.Configuration.GetSection("ForwardedHeaders:KnownProxies").Get<string[]>() ?? [];
        foreach (var proxy in knownProxies)
        {
            if (IPAddress.TryParse(proxy, out var ip))
                options.KnownProxies.Add(ip);
        }
    }
});

builder.Services.AddCors(options =>
{
    var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
    options.AddPolicy("CorsPolicy", policy =>
    {
        if (builder.Environment.IsDevelopment())
        {
            policy.SetIsOriginAllowed(_ => true)
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        }
        else if (allowedOrigins.Length > 0)
        {
            policy.WithOrigins(allowedOrigins)
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        }
        else
        {
            // Fail closed in non-Development environments if Cors:AllowedOrigins is omitted.
            policy.SetIsOriginAllowed(_ => false);
        }
    });
});

builder.Services.AddSingleton<IConnectionMultiplexer>(_ =>
    ConnectionMultiplexer.Connect(ParseRedisConfiguration(redisConnectionString)));
builder.Services.AddScoped<IBasketStore, RedisBasketStore>();
builder.Services.AddScoped<IIdempotencyStore, RedisIdempotencyStore>();
builder.Services.AddScoped<IPaymentIntentGateway, StripePaymentIntentGateway>();

builder.Services.AddHealthChecks()
    .AddCheck<PostgresHealthCheck>("postgres")
    .AddCheck<RedisHealthCheck>("redis");

var useInMemoryHangfire = isTesting || builder.Configuration.GetValue<bool>("Hangfire:UseInMemory", false);
var canUseDatabase = !isTesting && (!builder.Environment.IsDevelopment() || CanConnectToPostgres(postgresConnection));
builder.Services.AddHangfire(config =>
{
    config.SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
          .UseSimpleAssemblyNameTypeSerializer()
          .UseRecommendedSerializerSettings();

    if (!useInMemoryHangfire && canUseDatabase)
        config.UsePostgreSqlStorage(opts => opts.UseNpgsqlConnection(postgresConnection));
    else
        config.UseInMemoryStorage();
});

if (!isTesting)
{
    builder.Services.AddHangfireServer();
}

builder.Services.AddSingleton<ImageStorage>();
if (string.Equals(builder.Configuration["Storage:Provider"], "S3", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddSingleton<IImageStorage, S3ObjectImageStorage>();
}
else
{
    builder.Services.AddSingleton<IImageStorage>(sp => sp.GetRequiredService<ImageStorage>());
}

builder.Services.AddSingleton(sp =>
    new EmailEventBroadcaster(
        enableRedisBackplane ? sp.GetService<IConnectionMultiplexer>() : null,
        enableRedisBackplane));
builder.Services.AddSingleton<OutboxSignal>();
builder.Services.AddScoped<OutboxDispatcher>();
if (!isTesting)
{
    builder.Services.AddHostedService<OutboxProcessorWorker>();
}

var signalR = builder.Services.AddSignalR();
if (enableRedisBackplane)
{
    signalR.AddStackExchangeRedis(options =>
    {
        options.Configuration = ParseRedisConfiguration(redisConnectionString);
        options.Configuration.ChannelPrefix = RedisChannel.Literal("curated:signalr");
    });
}
builder.Services.AddScoped<TokenGenerator>();
builder.Services.AddScoped<IEmailService, EmailService>();
builder.Services.AddScoped<EmailBackgroundJob>();
builder.Services.AddScoped<ExpiredTokenCleanupJob>();
builder.Services.AddScoped<PendingOrderExpirationJob>();
builder.Services.AddCqrsHandlers(typeof(Program).Assembly);
builder.Services.AddEndpoints(typeof(Program).Assembly);

var app = builder.Build();

if (useInMemoryHangfire || !canUseDatabase)
{
    app.Logger.LogInformation("Hangfire is running with InMemoryStorage.");
}

app.UseForwardedHeaders();
app.UseMiddleware<CorrelationIdMiddleware>();
app.UseExceptionHandler();
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseRateLimiter();

if (app.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("Swagger:Enabled", false))
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "Shopping API V1");
        c.RoutePrefix = "swagger";
    });

    app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();

    app.MapGet("/docs", async context =>
    {
        context.Response.ContentType = "text/html";
        await context.Response.WriteAsync("""
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
    <title>Shopping API - Stoplight Elements</title>
    <link rel="stylesheet" href="https://unpkg.com/@stoplight/elements/styles.min.css">
    <script src="https://unpkg.com/@stoplight/elements/web-components.min.js"></script>
    <style>
      body {
        height: 100vh;
        margin: 0;
        overflow: hidden;
      }
    </style>
  </head>
  <body>
    <elements-api
      apiDescriptionUrl="/swagger/v1/swagger.json"
      router="hash"
      layout="sidebar"
    />
  </body>
</html>
""");
    }).ExcludeFromDescription();
}

app.UseStaticFiles();
if (!isTesting && !string.Equals(Environment.GetEnvironmentVariable("DOTNET_RUNNING_IN_CONTAINER"), "true", StringComparison.OrdinalIgnoreCase))
{
    app.UseHttpsRedirection();
}
app.UseCors("CorsPolicy");

app.UseAuthentication();
app.UseAuthorization();
app.UseOutputCache();

app.UseHangfireDashboard("/hangfire", new DashboardOptions
{
    Authorization = app.Environment.IsDevelopment()
        ? [new AllowAllDashboardAuthorizationFilter()]
        : [new AdminDashboardAuthorizationFilter()]
});

app.MapGet("/ping", () => Results.Ok(new { status = "ok", utc = DateTime.UtcNow }))
    .DisableRateLimiting()
    .ExcludeFromDescription();

app.MapHealthChecks("/health", new HealthCheckOptions
{
    ResponseWriter = async (context, report) =>
    {
        context.Response.ContentType = "application/json";
        await context.Response.WriteAsJsonAsync(new
        {
            status = report.Status.ToString(),
            checks = report.Entries.Select(e => new
            {
                name = e.Key,
                status = e.Value.Status.ToString(),
                description = e.Value.Description
            })
        });
    }
});

app.Use(async (context, next) =>
{
    if (context.Request.Headers.ContainsKey("Idempotency-Key"))
    {
        context.Request.EnableBuffering();
    }

    await next();
});

app.MapEndpoints();
app.MapHub<ChatHub>("/hubs/chat");

if (canUseDatabase)
{
    using (var scope = app.Services.CreateScope())
    {
        try
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Database.SetCommandTimeout(TimeSpan.FromSeconds(120));
            await db.Database.MigrateAsync();
        }
        catch (Exception ex)
        {
            app.Logger.LogCritical(ex, "Automatic EF Core migration failed at startup.");
            if (!app.Environment.IsDevelopment())
                throw;
        }
    }

    await RoleSeeder.SeedAsync(app.Services);
    await CatalogSeeder.SeedAsync(app.Services);
}

if (!isTesting)
{
    using (var scope = app.Services.CreateScope())
    {
        var recurringJobs = scope.ServiceProvider.GetRequiredService<IRecurringJobManager>();
        recurringJobs.AddOrUpdate<ExpiredTokenCleanupJob>(
            "cleanup-expired-refresh-tokens",
            job => job.CleanupAsync(CancellationToken.None),
            Cron.Daily);

        recurringJobs.AddOrUpdate<ExpiredTokenCleanupJob>(
            "cleanup-expired-verification-codes",
            job => job.CleanupExpiredVerificationCodesAsync(CancellationToken.None),
            Cron.Daily);

        if (builder.Configuration.GetValue<bool>("Orders:EnableExpirationJob", true))
        {
            recurringJobs.AddOrUpdate<PendingOrderExpirationJob>(
                "expire-pending-orders",
                job => job.ExpireAsync(CancellationToken.None),
                "*/5 * * * *");
        }
    }
}

app.Run();

static bool CanConnectToPostgres(string connString)
{
    try
    {
        var csb = new NpgsqlConnectionStringBuilder(connString) { Timeout = 3 };
        using var conn = new NpgsqlConnection(csb.ConnectionString);
        conn.Open();
        return true;
    }
    catch
    {
        return false;
    }
}

static ConfigurationOptions ParseRedisConfiguration(string raw)
{
    if (raw.StartsWith("redis://", StringComparison.OrdinalIgnoreCase) ||
        raw.StartsWith("rediss://", StringComparison.OrdinalIgnoreCase))
    {
        var uri = new Uri(raw);
        var options = new ConfigurationOptions
        {
            Ssl = uri.Scheme.Equals("rediss", StringComparison.OrdinalIgnoreCase),
            AbortOnConnectFail = false,
            ConnectTimeout = 5000,
            SyncTimeout = 5000
        };
        options.EndPoints.Add(uri.Host, uri.Port > 0 ? uri.Port : 6379);

        if (!string.IsNullOrEmpty(uri.UserInfo))
        {
            var parts = uri.UserInfo.Split(':', 2);
            if (parts.Length == 2)
            {
                if (!string.IsNullOrEmpty(parts[0]))
                    options.User = Uri.UnescapeDataString(parts[0]);
                options.Password = Uri.UnescapeDataString(parts[1]);
            }
            else if (parts.Length == 1 && !string.IsNullOrEmpty(parts[0]))
            {
                options.Password = Uri.UnescapeDataString(parts[0]);
            }
        }

        return options;
    }

    var parsed = ConfigurationOptions.Parse(raw, true);
    parsed.AbortOnConnectFail = false;
    return parsed;
}

sealed class AllowAllDashboardAuthorizationFilter : IDashboardAuthorizationFilter
{
    public bool Authorize(DashboardContext context) => true;
}

sealed class AdminDashboardAuthorizationFilter : IDashboardAuthorizationFilter
{
    public bool Authorize(DashboardContext context)
    {
        var user = context.GetHttpContext().User;
        return user.Identity?.IsAuthenticated == true && user.IsInRole(Roles.Admin);
    }
}

public partial class Program;
