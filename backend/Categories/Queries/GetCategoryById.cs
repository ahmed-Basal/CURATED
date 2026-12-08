using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Categories.Queries;

public static class GetCategoryById
{
    public sealed record Query(int Id) : IQuery<Response>;
    public sealed record Response(int Id, string Name, string Description);

    public sealed class Handler(AppDbContext db) : IQueryHandler<Query, Response>
    {
        public async Task<Result<Response>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var category = await db.Categories
                .AsNoTracking()
                .Where(c => c.Id == query.Id)
                .Select(c => new Response(c.Id, c.Name, c.Description))
                .FirstOrDefaultAsync(ct);

            return category is null
                ? Result<Response>.NotFound($"Category with id={query.Id} was not found.")
                : Result<Response>.Success(category);
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/categories/{id:int}", async (
                int id,
                IQueryHandler<Query, Response> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(new Query(id), ct);
                return result.ToHttpResult();
            })
            .WithTags("Categories")
            .CacheOutput("catalog")
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound);
        }
    }
}
