using System.Security.Claims;
using api.Shared;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace api.Comments.Commands;

public static class AddComment
{
    public sealed record Request(string Content, int ProductId, int? ParentCommentId);
    public sealed record Command(string UserId, string Content, int ProductId, int? ParentCommentId) : ICommand<Response>;

    public sealed record Response(
        int Id,
        string Content,
        int ProductId,
        string UserId,
        int? ParentCommentId,
        DateTime CreatedAt);

    public sealed class Validator : AbstractValidator<Request>
    {
        public Validator()
        {
            RuleFor(x => x.Content).NotEmpty().MaximumLength(1000);
            RuleFor(x => x.ProductId).GreaterThan(0);
        }
    }

    public sealed class Handler(AppDbContext db) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var productExists = await db.Products.AnyAsync(p => p.Id == command.ProductId, ct);
            if (!productExists)
                return Result<Response>.BadRequest("Product not found.");

            if (command.ParentCommentId.HasValue)
            {
                var parent = await db.Comments
                    .AsNoTracking()
                    .FirstOrDefaultAsync(c => c.Id == command.ParentCommentId.Value && c.ProductId == command.ProductId, ct);

                if (parent is null)
                    return Result<Response>.BadRequest("Parent comment not found for this product.");

                if (parent.ParentCommentId.HasValue)
                    return Result<Response>.BadRequest("Replies cannot be nested more than one level deep.");
            }

            var comment = new Comment
            {
                Content = command.Content.Trim(),
                ProductId = command.ProductId,
                UserId = command.UserId,
                ParentCommentId = command.ParentCommentId,
                CreatedAt = DateTime.UtcNow
            };

            db.Comments.Add(comment);
            await db.SaveChangesAsync(ct);

            return Result<Response>.Success(new Response(
                comment.Id,
                comment.Content,
                comment.ProductId,
                comment.UserId,
                comment.ParentCommentId,
                comment.CreatedAt));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/comments", async (
                Request request,
                ClaimsPrincipal user,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(
                    new Command(userId, request.Content, request.ProductId, request.ParentCommentId), ct);

                return result.ToCreatedResult(r => $"/api/v1/products/{r.ProductId}/comments");
            })
            .WithTags("Comments")
            .RequireAuthorization()
            .WithValidation<Request>()
            .Produces<Response>(StatusCodes.Status201Created)
            .ProducesValidationProblem();
        }
    }
}
