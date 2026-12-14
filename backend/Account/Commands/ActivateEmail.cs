using api.Shared;
using FluentValidation;
using Microsoft.AspNetCore.Identity;

namespace api.Account.Commands;

public static class ActivateEmail
{
    public sealed record Command(string Email, string Code) : ICommand<Response>;

    public sealed record Response(
        int StatusCode,
        string Message,
        string? Token = null,
        string? RefreshToken = null,
        DateTime? RefreshTokenExpiration = null);

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Email).NotEmpty().EmailAddress();
            RuleFor(x => x.Code).NotEmpty().Length(6);
        }
    }

    public sealed class Handler(
        UserManager<AppUser> userManager,
        TokenGenerator tokenGenerator,
        AppDbContext db) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(command.Email) || string.IsNullOrWhiteSpace(command.Code))
                return Result<Response>.BadRequest("Email and verification code are required.");

            var user = await userManager.FindByEmailAsync(command.Email.Trim());
            if (user is null)
                return Result<Response>.BadRequest("Invalid or expired code.");

            if (user.EmailConfirmed)
                return Result<Response>.Success(new Response(200, "Account already confirmed."));

            if (user.CodeExpiry is null ||
                user.CodeExpiry < DateTime.UtcNow ||
                !VerificationCodeHelper.VerifyEmailCode(user.VerificationCode, command.Code))
            {
                return Result<Response>.BadRequest("Invalid or expired code.");
            }

            user.EmailConfirmed = true;
            user.IsEmailConfirmed = true;
            user.IsFirstLogin = false;
            user.VerificationCode = null;
            user.CodeExpiry = null;

            var result = await userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(" | ", result.Errors.Select(e => e.Description));
                return Result<Response>.BadRequest(errors);
            }

            var roles = await userManager.GetRolesAsync(user);
            var accessToken = tokenGenerator.CreateAccessToken(user, roles);
            var (refreshTokenEntity, rawRefreshToken) = tokenGenerator.CreateRefreshToken(user.Id);

            db.RefreshTokens.Add(refreshTokenEntity);
            await db.SaveChangesAsync(ct);

            return Result<Response>.Success(new Response(
                200,
                "Account activated successfully.",
                accessToken,
                rawRefreshToken,
                refreshTokenEntity.ExpiresOn));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/activate-email", async (
                Command command,
                ICommandHandler<Command, Response> handler,
                HttpContext httpContext,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                if (result.IsSuccess && result.Value is { Token: not null, RefreshToken: not null })
                {
                    AuthCookieHelper.SetAuthCookies(
                        httpContext,
                        result.Value.Token,
                        result.Value.RefreshToken,
                        result.Value.RefreshTokenExpiration);
                }

                return result.ToHttpResult();
            })
            .WithTags("Account")
            .RequireRateLimiting("auth")
            .WithValidation<Command>()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status400BadRequest)
            .ProducesValidationProblem();
        }
    }
}
