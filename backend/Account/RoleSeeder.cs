using Microsoft.AspNetCore.Identity;

namespace api.Account;

public static class RoleSeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("RoleSeeder");

        try
        {
            var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
            var configuration = scope.ServiceProvider.GetRequiredService<IConfiguration>();

            foreach (var roleName in new[] { Roles.Admin, Roles.Customer })
            {
                if (!await roleManager.RoleExistsAsync(roleName))
                    await roleManager.CreateAsync(new IdentityRole(roleName));
            }

            var adminEmail = configuration["AdminSeed:Email"] ?? "admin@shopping.com";
            var adminPassword = configuration["AdminSeed:Password"] ?? "Admin@123456";
            var adminDisplayName = configuration["AdminSeed:DisplayName"] ?? "Store Admin";

            var existingAdmin = await userManager.FindByEmailAsync(adminEmail);
            if (existingAdmin is null)
            {
                var admin = new AppUser
                {
                    UserName = "admin",
                    Email = adminEmail,
                    DisplayName = adminDisplayName,
                    EmailConfirmed = true,
                    IsEmailConfirmed = true,
                    IsFirstLogin = false
                };

                var created = await userManager.CreateAsync(admin, adminPassword);
                if (created.Succeeded)
                {
                    await userManager.AddToRoleAsync(admin, Roles.Admin);
                }
            }
            else if (!await userManager.IsInRoleAsync(existingAdmin, Roles.Admin))
            {
                await userManager.AddToRoleAsync(existingAdmin, Roles.Admin);
            }

            var customerEmail = configuration["CustomerSeed:Email"] ?? "customer@shopping.com";
            var customerPassword = configuration["CustomerSeed:Password"] ?? "Customer@123456";
            var customerDisplayName = configuration["CustomerSeed:DisplayName"] ?? "Demo Customer";

            var existingCustomer = await userManager.FindByEmailAsync(customerEmail);
            if (existingCustomer is null)
            {
                var customer = new AppUser
                {
                    UserName = "customer",
                    Email = customerEmail,
                    DisplayName = customerDisplayName,
                    EmailConfirmed = true,
                    IsEmailConfirmed = true,
                    IsFirstLogin = false
                };

                var created = await userManager.CreateAsync(customer, customerPassword);
                if (created.Succeeded)
                {
                    await userManager.AddToRoleAsync(customer, Roles.Customer);
                }
            }
            else if (!await userManager.IsInRoleAsync(existingCustomer, Roles.Customer))
            {
                await userManager.AddToRoleAsync(existingCustomer, Roles.Customer);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Skipping RoleSeeder at startup (database may not be created/migrated yet).");
        }
    }
}
