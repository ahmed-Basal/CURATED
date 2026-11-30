using System.Security.Claims;
using api.Shared;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace api.Account.Queries;

public static class GetCurrentUser
{
    public sealed record Query(string UserId) : IQuery<Response>;

    public sealed record AddressDto(
        string FirstName,
        string LastName,
        string Street,
        string City,
        string State,
        string ZipCode);

    public sealed record Response(
        string Id,
        string Email,
        string UserName,
        string DisplayName,
        IReadOnlyList<string> Roles,
        AddressDto? Address);

    public sealed class Handler(UserManager<AppUser> userManager, AppDbContext db)
        : IQueryHandler<Query, Response>
    {
        public async Task<Result<Response>> HandleAsync(Query query, CancellationToken ct = default)
        {
            var user = await userManager.FindByIdAsync(query.UserId);
            if (user is null)
                return Result<Response>.NotFound("User not found.");

            var roles = await userManager.GetRolesAsync(user);
            var address = await db.Addresses
                .AsNoTracking()
                .Where(a => a.AppUserId == user.Id)
                .Select(a => new AddressDto(
                    a.FirstName,
                    a.LastName,
                    a.Street,
                    a.City,
                    a.State,
                    a.ZipCode))
                .FirstOrDefaultAsync(ct);

            return Result<Response>.Success(new Response(
                user.Id,
                user.Email ?? string.Empty,
                user.UserName ?? string.Empty,
                user.DisplayName,
                roles.ToList(),
                address));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/account/me", async (
                ClaimsPrincipal userPrincipal,
                IQueryHandler<Query, Response> handler,
                CancellationToken ct) =>
            {
                var userId = userPrincipal.GetUserId();
                if (string.IsNullOrEmpty(userId))
                    return Results.Unauthorized();

                var result = await handler.HandleAsync(new Query(userId), ct);
                return result.ToHttpResult();
            })
            .WithTags("Account")
            .RequireAuthorization()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound);
        }
    }
}
