using System.Diagnostics;
using System.Diagnostics.Metrics;
using OpenTelemetry.Logs;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

namespace api.Shared;

public static class CuratedDiagnostics
{
    public const string ServiceName = "Curated.Api";

    public static readonly ActivitySource ActivitySource = new(ServiceName);
    public static readonly Meter Meter = new(ServiceName);

    public static readonly Counter<long> OrdersCreated =
        Meter.CreateCounter<long>("curated.orders.created", description: "Total orders created.");

    public static readonly Counter<long> OrderConcurrencyConflicts =
        Meter.CreateCounter<long>("curated.orders.concurrency_conflicts", description: "Optimistic concurrency conflicts on checkout.");

    public static readonly Counter<long> OrdersExpired =
        Meter.CreateCounter<long>("curated.orders.expired", description: "Pending orders auto-cancelled after expiration.");

    public static readonly Counter<long> WebhooksProcessed =
        Meter.CreateCounter<long>("curated.webhooks.processed", description: "Stripe webhooks processed.");

    public static readonly Counter<long> WebhooksDuplicates =
        Meter.CreateCounter<long>("curated.webhooks.duplicates", description: "Duplicate Stripe webhooks ignored.");

    public static readonly Counter<long> WebhooksLatePaymentAlerts =
        Meter.CreateCounter<long>("curated.webhooks.late_payment_alerts", description: "Late payment_intent.succeeded received for cancelled orders.");

    public static readonly Counter<long> OutboxDispatched =
        Meter.CreateCounter<long>("curated.outbox.dispatched", description: "Outbox messages successfully dispatched.");

    public static readonly Counter<long> OutboxDeadLettered =
        Meter.CreateCounter<long>("curated.outbox.dead_lettered", description: "Outbox messages moved to dead-letter after max retries.");

    public static readonly Histogram<double> OutboxDispatchDurationMs =
        Meter.CreateHistogram<double>("curated.outbox.dispatch_duration_ms", unit: "ms", description: "Outbox message dispatch latency.");
}

public sealed class CorrelationIdMiddleware(RequestDelegate next, ILogger<CorrelationIdMiddleware> logger)
{
    public const string HeaderName = "X-Correlation-Id";

    public async Task InvokeAsync(HttpContext context)
    {
        var correlationId = context.Request.Headers[HeaderName].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(correlationId) || correlationId.Length > 64)
            correlationId = Activity.Current?.TraceId.ToString() ?? Guid.NewGuid().ToString("N");

        context.Items[HeaderName] = correlationId;
        context.Response.OnStarting(() =>
        {
            context.Response.Headers[HeaderName] = correlationId;
            return Task.CompletedTask;
        });

        Activity.Current?.SetTag("correlation.id", correlationId);

        using (logger.BeginScope(new Dictionary<string, object> { ["CorrelationId"] = correlationId }))
        {
            await next(context);
        }
    }
}

public static class ObservabilityExtensions
{
    public static WebApplicationBuilder AddCuratedObservability(this WebApplicationBuilder builder)
    {
        var otlpEndpoint = builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"];
        var hasOtlp = !string.IsNullOrWhiteSpace(otlpEndpoint);

        builder.Services.AddOpenTelemetry()
            .ConfigureResource(resource => resource.AddService(
                serviceName: CuratedDiagnostics.ServiceName,
                serviceVersion: typeof(ObservabilityExtensions).Assembly.GetName().Version?.ToString() ?? "1.0.0"))
            .WithTracing(tracing =>
            {
                tracing
                    .AddSource(CuratedDiagnostics.ServiceName)
                    .AddAspNetCoreInstrumentation(options =>
                    {
                        options.RecordException = true;
                        options.Filter = ctx =>
                            !ctx.Request.Path.StartsWithSegments("/health") &&
                            !ctx.Request.Path.StartsWithSegments("/ping");
                    })
                    .AddHttpClientInstrumentation()
                    .AddEntityFrameworkCoreInstrumentation();

                if (!builder.Environment.IsEnvironment("Testing"))
                {
                    tracing.AddRedisInstrumentation();
                }

                if (hasOtlp)
                {
                    tracing.AddOtlpExporter();
                }
            })
            .WithMetrics(metrics =>
            {
                metrics
                    .AddMeter(CuratedDiagnostics.ServiceName)
                    .AddAspNetCoreInstrumentation()
                    .AddHttpClientInstrumentation();

                if (hasOtlp)
                {
                    metrics.AddOtlpExporter();
                }
            });

        if (hasOtlp)
        {
            builder.Logging.AddOpenTelemetry(logging =>
            {
                logging.IncludeFormattedMessage = true;
                logging.IncludeScopes = true;
                logging.AddOtlpExporter();
            });
        }

        return builder;
    }
}
