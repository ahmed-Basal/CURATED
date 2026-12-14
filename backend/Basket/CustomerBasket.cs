using System.Text.Json;
using StackExchange.Redis;

namespace api.Basket;

public sealed class CustomerBasket
{
    public string Id { get; set; } = string.Empty;
    public string? PaymentIntentId { get; set; }
    public string? ClientSecret { get; set; }
    public List<BasketItem> Items { get; set; } = [];
}

public sealed class BasketItem
{
    public int ProductId { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public string PictureUrl { get; set; } = string.Empty;
    public string? Color { get; set; }
    public string? Size { get; set; }
    public int Quantity { get; set; }
}

public interface IBasketStore
{
    Task<CustomerBasket?> GetAsync(string basketId, CancellationToken ct = default);
    Task<bool> SaveAsync(CustomerBasket basket, CancellationToken ct = default);
    Task<bool> DeleteAsync(string basketId, CancellationToken ct = default);
}

public sealed class RedisBasketStore(IConnectionMultiplexer redis) : IBasketStore
{
    private static readonly TimeSpan BasketTtl = TimeSpan.FromDays(3);
    private const string KeyPrefix = "basket:";

    private static string BuildKey(string basketId) =>
        basketId.StartsWith(KeyPrefix, StringComparison.Ordinal) ? basketId : $"{KeyPrefix}{basketId}";

    public async Task<CustomerBasket?> GetAsync(string basketId, CancellationToken ct = default)
    {
        var db = redis.GetDatabase();
        var value = await db.StringGetAsync(BuildKey(basketId));
        if (!value.HasValue)
        {
            // Legacy fallback for unprefixed basket keys stored prior to key namespacing.
            value = await db.StringGetAsync(basketId);
        }

        return value.HasValue
            ? JsonSerializer.Deserialize<CustomerBasket>(value.ToString())
            : null;
    }

    public async Task<bool> SaveAsync(CustomerBasket basket, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(basket);
        return await redis.GetDatabase().StringSetAsync(BuildKey(basket.Id), json, BasketTtl);
    }

    public async Task<bool> DeleteAsync(string basketId, CancellationToken ct = default)
    {
        var db = redis.GetDatabase();
        var deletedPrefixed = await db.KeyDeleteAsync(BuildKey(basketId));
        var deletedLegacy = await db.KeyDeleteAsync(basketId);
        return deletedPrefixed || deletedLegacy;
    }
}

public static class BasketRedisStore
{
    public static Task<CustomerBasket?> GetAsync(IConnectionMultiplexer redis, string basketId) =>
        new RedisBasketStore(redis).GetAsync(basketId);

    public static Task<bool> SaveAsync(IConnectionMultiplexer redis, CustomerBasket basket) =>
        new RedisBasketStore(redis).SaveAsync(basket);

    public static Task<bool> DeleteAsync(IConnectionMultiplexer redis, string basketId) =>
        new RedisBasketStore(redis).DeleteAsync(basketId);
}
