using api.Shared;
using FluentValidation;
using Microsoft.AspNetCore.OutputCaching;

namespace api.Categories.Commands;

public static class CreateCategory
{
    public sealed record Command(string Name, string Description) : ICommand<Response>;
    public sealed record Response(int Id, string Name, string Description);

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Name).NotEmpty().MaximumLength(30);
            RuleFor(x => x.Description).NotNull().MaximumLength(500);
        }
    }

    public sealed class Handler(AppDbContext db, IOutputCacheStore cache)
        : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var category = new Category
            {
                Name = command.Name.Trim(),
                Description = command.Description.Trim()
            };

            db.Categories.Add(category);
            await db.SaveChangesAsync(ct);
            await cache.EvictByTagAsync("catalog", ct);

            return Result<Response>.Success(
                new Response(category.Id, category.Name, category.Description));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/categories", async (
                Command command,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                return result.ToCreatedResult(r => $"/api/v1/categories/{r.Id}");
            })
            .WithTags("Categories")
            .RequireAuthorization("AdminOnly")
            .WithValidation<Command>()
            .Produces<Response>(StatusCodes.Status201Created)
            .ProducesValidationProblem();
        }
    }
}
