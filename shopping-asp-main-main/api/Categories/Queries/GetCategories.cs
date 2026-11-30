using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Categories.Queries;

public static class GetCategories
{
    public sealed record Query : IQuery<IReadOnlyList<Response>>;
    public sealed record Response(int Id, string Name, string Description);

    public sealed class Handler(AppDbContext db) : IQueryHandler<Query, IReadOnlyList<Response>>
    {
        public async Task<Result<IReadOnlyList<Response>>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var categories = await db.Categories
                .AsNoTracking()
                .OrderBy(c => c.Name)
                .Select(c => new Response(c.Id, c.Name, c.Description))
                .ToListAsync(ct);

            return Result<IReadOnlyList<Response>>.Success(categories);
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/categories", async (
                IQueryHandler<Query, IReadOnlyList<Response>> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(new Query(), ct);
                return result.ToHttpResult();
            })
            .WithTags("Categories")
            .CacheOutput("catalog")
            .Produces<IReadOnlyList<Response>>();
        }
    }
}
