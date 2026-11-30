using System.Security.Claims;
using api.Shared;
using FluentValidation;

namespace api.Comments.Commands;

public static class EditComment
{
    public sealed record Request(string Content);
    public sealed record Command(int CommentId, string UserId, string Content) : ICommand<Response>;
    public sealed record Response(int Id, string Content, int ProductId, DateTime CreatedAt);

    public sealed class Validator : AbstractValidator<Request>
    {
        public Validator()
        {
            RuleFor(x => x.Content).NotEmpty().MaximumLength(1000);
        }
    }

    public sealed class Handler(AppDbContext db) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var comment = await db.Comments.FindAsync([command.CommentId], ct);
            if (comment is null)
                return Result<Response>.NotFound("Comment not found.");

            if (comment.UserId != command.UserId)
                return Result<Response>.Forbidden();

            comment.Content = command.Content.Trim();
            await db.SaveChangesAsync(ct);

            return Result<Response>.Success(
                new Response(comment.Id, comment.Content, comment.ProductId, comment.CreatedAt));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPut("/comments/{commentId:int}", async (
                int commentId,
                Request request,
                ClaimsPrincipal user,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Command(commentId, userId, request.Content), ct);
                return result.ToHttpResult();
            })
            .WithTags("Comments")
            .RequireAuthorization()
            .WithValidation<Request>()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound)
            .ProducesValidationProblem();
        }
    }
}
