using System.Security.Claims;
using api.Shared;
using FluentValidation;
using Microsoft.AspNetCore.Identity;

namespace api.Account.Commands;

public static class ChangePassword
{
    public sealed record Request(string? Email, string OldPassword, string NewPassword);
    public sealed record Command(string UserId, string OldPassword, string NewPassword) : ICommand<ApiResponse>;

    public sealed class Validator : AbstractValidator<Request>
    {
        public Validator()
        {
            RuleFor(x => x.OldPassword).NotEmpty();
            RuleFor(x => x.NewPassword)
                .NotEmpty()
                .MinimumLength(6)
                .NotEqual(x => x.OldPassword)
                .WithMessage("New password must be different from old password.");
        }
    }

    public sealed class Handler(
        UserManager<AppUser> userManager,
        AppDbContext db) : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var user = await userManager.FindByIdAsync(command.UserId);
            if (user is null)
                return Result<ApiResponse>.Unauthorized("Authenticated user was not found.");

            var result = await userManager.ChangePasswordAsync(user, command.OldPassword, command.NewPassword);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                return Result<ApiResponse>.BadRequest(errors);
            }

            await AuthTokenRevocation.RevokeAllActiveAsync(db, user.Id, ct);

            return Result<ApiResponse>.Success(new ApiResponse(200, "Password changed successfully."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/change-password", async (
                Request request,
                ClaimsPrincipal user,
                ICommandHandler<Command, ApiResponse> handler,
                CancellationToken ct) =>
            {
                var userId = user.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Command(userId, request.OldPassword, request.NewPassword), ct);
                return result.ToHttpResult();
            })
            .WithTags("Account")
            .RequireAuthorization()
            .RequireRateLimiting("auth")
            .WithValidation<Request>()
            .Produces<ApiResponse>()
            .ProducesValidationProblem();
        }
    }
}
