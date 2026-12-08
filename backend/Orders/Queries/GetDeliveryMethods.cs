using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Orders.Queries;

public static class GetDeliveryMethods
{
    public sealed record Query : IQuery<IReadOnlyList<Response>>;
    public sealed record Response(int Id, string Name, string Description, decimal Price, string DeliveryTime);

    public sealed class Handler(AppDbContext db) : IQueryHandler<Query, IReadOnlyList<Response>>
    {
        public async Task<Result<IReadOnlyList<Response>>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var methods = await db.DeliveryMethods
                .AsNoTracking()
                .OrderBy(d => d.Price)
                .Select(d => new Response(d.Id, d.Name, d.Description, d.Price, d.DeliveryTime))
                .ToListAsync(ct);

            return Result<IReadOnlyList<Response>>.Success(methods);
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/orders/delivery-methods", async (
                IQueryHandler<Query, IReadOnlyList<Response>> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(new Query(), ct);
                return result.ToHttpResult();
            })
            .WithTags("Orders")
            .CacheOutput("catalog")
            .Produces<IReadOnlyList<Response>>();
        }
    }
}
