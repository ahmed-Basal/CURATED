using System.Security.Claims;
using api.Shared;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace api.Account.Commands;

public static class UpdateAddress
{
    public sealed record Request(
        string FirstName,
        string LastName,
        string Street,
        string City,
        string State,
        string ZipCode);

    public sealed record Command(
        string UserId,
        string FirstName,
        string LastName,
        string Street,
        string City,
        string State,
        string ZipCode) : ICommand<ApiResponse>;

    public sealed class Validator : AbstractValidator<Request>
    {
        public Validator()
        {
            RuleFor(x => x.FirstName).NotEmpty().MaximumLength(100);
            RuleFor(x => x.LastName).NotEmpty().MaximumLength(100);
            RuleFor(x => x.Street).NotEmpty().MaximumLength(200);
            RuleFor(x => x.City).NotEmpty().MaximumLength(100);
            RuleFor(x => x.State).NotEmpty().MaximumLength(100);
            RuleFor(x => x.ZipCode).NotEmpty().MaximumLength(30);
        }
    }

    public sealed class Handler(AppDbContext db) : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var address = await db.Addresses.FirstOrDefaultAsync(a => a.AppUserId == command.UserId, ct);
            if (address is null)
            {
                address = new Address
                {
                    AppUserId = command.UserId,
                    FirstName = command.FirstName.Trim(),
                    LastName = command.LastName.Trim(),
                    Street = command.Street.Trim(),
                    City = command.City.Trim(),
                    State = command.State.Trim(),
                    ZipCode = command.ZipCode.Trim()
                };
                db.Addresses.Add(address);
            }
            else
            {
                address.FirstName = command.FirstName.Trim();
                address.LastName = command.LastName.Trim();
                address.Street = command.Street.Trim();
                address.City = command.City.Trim();
                address.State = command.State.Trim();
                address.ZipCode = command.ZipCode.Trim();
            }

            await db.SaveChangesAsync(ct);
            return Result<ApiResponse>.Success(new ApiResponse(200, "Address updated successfully."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPut("/account/address", async (
                Request request,
                ClaimsPrincipal userPrincipal,
                ICommandHandler<Command, ApiResponse> handler,
                CancellationToken ct) =>
            {
                var userId = userPrincipal.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Command(
                    userId,
                    request.FirstName,
                    request.LastName,
                    request.Street,
                    request.City,
                    request.State,
                    request.ZipCode), ct);

                return result.ToHttpResult();
            })
            .WithTags("Account")
            .RequireAuthorization()
            .WithValidation<Request>()
            .Produces<ApiResponse>()
            .Produces<ApiResponse>(StatusCodes.Status401Unauthorized)
            .ProducesValidationProblem();
        }
    }
}
