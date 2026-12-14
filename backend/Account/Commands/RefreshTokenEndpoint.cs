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

            var tokenHash = TokenHasher.ComputeSha256Hex(command.Token);
            var existingToken = await db.RefreshTokens
                .Include(r => r.AppUser)
                .SingleOrDefaultAsync(r => r.TokenHash == tokenHash, ct);

            if (existingToken is null)
                return Result<Response>.Unauthorized("Invalid refresh token.");

            // Refresh-token reuse detection: replay of an already-revoked token revokes all active sessions for that user.
            if (existingToken.RevokedOn is not null)
            {
                await AuthTokenRevocation.RevokeAllActiveAsync(db, existingToken.AppUserId, ct);
                return Result<Response>.Unauthorized("Refresh token reuse detected. All sessions have been revoked.");
            }

            if (existingToken.IsExpired)
                return Result<Response>.Unauthorized("Refresh token has expired.");

            var user = existingToken.AppUser ?? await userManager.FindByIdAsync(existingToken.AppUserId);
            if (user is null)
                return Result<Response>.Unauthorized("User not found.");

            existingToken.RevokedOn = DateTime.UtcNow;

            var roles = await userManager.GetRolesAsync(user);
            var newAccessToken = tokenGenerator.CreateAccessToken(user, roles);
            var (newRefreshTokenEntity, rawRefreshToken) = tokenGenerator.CreateRefreshToken(user.Id);

            db.RefreshTokens.Add(newRefreshTokenEntity);
            await db.SaveChangesAsync(ct);

            return Result<Response>.Success(new Response(
                true,
                "Token refreshed successfully.",
                newAccessToken,
                rawRefreshToken,
                newRefreshTokenEntity.ExpiresOn));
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
                else if (result.ErrorType == ResultErrorType.Unauthorized)
                {
                    AuthCookieHelper.ClearAuthCookies(httpContext);
                }

                return result.ToHttpResult();
            })
            .WithTags("Account")
            .RequireRateLimiting("auth")
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status400BadRequest)
            .Produces<ApiResponse>(StatusCodes.Status401Unauthorized);
        }
    }
}
