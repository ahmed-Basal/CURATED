using api.Shared;
using Microsoft.EntityFrameworkCore;

namespace api.Account.Queries;

public static class GetAllUsers
{
    public sealed record AdminUserDto(
        string Id,
        string UserName,
        string DisplayName,
        string Email,
        bool EmailConfirmed,
        IReadOnlyList<string> Roles,
        int OrdersCount,
        int FavoritesCount);

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet("/admin/users", async (
                AppDbContext db,
                CancellationToken ct) =>
            {
                var users = await db.Users
                    .AsNoTracking()
                    .OrderBy(u => u.Email)
                    .Select(u => new
                    {
                        u.Id,
                        UserName = u.UserName ?? string.Empty,
                        u.DisplayName,
                        Email = u.Email ?? string.Empty,
                        u.EmailConfirmed
                    })
                    .ToListAsync(ct);

                var userRoles = await (
                    from ur in db.UserRoles.AsNoTracking()
                    join r in db.Roles.AsNoTracking() on ur.RoleId equals r.Id
                    select new { ur.UserId, RoleName = r.Name ?? string.Empty }
                ).ToListAsync(ct);

                var rolesByUser = userRoles
                    .GroupBy(x => x.UserId)
                    .ToDictionary(g => g.Key, g => (IReadOnlyList<string>)g.Select(x => x.RoleName).ToList());

                var ordersByUser = await db.Orders
                    .AsNoTracking()
                    .GroupBy(o => o.UserId)
                    .Select(g => new { UserId = g.Key, Count = g.Count() })
                    .ToDictionaryAsync(x => x.UserId, x => x.Count, ct);

                var favsByUser = await db.Favorites
                    .AsNoTracking()
                    .GroupBy(f => f.UserId)
                    .Select(g => new { UserId = g.Key, Count = g.Count() })
                    .ToDictionaryAsync(x => x.UserId, x => x.Count, ct);

                var result = users.Select(u => new AdminUserDto(
                    u.Id,
                    u.UserName,
                    u.DisplayName,
                    u.Email,
                    u.EmailConfirmed,
                    rolesByUser.GetValueOrDefault(u.Id, []),
                    ordersByUser.GetValueOrDefault(u.Id, 0),
                    favsByUser.GetValueOrDefault(u.Id, 0))).ToList();

                return Results.Ok(result);
            })
            .WithTags("Admin Users")
            .RequireAuthorization("AdminOnly")
            .Produces<IReadOnlyList<AdminUserDto>>();
        }
    }
}
