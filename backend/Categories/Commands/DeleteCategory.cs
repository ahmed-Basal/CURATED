using api.Shared;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;

namespace api.Categories.Commands;

public static class DeleteCategory
{
    public sealed record Command(int Id) : ICommand<ApiResponse>;

    public sealed class Handler(AppDbContext db, IOutputCacheStore cache)
        : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var category = await db.Categories.FindAsync([command.Id], ct);
            if (category is null)
                return Result<ApiResponse>.NotFound($"Category with id={command.Id} was not found.");

            var productCount = await db.Products.CountAsync(p => p.CategoryId == command.Id, ct);
            if (productCount > 0)
            {
                return Result<ApiResponse>.Conflict(
                    $"Cannot delete category '{category.Name}' because it still contains {productCount} product(s). Reassign or remove those products first.");
            }

            db.Categories.Remove(category);
            await db.SaveChangesAsync(ct);
            await cache.EvictByTagAsync("catalog", ct);

            return Result<ApiResponse>.Success(new ApiResponse(200, "Category has been deleted."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapDelete("/categories/{id:int}", async (
                int id,
                ICommandHandler<Command, ApiResponse> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(new Command(id), ct);
                return result.ToHttpResult();
            })
            .WithTags("Categories")
            .RequireAuthorization("AdminOnly")
            .Produces<ApiResponse>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse>(StatusCodes.Status409Conflict);
        }
    }
}
