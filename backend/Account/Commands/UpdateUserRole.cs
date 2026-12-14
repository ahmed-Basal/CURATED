using System.Security.Claims;
using api.Shared;
using Microsoft.AspNetCore.Identity;

namespace api.Account.Commands;

public static class UpdateUserRole
{
    public sealed record Request(string Role);

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPut("/admin/users/{userId}/role", async (
                string userId,
                Request request,
                ClaimsPrincipal currentUser,
                UserManager<AppUser> userManager,
                AppDbContext db,
                CancellationToken ct) =>
            {
                var targetRole = request.Role?.Trim();
                if (targetRole != Roles.Admin && targetRole != Roles.Customer)
                {
                    return Results.BadRequest(new ApiResponse(400, "Role must be 'Admin' or 'Customer'."));
                }

                var currentUserId = currentUser.FindFirstValue(ClaimTypes.NameIdentifier);
                if (currentUserId == userId && targetRole != Roles.Admin)
                {
                    return Results.BadRequest(new ApiResponse(400, "You cannot remove your own Admin role."));
                }

                var user = await userManager.FindByIdAsync(userId);
                if (user is null)
                {
                    return Results.NotFound(new ApiResponse(404, "User not found."));
                }

                var existingRoles = await userManager.GetRolesAsync(user);
                if (existingRoles.Count > 0)
                {
                    var removeResult = await userManager.RemoveFromRolesAsync(user, existingRoles);
                    if (!removeResult.Succeeded)
                    {
                        var errors = string.Join(" | ", removeResult.Errors.Select(e => e.Description));
                        return Results.BadRequest(new ApiResponse(400, $"Failed to remove existing roles: {errors}"));
                    }
                }

                var addResult = await userManager.AddToRoleAsync(user, targetRole);
                if (!addResult.Succeeded)
                {
                    var errors = string.Join(" | ", addResult.Errors.Select(e => e.Description));
                    return Results.BadRequest(new ApiResponse(400, $"Failed to assign role '{targetRole}': {errors}"));
                }

                // Revoke target user's refresh tokens so stale role permissions cannot persist.
                await AuthTokenRevocation.RevokeAllActiveAsync(db, user.Id, ct);

                return Results.Ok(new ApiResponse(200, $"Updated {user.Email} role to {targetRole}."));
            })
            .WithTags("Admin Users")
            .RequireAuthorization("AdminOnly")
            .Produces<ApiResponse>();
        }
    }
}
