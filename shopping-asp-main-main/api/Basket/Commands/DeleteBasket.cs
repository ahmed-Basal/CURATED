using System.Security.Claims;
using api.Shared;
using StackExchange.Redis;

namespace api.Basket.Commands;

public static class DeleteBasket
{
    public sealed record Command(string UserId) : ICommand<bool>;

    public sealed class Handler(IConnectionMultiplexer redis) : ICommandHandler<Command, bool>
    {
        public async Task<Result<bool>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var deleted = await BasketRedisStore.DeleteAsync(redis, command.UserId);
            return deleted
                ? Result<bool>.Success(true)
                : Result<bool>.NotFound("Basket not found.");
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapDelete("/basket", async (
                ClaimsPrincipal user,
                ICommandHandler<Command, bool> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Command(userId), ct);
                return result.ToNoContentResult();
            })
            .WithTags("Basket")
            .RequireAuthorization()
            .Produces(StatusCodes.Status204NoContent)
            .Produces<ApiResponse>(StatusCodes.Status404NotFound);
        }
    }
}
