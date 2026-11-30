using api.Shared;
using FluentValidation;
using Microsoft.AspNetCore.Identity;

namespace api.Account.Commands;

public static class ChangePassword
{
    public sealed record Command(string Email, string OldPassword, string NewPassword) : ICommand<ApiResponse>;

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Email).NotEmpty().EmailAddress();
            RuleFor(x => x.OldPassword).NotEmpty();
            RuleFor(x => x.NewPassword)
                .NotEmpty()
                .MinimumLength(6)
                .NotEqual(x => x.OldPassword)
                .WithMessage("New password must be different from old password.");
        }
    }

    public sealed class Handler(UserManager<AppUser> userManager) : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var user = await userManager.FindByEmailAsync(command.Email.Trim());
            if (user is null)
                return Result<ApiResponse>.BadRequest("User not found.");

            var result = await userManager.ChangePasswordAsync(user, command.OldPassword, command.NewPassword);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                return Result<ApiResponse>.BadRequest(errors);
            }

            return Result<ApiResponse>.Success(new ApiResponse(200, "Password changed successfully."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/change-password", async (
                Command command,
                ICommandHandler<Command, ApiResponse> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                return result.ToHttpResult();
            })
            .WithTags("Account")
            .WithValidation<Command>()
            .Produces<ApiResponse>()
            .ProducesValidationProblem();
        }
    }
}
