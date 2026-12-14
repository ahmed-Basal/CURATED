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
            var environment = scope.ServiceProvider.GetRequiredService<IHostEnvironment>();

            foreach (var roleName in new[] { Roles.Admin, Roles.Customer })
            {
                if (!await roleManager.RoleExistsAsync(roleName))
                    await roleManager.CreateAsync(new IdentityRole(roleName));
            }

            var isDevOrTest = environment.IsDevelopment() || environment.IsEnvironment("Testing");
            var allowDemoAccounts = isDevOrTest || configuration.GetValue<bool>("Seed:EnableDemoAccounts", false);

            var configuredAdminPassword = configuration["AdminSeed:Password"];
            if (allowDemoAccounts || !string.IsNullOrWhiteSpace(configuredAdminPassword))
            {
                var adminEmail = configuration["AdminSeed:Email"] ?? "admin@shopping.com";
                var adminPassword = string.IsNullOrWhiteSpace(configuredAdminPassword)
                    ? "Admin@123456"
                    : configuredAdminPassword;
                var adminDisplayName = configuration["AdminSeed:DisplayName"] ?? "Store Admin";

                await EnsureUserWithRoleAsync(userManager, "admin", adminEmail, adminPassword, adminDisplayName, Roles.Admin);
            }
            else
            {
                logger.LogInformation("Skipping default Admin seed in {Env} because neither AdminSeed:Password nor Seed:EnableDemoAccounts is configured.", environment.EnvironmentName);
            }

            var configuredCustomerPassword = configuration["CustomerSeed:Password"];
            if (allowDemoAccounts || !string.IsNullOrWhiteSpace(configuredCustomerPassword))
            {
                var customerEmail = configuration["CustomerSeed:Email"] ?? "customer@shopping.com";
                var customerPassword = string.IsNullOrWhiteSpace(configuredCustomerPassword)
                    ? "Customer@123456"
                    : configuredCustomerPassword;
                var customerDisplayName = configuration["CustomerSeed:DisplayName"] ?? "Demo Customer";

                await EnsureUserWithRoleAsync(userManager, "customer", customerEmail, customerPassword, customerDisplayName, Roles.Customer);
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Skipping RoleSeeder at startup (database may not be created/migrated yet).");
        }
    }

    private static async Task EnsureUserWithRoleAsync(
        UserManager<AppUser> userManager,
        string userName,
        string email,
        string password,
        string displayName,
        string role)
    {
        var existing = await userManager.FindByEmailAsync(email);
        if (existing is null)
        {
            var user = new AppUser
            {
                UserName = userName,
                Email = email,
                DisplayName = displayName,
                EmailConfirmed = true,
                IsEmailConfirmed = true,
                IsFirstLogin = false
            };

            var created = await userManager.CreateAsync(user, password);
            if (created.Succeeded)
            {
                await userManager.AddToRoleAsync(user, role);
            }
        }
        else if (!await userManager.IsInRoleAsync(existing, role))
        {
            await userManager.AddToRoleAsync(existing, role);
        }
    }
}
