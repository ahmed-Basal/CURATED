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

public static class BasketRedisStore
{
    private static readonly TimeSpan BasketTtl = TimeSpan.FromDays(3);

    public static async Task<CustomerBasket?> GetAsync(IConnectionMultiplexer redis, string basketId)
    {
        var value = await redis.GetDatabase().StringGetAsync(basketId);
        return value.HasValue
            ? JsonSerializer.Deserialize<CustomerBasket>(value.ToString())
            : null;
    }

    public static async Task<bool> SaveAsync(IConnectionMultiplexer redis, CustomerBasket basket)
    {
        var json = JsonSerializer.Serialize(basket);
        return await redis.GetDatabase().StringSetAsync(basket.Id, json, BasketTtl);
    }

    public static Task<bool> DeleteAsync(IConnectionMultiplexer redis, string basketId) =>
        redis.GetDatabase().KeyDeleteAsync(basketId);
}
