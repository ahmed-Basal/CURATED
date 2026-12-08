using System.Security.Claims;
using api.Shared;
using StackExchange.Redis;

namespace api.Basket.Queries;

public static class GetBasket
{
    public sealed record Query(string UserId) : IQuery<Response>;

    public sealed record ItemResponse(
        int ProductId,
        string Name,
        decimal Price,
        string PictureUrl,
        string? Color,
        string? Size,
        int Quantity);

    public sealed record Response(
        string Id,
        string? PaymentIntentId,
        string? ClientSecret,
        IReadOnlyList<ItemResponse> Items);

    public sealed class Handler(IConnectionMultiplexer redis) : IQueryHandler<Query, Response>
    {
        public async Task<Result<Response>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var basket = await BasketRedisStore.GetAsync(redis, query.UserId)
                         ?? new CustomerBasket { Id = query.UserId };

            return Result<Response>.Success(new Response(
                basket.Id,
                basket.PaymentIntentId,
                basket.ClientSecret,
                basket.Items.Select(i => new ItemResponse(
                    i.ProductId,
                    i.Name,
                    i.Price,
                    i.PictureUrl,
                    i.Color,
                    i.Size,
                    i.Quantity)).ToList()));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/basket", async (
                ClaimsPrincipal user,
                IQueryHandler<Query, Response> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Query(userId), ct);
                return result.ToHttpResult();
            })
            .WithTags("Basket")
            .RequireAuthorization()
            .Produces<Response>();
        }
    }
}
