using api.Shared;
using FluentValidation;
using Microsoft.AspNetCore.Identity;

namespace api.Account.Commands;

public static class ResetPassword
{
    public sealed record Command(string Email, string Code, string NewPassword) : ICommand<ApiResponse>;

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Email).NotEmpty().EmailAddress();
            RuleFor(x => x.Code).NotEmpty().Length(6);
            RuleFor(x => x.NewPassword).NotEmpty().MinimumLength(6);
        }
    }

    public sealed class Handler(
        UserManager<AppUser> userManager,
        AppDbContext db) : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var user = await userManager.FindByEmailAsync(command.Email.Trim());
            if (user is null ||
                user.CodeExpiry is null ||
                user.CodeExpiry < DateTime.UtcNow ||
                !VerificationCodeHelper.VerifyPasswordResetCode(user.VerificationCode, command.Code))
            {
                return Result<ApiResponse>.BadRequest("Invalid or expired code.");
            }

            var resetToken = await userManager.GeneratePasswordResetTokenAsync(user);
            var result = await userManager.ResetPasswordAsync(user, resetToken, command.NewPassword);
            if (!result.Succeeded)
            {
                var errors = string.Join(" | ", result.Errors.Select(e => e.Description));
                return Result<ApiResponse>.BadRequest(errors);
            }

            user.VerificationCode = null;
            user.CodeExpiry = null;
            await userManager.UpdateAsync(user);

            await AuthTokenRevocation.RevokeAllActiveAsync(db, user.Id, ct);

            return Result<ApiResponse>.Success(new ApiResponse(200, "Password reset successfully."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/reset-password", async (
                Command command,
                ICommandHandler<Command, ApiResponse> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                return result.ToHttpResult();
            })
            .WithTags("Account")
            .RequireRateLimiting("auth")
            .WithValidation<Command>()
            .Produces<ApiResponse>()
            .ProducesValidationProblem();
        }
    }
}
