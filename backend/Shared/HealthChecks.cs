using Microsoft.Extensions.Diagnostics.HealthChecks;
using Npgsql;
using StackExchange.Redis;

namespace api.Shared;

public static class PostgresConnectionHelper
{
    /// <summary>
    /// Accepts either a standard Npgsql key-value connection string ("Host=...;Port=5432;...")
    /// or a PostgreSQL URI ("postgresql://user:pass@host:5432/db?sslmode=require") from Supabase/Neon.
    /// </summary>
    public static string Normalize(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return raw;

        var trimmed = raw.Trim();
        if (!trimmed.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) &&
            !trimmed.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        {
            return trimmed;
        }

        var uri = new Uri(trimmed);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = uri.AbsolutePath.TrimStart('/'),
            SslMode = SslMode.Require
        };

        if (!string.IsNullOrEmpty(uri.UserInfo))
        {
            var parts = uri.UserInfo.Split(':', 2);
            builder.Username = Uri.UnescapeDataString(parts[0]);
            if (parts.Length == 2)
                builder.Password = Uri.UnescapeDataString(parts[1]);
        }

        if (!string.IsNullOrEmpty(uri.Query))
        {
            var query = uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries);
            foreach (var kv in query)
            {
                var pair = kv.Split('=', 2);
                var key = Uri.UnescapeDataString(pair[0]).ToLowerInvariant();
                var val = pair.Length == 2 ? Uri.UnescapeDataString(pair[1]) : string.Empty;

                if (key == "sslmode" && Enum.TryParse<SslMode>(val, ignoreCase: true, out var sslMode))
                    builder.SslMode = sslMode;
                else if (key == "pooling" && bool.TryParse(val, out var pooling))
                    builder.Pooling = pooling;
            }
        }

        // Supabase transaction pooler (port 6543) requires disabling prepared statements
        if (builder.Port == 6543 && builder.MaxAutoPrepare == 0)
        {
            builder.NoResetOnClose = true;
        }

        return builder.ConnectionString;
    }
}

public sealed class PostgresHealthCheck(IConfiguration configuration) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        var raw = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(raw))
            return HealthCheckResult.Unhealthy("PostgreSQL connection string is missing.");

        try
        {
            var builder = new NpgsqlConnectionStringBuilder(PostgresConnectionHelper.Normalize(raw))
            {
                Timeout = 5
            };
            await using var conn = new NpgsqlConnection(builder.ConnectionString);
            await conn.OpenAsync(cancellationToken);
            await using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT 1";
            await cmd.ExecuteScalarAsync(cancellationToken);
            return HealthCheckResult.Healthy("PostgreSQL is reachable.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("PostgreSQL check failed.", ex);
        }
    }
}

public sealed class RedisHealthCheck(IConnectionMultiplexer redis) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            if (!redis.IsConnected)
                return HealthCheckResult.Unhealthy("Redis is not connected.");

            var latency = await redis.GetDatabase().PingAsync();
            return HealthCheckResult.Healthy($"Redis ping: {latency.TotalMilliseconds:F1}ms");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Redis check failed.", ex);
        }
    }
}
