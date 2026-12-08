using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Account;

public sealed class ExpiredTokenCleanupJob(
    AppDbContext db,
    ILogger<ExpiredTokenCleanupJob> logger)
{
    public async Task CleanupAsync(CancellationToken ct = default)
    {
        var cutoff = DateTime.UtcNow.AddDays(-30);

        var deleted = await db.RefreshTokens
            .Where(t => t.ExpiresOn < cutoff || (t.RevokedOn != null && t.RevokedOn < cutoff))
            .ExecuteDeleteAsync(ct);

        logger.LogInformation("ExpiredTokenCleanupJob removed {Count} stale refresh tokens.", deleted);
    }

    /// <summary>
    /// Clears expired 6-digit verification codes after their 20-minute validity window.
    /// </summary>
    public async Task CleanupExpiredVerificationCodesAsync(CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;

        var cleared = await db.Users
            .Where(u => u.CodeExpiry != null && u.CodeExpiry < now)
            .ExecuteUpdateAsync(s => s
                .SetProperty(u => u.VerificationCode, (string?)null)
                .SetProperty(u => u.CodeExpiry, (DateTime?)null), ct);

        if (cleared > 0)
        {
            logger.LogInformation("ExpiredTokenCleanupJob cleared {Count} expired 6-digit verification codes.", cleared);
        }
    }
}
