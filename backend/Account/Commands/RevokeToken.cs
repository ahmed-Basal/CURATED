using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Account.Commands;

public static class RevokeToken
{
    public sealed record Request(string? Token);
    public sealed record Command(string? Token) : ICommand<ApiResponse>;

    public sealed class Handler(AppDbContext db) : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(command.Token))
                return Result<ApiResponse>.BadRequest("Token is required.");

            var tokenHash = TokenHasher.ComputeSha256Hex(command.Token);
            var refreshToken = await db.RefreshTokens.SingleOrDefaultAsync(r => r.TokenHash == tokenHash, ct);
            if (refreshToken is null || !refreshToken.IsActive)
                return Result<ApiResponse>.BadRequest("Token is invalid or already revoked.");

            refreshToken.RevokedOn = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);

            return Result<ApiResponse>.Success(new ApiResponse(200, "Token revoked successfully."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/revoke-token", async (
                Request? request,
                ICommandHandler<Command, ApiResponse> handler,
                HttpContext httpContext,
                CancellationToken ct) =>
            {
                var token = httpContext.Request.Cookies["refreshToken"] ?? request?.Token;
                var result = await handler.HandleAsync(new Command(token), ct);

                AuthCookieHelper.ClearAuthCookies(httpContext);
                return result.ToHttpResult();
            })
            .WithTags("Account")
            .RequireRateLimiting("auth")
            .Produces<ApiResponse>()
            .Produces<ApiResponse>(StatusCodes.Status400BadRequest);
        }
    }
}
