using api.Shared;
using FluentValidation;
using Microsoft.AspNetCore.Identity;

namespace api.Account.Commands;

public static class Login
{
    public sealed record Command(string Email, string Password) : ICommand<Response>;

    public sealed record Response(
        bool IsAuthenticated,
        string Message,
        string? Token,
        string? RefreshToken,
        DateTime? RefreshTokenExpiration);

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Email).NotEmpty().EmailAddress();
            RuleFor(x => x.Password).NotEmpty();
        }
    }

    public sealed class Handler(
        UserManager<AppUser> userManager,
        SignInManager<AppUser> signInManager,
        TokenGenerator tokenGenerator,
        AppDbContext db) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var user = await userManager.FindByEmailAsync(command.Email.Trim());
            if (user is null)
                return Result<Response>.BadRequest("Invalid email or password.");

            var signInResult = await signInManager.CheckPasswordSignInAsync(user, command.Password, lockoutOnFailure: true);
            if (signInResult.IsLockedOut)
                return Result<Response>.BadRequest("Account is temporarily locked due to failed sign-in attempts. Please try again later.");

            if (!signInResult.Succeeded)
                return Result<Response>.BadRequest("Invalid email or password.");

            if (!user.EmailConfirmed)
                return Result<Response>.BadRequest("Please confirm your email address.");

            if (user.IsFirstLogin)
            {
                user.IsFirstLogin = false;
                await userManager.UpdateAsync(user);
            }

            var roles = await userManager.GetRolesAsync(user);
            var accessToken = tokenGenerator.CreateAccessToken(user, roles);
            var (refreshTokenEntity, rawRefreshToken) = tokenGenerator.CreateRefreshToken(user.Id);

            db.RefreshTokens.Add(refreshTokenEntity);
            await db.SaveChangesAsync(ct);

            return Result<Response>.Success(new Response(
                true,
                "Login successful.",
                accessToken,
                rawRefreshToken,
                refreshTokenEntity.ExpiresOn));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/login", async (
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
            .ProducesValidationProblem();
        }
    }
}
