using System.Security.Claims;
using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Favorites.Commands;

public static class ToggleFavorite
{
    public sealed record Command(string UserId, int ProductId) : ICommand<Response>;
    public sealed record Response(int ProductId, bool IsFavorited);

    public sealed class Handler(AppDbContext db) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var productExists = await db.Products.AnyAsync(p => p.Id == command.ProductId, ct);
            if (!productExists)
                return Result<Response>.NotFound($"Product with id={command.ProductId} was not found.");

            var existing = await db.Favorites
                .FirstOrDefaultAsync(f => f.UserId == command.UserId && f.ProductId == command.ProductId, ct);

            if (existing is not null)
            {
                db.Favorites.Remove(existing);
                await db.SaveChangesAsync(ct);
                return Result<Response>.Success(new Response(command.ProductId, false));
            }

            db.Favorites.Add(new Favorite
            {
                UserId = command.UserId,
                ProductId = command.ProductId,
                CreatedAt = DateTime.UtcNow
            });

            await db.SaveChangesAsync(ct);
            return Result<Response>.Success(new Response(command.ProductId, true));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/favorites/{productId:int}/toggle", async (
                int productId,
                ClaimsPrincipal user,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Command(userId, productId), ct);
                return result.ToHttpResult();
            })
            .WithTags("Favorites")
            .RequireAuthorization()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound);
        }
    }
}
