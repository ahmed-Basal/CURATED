using api.Shared;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;

namespace api.Products.Commands;

public static class DeleteProduct
{
    public sealed record Command(int Id) : ICommand<ApiResponse>;

    public sealed class Handler(AppDbContext db, ImageStorage imageStorage, IOutputCacheStore cache)
        : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var product = await db.Products
                .Include(p => p.Photos)
                .FirstOrDefaultAsync(p => p.Id == command.Id, ct);

            if (product is null)
                return Result<ApiResponse>.NotFound($"Product with id={command.Id} was not found.");

            foreach (var photo in product.Photos)
                imageStorage.DeleteImage(photo.ImageName);

            db.Products.Remove(product);
            await db.SaveChangesAsync(ct);
            await cache.EvictByTagAsync("catalog", ct);

            return Result<ApiResponse>.Success(new ApiResponse(200, "Product has been deleted."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapDelete("/products/{id:int}", async (
                int id,
                ICommandHandler<Command, ApiResponse> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(new Command(id), ct);
                return result.ToHttpResult();
            })
            .WithTags("Products")
            .RequireAuthorization("AdminOnly")
            .Produces<ApiResponse>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound);
        }
    }
}
