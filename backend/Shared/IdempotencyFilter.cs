using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using StackExchange.Redis;

namespace api.Shared;

public sealed record IdempotencyRecord(
    int StatusCode,
    string ContentType,
    string Body,
    string RequestHash,
    bool IsInProgress = false);

public interface IIdempotencyStore
{
    Task<bool> TryAcquireLockAsync(string key, TimeSpan lockTtl, CancellationToken ct = default);
    Task<IdempotencyRecord?> GetAsync(string key, CancellationToken ct = default);
    Task SaveResponseAsync(string key, IdempotencyRecord record, TimeSpan ttl, CancellationToken ct = default);
    Task ReleaseLockAsync(string key, CancellationToken ct = default);
}

public sealed class RedisIdempotencyStore(IConnectionMultiplexer redis) : IIdempotencyStore
{
    private const string InProgressSentinel = "__IN_PROGRESS__";
    private const string KeyPrefix = "idempotency:";

    private static string BuildKey(string key) => $"{KeyPrefix}{key}";

    public async Task<bool> TryAcquireLockAsync(string key, TimeSpan lockTtl, CancellationToken ct = default)
    {
        var db = redis.GetDatabase();
        return await db.StringSetAsync(BuildKey(key), InProgressSentinel, lockTtl, When.NotExists);
    }

    public async Task<IdempotencyRecord?> GetAsync(string key, CancellationToken ct = default)
    {
        var db = redis.GetDatabase();
        var value = await db.StringGetAsync(BuildKey(key));
        if (!value.HasValue)
            return null;

        var raw = value.ToString();
        if (string.Equals(raw, InProgressSentinel, StringComparison.Ordinal))
            return new IdempotencyRecord(0, string.Empty, string.Empty, string.Empty, IsInProgress: true);

        return JsonSerializer.Deserialize<IdempotencyRecord>(raw);
    }

    public async Task SaveResponseAsync(string key, IdempotencyRecord record, TimeSpan ttl, CancellationToken ct = default)
    {
        var db = redis.GetDatabase();
        var json = JsonSerializer.Serialize(record);
        await db.StringSetAsync(BuildKey(key), json, ttl);
    }

    public async Task ReleaseLockAsync(string key, CancellationToken ct = default)
    {
        var db = redis.GetDatabase();
        await db.KeyDeleteAsync(BuildKey(key));
    }
}

public sealed class InMemoryIdempotencyStore : IIdempotencyStore
{
    private sealed record Entry(IdempotencyRecord Record, DateTimeOffset ExpiresAt);
    private readonly ConcurrentDictionary<string, Entry> _entries = new(StringComparer.Ordinal);

    public Task<bool> TryAcquireLockAsync(string key, TimeSpan lockTtl, CancellationToken ct = default)
    {
        var now = DateTimeOffset.UtcNow;
        var lockEntry = new Entry(
            new IdempotencyRecord(0, string.Empty, string.Empty, string.Empty, IsInProgress: true),
            now.Add(lockTtl));

        while (true)
        {
            if (_entries.TryAdd(key, lockEntry))
                return Task.FromResult(true);

            if (_entries.TryGetValue(key, out var existing) && existing.ExpiresAt <= now)
            {
                if (_entries.TryUpdate(key, lockEntry, existing))
                    return Task.FromResult(true);
                continue;
            }

            return Task.FromResult(false);
        }
    }

    public Task<IdempotencyRecord?> GetAsync(string key, CancellationToken ct = default)
    {
        if (!_entries.TryGetValue(key, out var entry))
            return Task.FromResult<IdempotencyRecord?>(null);

        if (entry.ExpiresAt <= DateTimeOffset.UtcNow)
        {
            _entries.TryRemove(key, out _);
            return Task.FromResult<IdempotencyRecord?>(null);
        }

        return Task.FromResult<IdempotencyRecord?>(entry.Record);
    }

    public Task SaveResponseAsync(string key, IdempotencyRecord record, TimeSpan ttl, CancellationToken ct = default)
    {
        _entries[key] = new Entry(record, DateTimeOffset.UtcNow.Add(ttl));
        return Task.CompletedTask;
    }

    public Task ReleaseLockAsync(string key, CancellationToken ct = default)
    {
        _entries.TryRemove(key, out _);
        return Task.CompletedTask;
    }

    public void Clear() => _entries.Clear();
}

public sealed class IdempotencyEndpointFilter : IEndpointFilter
{
    private static readonly JsonSerializerOptions WebJsonOptions = new(JsonSerializerDefaults.Web);
    private static readonly TimeSpan LockTtl = TimeSpan.FromSeconds(60);
    private static readonly TimeSpan ResponseTtl = TimeSpan.FromHours(24);

    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var httpContext = context.HttpContext;
        if (!httpContext.Request.Headers.TryGetValue("Idempotency-Key", out var headerValues))
            return await next(context);

        var idempotencyKey = headerValues.ToString().Trim();
        if (string.IsNullOrEmpty(idempotencyKey))
            return await next(context);

        if (idempotencyKey.Length > 128)
            return Results.BadRequest(new ApiResponse(400, "Idempotency-Key must not exceed 128 characters."));

        var store = httpContext.RequestServices.GetRequiredService<IIdempotencyStore>();
        var userScope = httpContext.User.GetUserId() ?? "anonymous";
        var method = httpContext.Request.Method;
        var path = httpContext.Request.Path.Value ?? "/";

        httpContext.Request.EnableBuffering();
        if (httpContext.Request.Body.CanSeek)
            httpContext.Request.Body.Position = 0;

        string rawBody;
        using (var reader = new StreamReader(httpContext.Request.Body, Encoding.UTF8, detectEncodingFromByteOrderMarks: false, leaveOpen: true))
        {
            rawBody = await reader.ReadToEndAsync(httpContext.RequestAborted);
        }
        httpContext.Request.Body.Position = 0;

        var requestHash = ComputeSha256Hex($"{userScope}|{method}|{path}|{rawBody}");
        var storageKey = $"{userScope}:{method}:{path}:{idempotencyKey}";

        var acquired = await store.TryAcquireLockAsync(storageKey, LockTtl, httpContext.RequestAborted);
        if (!acquired)
        {
            var existing = await store.GetAsync(storageKey, httpContext.RequestAborted);
            if (existing is null || existing.IsInProgress)
            {
                return Results.Conflict(new ApiResponse(409, "A request with this Idempotency-Key is already in progress."));
            }

            if (!string.Equals(existing.RequestHash, requestHash, StringComparison.Ordinal))
            {
                return Results.UnprocessableEntity(new ApiResponse(422, "Idempotency-Key was already used with a different request payload."));
            }

            httpContext.Response.Headers["X-Idempotent-Replayed"] = "true";
            return Results.Content(existing.Body, existing.ContentType, Encoding.UTF8, existing.StatusCode);
        }

        try
        {
            var result = await next(context);
            var statusCode = (result as IStatusCodeHttpResult)?.StatusCode ?? StatusCodes.Status200OK;

            if (statusCode >= 500)
            {
                await store.ReleaseLockAsync(storageKey, httpContext.RequestAborted);
                return result;
            }

            var value = (result as IValueHttpResult)?.Value;
            var serializedBody = value is null ? string.Empty : JsonSerializer.Serialize(value, WebJsonOptions);
            var contentType = value is null ? "text/plain" : "application/json; charset=utf-8";

            await store.SaveResponseAsync(
                storageKey,
                new IdempotencyRecord(statusCode, contentType, serializedBody, requestHash),
                ResponseTtl,
                httpContext.RequestAborted);

            return result;
        }
        catch
        {
            await store.ReleaseLockAsync(storageKey, CancellationToken.None);
            throw;
        }
    }

    private static string ComputeSha256Hex(string input)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexStringLower(hash);
    }
}

public static class IdempotencyExtensions
{
    public static RouteHandlerBuilder WithIdempotency(this RouteHandlerBuilder builder) =>
        builder.AddEndpointFilter<IdempotencyEndpointFilter>();
}
