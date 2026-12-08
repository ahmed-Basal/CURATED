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
                UserManager<AppUser> userManager) =>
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
                    await userManager.RemoveFromRolesAsync(user, existingRoles);
                }

                await userManager.AddToRoleAsync(user, targetRole);
                return Results.Ok(new ApiResponse(200, $"Updated {user.Email} role to {targetRole}."));
            })
            .WithTags("Admin Users")
            .RequireAuthorization("AdminOnly")
            .Produces<ApiResponse>();
        }
    }
}
