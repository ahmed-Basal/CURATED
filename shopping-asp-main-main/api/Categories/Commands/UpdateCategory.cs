using api.Shared;
using FluentValidation;
using Microsoft.AspNetCore.OutputCaching;

namespace api.Categories.Commands;

public static class UpdateCategory
{
    public sealed record Request(string Name, string Description);
    public sealed record Command(int Id, string Name, string Description) : ICommand<ApiResponse>;

    public sealed class Validator : AbstractValidator<Request>
    {
        public Validator()
        {
            RuleFor(x => x.Name).NotEmpty().MaximumLength(30);
            RuleFor(x => x.Description).NotNull().MaximumLength(500);
        }
    }

    public sealed class Handler(AppDbContext db, IOutputCacheStore cache)
        : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var category = await db.Categories.FindAsync([command.Id], ct);
            if (category is null)
                return Result<ApiResponse>.NotFound($"Category with id={command.Id} was not found.");

            category.Name = command.Name.Trim();
            category.Description = command.Description.Trim();

            await db.SaveChangesAsync(ct);
            await cache.EvictByTagAsync("catalog", ct);

            return Result<ApiResponse>.Success(new ApiResponse(200, "Category has been updated."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPut("/categories/{id:int}", async (
                int id,
                Request request,
                ICommandHandler<Command, ApiResponse> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(new Command(id, request.Name, request.Description), ct);
                return result.ToHttpResult();
            })
            .WithTags("Categories")
            .RequireAuthorization("AdminOnly")
            .WithValidation<Request>()
            .Produces<ApiResponse>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound)
            .ProducesValidationProblem();
        }
    }
}
