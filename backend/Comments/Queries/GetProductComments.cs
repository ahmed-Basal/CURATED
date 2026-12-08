using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Comments.Queries;

public static class GetProductComments
{
    public sealed record Query(int ProductId) : IQuery<IReadOnlyList<Response>>;

    public sealed record ReplyItem(
        int Id,
        string Content,
        string UserId,
        string UserDisplayName,
        DateTime CreatedAt);

    public sealed record Response(
        int Id,
        string Content,
        int ProductId,
        string UserId,
        string UserDisplayName,
        DateTime CreatedAt,
        IReadOnlyList<ReplyItem> Replies);

    public sealed class Handler(AppDbContext db) : IQueryHandler<Query, IReadOnlyList<Response>>
    {
        public async Task<Result<IReadOnlyList<Response>>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var comments = await db.Comments
                .AsNoTracking()
                .Where(c => c.ProductId == query.ProductId && c.ParentCommentId == null)
                .OrderByDescending(c => c.CreatedAt)
                .Select(c => new Response(
                    c.Id,
                    c.Content,
                    c.ProductId,
                    c.UserId,
                    c.User.DisplayName,
                    c.CreatedAt,
                    c.Replies
                        .OrderBy(r => r.CreatedAt)
                        .Select(r => new ReplyItem(
                            r.Id,
                            r.Content,
                            r.UserId,
                            r.User.DisplayName,
                            r.CreatedAt))
                        .ToList()))
                .ToListAsync(ct);

            return Result<IReadOnlyList<Response>>.Success(comments);
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/products/{productId:int}/comments", async (
                int productId,
                IQueryHandler<Query, IReadOnlyList<Response>> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(new Query(productId), ct);
                return result.ToHttpResult();
            })
            .WithTags("Comments")
            .Produces<IReadOnlyList<Response>>();
        }
    }
}
