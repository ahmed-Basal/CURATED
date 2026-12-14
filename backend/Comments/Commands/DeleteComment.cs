using System.Security.Claims;
using api.Account;
using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Comments.Commands;

public static class DeleteComment
{
    public sealed record Command(int CommentId, string UserId, bool IsAdmin = false) : ICommand<ApiResponse>;

    public sealed class Handler(AppDbContext db) : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var comment = await db.Comments
                .Include(c => c.Replies)
                .FirstOrDefaultAsync(c => c.Id == command.CommentId, ct);

            if (comment is null)
                return Result<ApiResponse>.NotFound("Comment not found.");

            if (!command.IsAdmin && comment.UserId != command.UserId)
                return Result<ApiResponse>.Forbidden();

            if (comment.Replies.Count > 0)
                db.Comments.RemoveRange(comment.Replies);

            db.Comments.Remove(comment);
            await db.SaveChangesAsync(ct);

            return Result<ApiResponse>.Success(new ApiResponse(200, "Comment deleted successfully."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapDelete("/comments/{commentId:int}", async (
                int commentId,
                ClaimsPrincipal user,
                ICommandHandler<Command, ApiResponse> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var isAdmin = user.IsInRole(Roles.Admin);
                var result = await handler.HandleAsync(new Command(commentId, userId, isAdmin), ct);
                return result.ToHttpResult();
            })
            .WithTags("Comments")
            .RequireAuthorization()
            .Produces<ApiResponse>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiResponse>(StatusCodes.Status403Forbidden);
        }
    }
}
