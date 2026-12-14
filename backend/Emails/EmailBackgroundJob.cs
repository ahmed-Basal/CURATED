using Hangfire;

namespace api.Emails;

public sealed class EmailBackgroundJob(
    IEmailService emailService,
    EmailEventBroadcaster broadcaster,
    ILogger<EmailBackgroundJob> logger)
{
    [AutomaticRetry(Attempts = 3, DelaysInSeconds = [10, 30, 60])]
    public async Task SendAsync(
        string trackingId,
        string to,
        string subject,
        string htmlBody,
        CancellationToken ct = default)
    {
        broadcaster.Publish(new EmailStatusEvent(
            trackingId,
            to,
            subject,
            "sending",
            "Processing email job...",
            DateTime.UtcNow));

        try
        {
            var detail = await emailService.SendAsync(to, subject, htmlBody, ct);

            broadcaster.Publish(new EmailStatusEvent(
                trackingId,
                to,
                subject,
                "sent",
                detail,
                DateTime.UtcNow));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send background email {TrackingId} to {To}", trackingId, to);

            broadcaster.Publish(new EmailStatusEvent(
                trackingId,
                to,
                subject,
                "failed",
                ex.Message,
                DateTime.UtcNow));

            throw;
        }
    }

    public static string Enqueue(
        IBackgroundJobClient jobs,
        EmailEventBroadcaster broadcaster,
        string to,
        string subject,
        string htmlBody)
    {
        var trackingId = Guid.NewGuid().ToString("N");
        return EnqueueWithTrackingId(jobs, broadcaster, trackingId, to, subject, htmlBody);
    }

    public static string EnqueueWithTrackingId(
        IBackgroundJobClient jobs,
        EmailEventBroadcaster broadcaster,
        string trackingId,
        string to,
        string subject,
        string htmlBody)
    {
        jobs.Enqueue<EmailBackgroundJob>(job =>
            job.SendAsync(trackingId, to, subject, htmlBody, CancellationToken.None));

        broadcaster.Publish(new EmailStatusEvent(
            trackingId,
            to,
            subject,
            "queued",
            "Email queued in Hangfire.",
            DateTime.UtcNow));

        return trackingId;
    }
}
