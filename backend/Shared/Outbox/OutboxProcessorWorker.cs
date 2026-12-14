namespace api.Shared.Outbox;

public sealed class OutboxProcessorWorker(
    IServiceScopeFactory scopeFactory,
    OutboxSignal signal,
    IConfiguration configuration,
    ILogger<OutboxProcessorWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var pollingSeconds = configuration.GetValue<int>("Outbox:PollingIntervalSeconds", 15);
        if (pollingSeconds <= 0)
            pollingSeconds = 15;

        var waitInterval = TimeSpan.FromSeconds(pollingSeconds);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var dispatcher = scope.ServiceProvider.GetRequiredService<OutboxDispatcher>();
                var processed = await dispatcher.ProcessBatchAsync(20, stoppingToken);

                // If a full batch was processed, drain immediately without waiting.
                if (processed >= 20)
                    continue;
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled error in OutboxProcessorWorker loop.");
            }

            await signal.WaitAsync(waitInterval, stoppingToken);
        }
    }
}
