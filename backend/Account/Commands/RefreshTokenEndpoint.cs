using api.Shared;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace api.Account.Commands;

public static class RefreshTokenEndpoint
{
    public sealed record Request(string? Token);
    public sealed record Command(string? Token) : ICommand<Response>;

    public sealed record Response(
        bool IsAuthenticated,
        string Message,
        string? Token,
        string? RefreshToken,
        DateTime? RefreshTokenExpiration);

    public sealed class Handler(
        AppDbContext db,
        UserManager<AppUser> userManager,
        TokenGenerator tokenGenerator) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(command.Token))
                return Result<Response>.BadRequest("Refresh token is required.");

            var existingToken = await db.RefreshTokens
                .Include(r => r.AppUser)
                .SingleOrDefaultAsync(r => r.Token == command.Token, ct);

            if (existingToken is null)
                return Result<Response>.BadRequest("Invalid refresh token.");

            if (!existingToken.IsActive)
                return Result<Response>.BadRequest("Refresh token is inactive or expired.");

            var user = existingToken.AppUser ?? await userManager.FindByIdAsync(existingToken.AppUserId);
            if (user is null)
                return Result<Response>.BadRequest("User not found.");

            existingToken.RevokedOn = DateTime.UtcNow;

            var roles = await userManager.GetRolesAsync(user);
            var newAccessToken = tokenGenerator.CreateAccessToken(user, roles);
            var newRefreshToken = tokenGenerator.CreateRefreshToken(user.Id);

            db.RefreshTokens.Add(newRefreshToken);
            await db.SaveChangesAsync(ct);

            return Result<Response>.Success(new Response(
                true,
                "Token refreshed successfully.",
                newAccessToken,
                newRefreshToken.Token,
                newRefreshToken.ExpiresOn));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/refresh-token", async (
                Request? request,
                ICommandHandler<Command, Response> handler,
                HttpContext httpContext,
                CancellationToken ct) =>
            {
                var token = httpContext.Request.Cookies["refreshToken"] ?? request?.Token;
                var result = await handler.HandleAsync(new Command(token), ct);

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
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status400BadRequest);
        }
    }
}
