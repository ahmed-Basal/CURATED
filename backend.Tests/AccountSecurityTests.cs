using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using api.Account;
using api.Shared;
using backend.Tests.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests;

public sealed class AccountSecurityTests
{
    [Fact]
    public async Task ForgotPassword_DoesNotLeakResetCode_AndDoesNotEnumerateUnknownUsers()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (user, _, _, _) = await factory.CreateAuthenticatedUserAsync("victim@curated.test");
        var anonClient = factory.CreateClient();

        // Known user
        var resKnown = await anonClient.PostAsJsonAsync("/api/v1/auth/forgot-password", new { email = user.Email });
        Assert.Equal(HttpStatusCode.OK, resKnown.StatusCode);
        var rawKnown = await resKnown.Content.ReadAsStringAsync();

        using var doc = JsonDocument.Parse(rawKnown);
        Assert.False(doc.RootElement.TryGetProperty("code", out _), "Reset code MUST NEVER be returned in JSON!");

        // Verify stored code in DB is NOT anywhere in response body
        using var scope = factory.Services.CreateScope();
        var dbUser = await scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>().FindByIdAsync(user.Id);
        Assert.NotNull(dbUser?.VerificationCode);
        Assert.StartsWith(VerificationCodeHelper.PasswordResetPrefix, dbUser!.VerificationCode);
        var rawCode = dbUser.VerificationCode[VerificationCodeHelper.PasswordResetPrefix.Length..];
        Assert.DoesNotContain(rawCode, rawKnown);

        // Unknown user returns same 200 OK generic message (anti-enumeration)
        var resUnknown = await anonClient.PostAsJsonAsync("/api/v1/auth/forgot-password", new { email = "nobody@curated.test" });
        Assert.Equal(HttpStatusCode.OK, resUnknown.StatusCode);
    }

    [Fact]
    public async Task ForgotPassword_ThenResetPassword_Succeeds_AndRevokesAllActiveRefreshTokens()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (user, _, oldRefreshToken, _) = await factory.CreateAuthenticatedUserAsync("resetter@curated.test");
        var anonClient = factory.CreateClient();

        await anonClient.PostAsJsonAsync("/api/v1/auth/forgot-password", new { email = user.Email });

        string rawCode;
        using (var scope = factory.Services.CreateScope())
        {
            var dbUser = await scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>().FindByIdAsync(user.Id);
            rawCode = dbUser!.VerificationCode![VerificationCodeHelper.PasswordResetPrefix.Length..];
        }

        var resetRes = await anonClient.PostAsJsonAsync("/api/v1/auth/reset-password", new
        {
            email = user.Email,
            code = rawCode,
            newPassword = "NewStrong@Password1"
        });
        Assert.Equal(HttpStatusCode.OK, resetRes.StatusCode);

        // Old refresh token MUST be revoked after password reset
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var tokenRow = await db.RefreshTokens.SingleAsync(t => t.TokenHash == TokenHasher.ComputeSha256Hex(oldRefreshToken));
            Assert.NotNull(tokenRow.RevokedOn);
            Assert.NotEqual(oldRefreshToken, tokenRow.TokenHash);
        }

        // Login with new password succeeds
        var loginRes = await anonClient.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = user.Email,
            password = "NewStrong@Password1"
        });
        Assert.Equal(HttpStatusCode.OK, loginRes.StatusCode);
    }

    [Fact]
    public async Task ResetPassword_RejectsEmailVerificationCode_PreventingPurposeCollision()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var anonClient = factory.CreateClient();

        var regRes = await anonClient.PostAsJsonAsync("/api/v1/auth/register", new
        {
            email = "unconfirmed@curated.test",
            userName = "unconfirmed_u",
            displayName = "Unconfirmed",
            password = "Password@123"
        });
        Assert.Equal(HttpStatusCode.OK, regRes.StatusCode);

        string emailCode;
        using (var scope = factory.Services.CreateScope())
        {
            var dbUser = await scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>()
                .FindByEmailAsync("unconfirmed@curated.test");
            Assert.StartsWith(VerificationCodeHelper.EmailVerificationPrefix, dbUser!.VerificationCode);
            emailCode = dbUser.VerificationCode![VerificationCodeHelper.EmailVerificationPrefix.Length..];
        }

        // Attempting to use email-verification code for password reset MUST fail
        var resetAttempt = await anonClient.PostAsJsonAsync("/api/v1/auth/reset-password", new
        {
            email = "unconfirmed@curated.test",
            code = emailCode,
            newPassword = "Hijacked@Password1"
        });
        Assert.Equal(HttpStatusCode.BadRequest, resetAttempt.StatusCode);
    }

    [Fact]
    public async Task ActivateEmail_RejectsGet_AndPostActivatesAndReturnsTokens()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var anonClient = factory.CreateClient();

        await anonClient.PostAsJsonAsync("/api/v1/auth/register", new
        {
            email = "newbie@curated.test",
            userName = "newbie_user",
            displayName = "Newbie",
            password = "Password@123"
        });

        string code;
        using (var scope = factory.Services.CreateScope())
        {
            var dbUser = await scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>()
                .FindByEmailAsync("newbie@curated.test");
            code = dbUser!.VerificationCode![VerificationCodeHelper.EmailVerificationPrefix.Length..];
        }

        // Mutating GET is no longer exposed (405 Method Not Allowed)
        var getRes = await anonClient.GetAsync($"/api/v1/auth/activate-email?email=newbie@curated.test&code={code}");
        Assert.Equal(HttpStatusCode.MethodNotAllowed, getRes.StatusCode);

        // POST activates and returns JWT + RefreshToken (so mobile auto-logs in)
        var postRes = await anonClient.PostAsJsonAsync("/api/v1/auth/activate-email", new
        {
            email = "newbie@curated.test",
            code
        });
        Assert.Equal(HttpStatusCode.OK, postRes.StatusCode);
        var json = await postRes.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(json);
        Assert.False(string.IsNullOrWhiteSpace(doc.RootElement.GetProperty("token").GetString()));
        Assert.False(string.IsNullOrWhiteSpace(doc.RootElement.GetProperty("refreshToken").GetString()));
    }

    [Fact]
    public async Task ChangePassword_RequiresAuth_UsesJwtIdentity_AndRevokesRefreshTokens()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (userA, _, refreshA, clientA) = await factory.CreateAuthenticatedUserAsync("usera@curated.test");
        var (userB, _, _, _) = await factory.CreateAuthenticatedUserAsync("userb@curated.test");
        var anonClient = factory.CreateClient();

        // Anonymous request rejected with 401
        var anonRes = await anonClient.PostAsJsonAsync("/api/v1/auth/change-password", new
        {
            email = userA.Email,
            oldPassword = "Password@123",
            newPassword = "Changed@1234"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, anonRes.StatusCode);

        // User A submits User B's email in body -> backend MUST ignore body email and change User A's password only
        var changeRes = await clientA.PostAsJsonAsync("/api/v1/auth/change-password", new
        {
            email = userB.Email,
            oldPassword = "Password@123",
            newPassword = "UserANew@1234"
        });
        Assert.Equal(HttpStatusCode.OK, changeRes.StatusCode);

        // User A's previous refresh token is revoked
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var tokenRow = await db.RefreshTokens.SingleAsync(t => t.TokenHash == TokenHasher.ComputeSha256Hex(refreshA));
            Assert.NotNull(tokenRow.RevokedOn);
        }

        // User B's password is completely untouched
        var loginB = await anonClient.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = userB.Email,
            password = "Password@123"
        });
        Assert.Equal(HttpStatusCode.OK, loginB.StatusCode);
    }

    [Fact]
    public async Task RefreshToken_ReplayOfRevokedToken_RevokesEntireUserSessionFamily()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (user, _, token1, _) = await factory.CreateAuthenticatedUserAsync("replay@curated.test");
        var client = factory.CreateClient(new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            HandleCookies = false
        });

        // Rotate token1 -> token2
        var refresh1 = await client.PostAsJsonAsync("/api/v1/auth/refresh-token", new { token = token1 });
        Assert.Equal(HttpStatusCode.OK, refresh1.StatusCode);
        using var doc = JsonDocument.Parse(await refresh1.Content.ReadAsStringAsync());
        var token2 = doc.RootElement.GetProperty("refreshToken").GetString()!;
        Assert.NotEqual(token1, token2);

        // Attacker replays revoked token1 -> 401 AND token2 must be revoked too!
        var replayRes = await client.PostAsJsonAsync("/api/v1/auth/refresh-token", new { token = token1 });
        Assert.Equal(HttpStatusCode.Unauthorized, replayRes.StatusCode);

        var useToken2 = await client.PostAsJsonAsync("/api/v1/auth/refresh-token", new { token = token2 });
        Assert.Equal(HttpStatusCode.Unauthorized, useToken2.StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var activeCount = await db.RefreshTokens.CountAsync(r => r.AppUserId == user.Id && r.RevokedOn == null);
        Assert.Equal(0, activeCount);
    }

    [Fact]
    public async Task UpdateUserRole_BlocksSelfDemotion_AndRevokesTargetUserTokens()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (admin, _, _, adminClient) = await factory.CreateAuthenticatedUserAsync("boss@curated.test", role: Roles.Admin);
        var (customer, _, customerRefresh, _) = await factory.CreateAuthenticatedUserAsync("member@curated.test", role: Roles.Customer);

        // Admin cannot demote themselves
        var selfDemote = await adminClient.PutAsJsonAsync($"/api/v1/admin/users/{admin.Id}/role", new { role = Roles.Customer });
        Assert.Equal(HttpStatusCode.BadRequest, selfDemote.StatusCode);

        // Promoting customer revokes customer's stale refresh tokens
        var promote = await adminClient.PutAsJsonAsync($"/api/v1/admin/users/{customer.Id}/role", new { role = Roles.Admin });
        Assert.Equal(HttpStatusCode.OK, promote.StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var tokenRow = await db.RefreshTokens.SingleAsync(t => t.TokenHash == TokenHasher.ComputeSha256Hex(customerRefresh));
        Assert.NotNull(tokenRow.RevokedOn);
    }

    [Fact]
    public async Task Login_RejectsWrongPasswordWithoutLeakingUnconfirmedAccountStatus()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (user, _, _, _) = await factory.CreateAuthenticatedUserAsync("unverified@curated.test", emailConfirmed: false);
        var client = factory.CreateClient();

        var wrongPw = await client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = user.Email,
            password = "Wrong@Password999"
        });
        Assert.Equal(HttpStatusCode.BadRequest, wrongPw.StatusCode);
        var body = await wrongPw.Content.ReadAsStringAsync();
        Assert.Contains("Invalid email or password", body);
        Assert.DoesNotContain("confirm your email", body, StringComparison.OrdinalIgnoreCase);
    }
}
