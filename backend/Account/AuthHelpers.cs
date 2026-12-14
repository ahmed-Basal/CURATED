using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using api.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

namespace api.Account;

public static class Roles
{
    public const string Admin = "Admin";
    public const string Customer = "Customer";
}

public static class VerificationCodeHelper
{
    public const string EmailVerificationPrefix = "VER:";
    public const string PasswordResetPrefix = "PWD:";

    public static string FormatEmailCode(string code) => $"{EmailVerificationPrefix}{code}";
    public static string FormatPasswordResetCode(string code) => $"{PasswordResetPrefix}{code}";

    public static bool VerifyEmailCode(string? storedCode, string submittedCode)
    {
        if (string.IsNullOrEmpty(storedCode) || string.IsNullOrWhiteSpace(submittedCode))
            return false;

        var trimmed = submittedCode.Trim();
        // Accept both prefixed ("VER:123456") and legacy raw 6-digit codes,
        // while strictly rejecting password-reset ("PWD:...") codes.
        if (storedCode.StartsWith(PasswordResetPrefix, StringComparison.Ordinal))
            return false;

        var expected = storedCode.StartsWith(EmailVerificationPrefix, StringComparison.Ordinal)
            ? storedCode[EmailVerificationPrefix.Length..]
            : storedCode;

        return ConstantTimeEquals(expected, trimmed);
    }

    public static bool VerifyPasswordResetCode(string? storedCode, string submittedCode)
    {
        if (string.IsNullOrEmpty(storedCode) || string.IsNullOrWhiteSpace(submittedCode))
            return false;

        var trimmed = submittedCode.Trim();
        if (!storedCode.StartsWith(PasswordResetPrefix, StringComparison.Ordinal))
            return false;

        var expected = storedCode[PasswordResetPrefix.Length..];
        return ConstantTimeEquals(expected, trimmed);
    }

    private static bool ConstantTimeEquals(string a, string b)
    {
        var aBytes = Encoding.UTF8.GetBytes(a);
        var bBytes = Encoding.UTF8.GetBytes(b);
        return aBytes.Length == bBytes.Length && CryptographicOperations.FixedTimeEquals(aBytes, bBytes);
    }
}

public static class TokenHasher
{
    public static string ComputeSha256Hex(string rawToken)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
        return Convert.ToHexStringLower(hash);
    }
}

public static class AuthTokenRevocation
{
    public static async Task RevokeAllActiveAsync(AppDbContext db, string userId, CancellationToken ct = default)
    {
        var now = DateTime.UtcNow;
        await db.RefreshTokens
            .Where(r => r.AppUserId == userId && r.RevokedOn == null && r.ExpiresOn > now)
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.RevokedOn, now), ct);
    }
}

public sealed class TokenGenerator(IConfiguration configuration)
{
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromHours(1);

    public string CreateAccessToken(AppUser user, IEnumerable<string> roles)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.Name, user.UserName ?? string.Empty),
            new(ClaimTypes.Email, user.Email ?? string.Empty),
            new(ClaimTypes.NameIdentifier, user.Id)
        };

        foreach (var role in roles)
        {
            claims.Add(new Claim(ClaimTypes.Role, role));
        }

        var secret = configuration["Token:Secret"]
                     ?? throw new InvalidOperationException("Token:Secret is not configured.");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha512Signature);

        var issuer = configuration["Token:Issuer"];
        var audience = configuration["Token:Audience"] ?? issuer;

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.Add(AccessTokenLifetime),
            SigningCredentials = creds,
            Issuer = issuer,
            Audience = audience
        };

        var handler = new JwtSecurityTokenHandler();
        var token = handler.CreateToken(descriptor);
        return handler.WriteToken(token);
    }

    public (RefreshToken Entity, string RawToken) CreateRefreshToken(string userId)
    {
        var bytes = RandomNumberGenerator.GetBytes(64);
        var rawToken = Convert.ToBase64String(bytes);
        var entity = new RefreshToken
        {
            TokenHash = TokenHasher.ComputeSha256Hex(rawToken),
            ExpiresOn = DateTime.UtcNow.AddDays(7),
            CreatedOn = DateTime.UtcNow,
            AppUserId = userId
        };
        return (entity, rawToken);
    }
}

public static class AuthCookieHelper
{
    public static void SetAuthCookies(
        HttpContext context,
        string accessToken,
        string refreshToken,
        DateTime? refreshTokenExpiration)
    {
        var isHttps = context.Request.IsHttps;

        context.Response.Cookies.Append("authToken", accessToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = isHttps,
            SameSite = SameSiteMode.Lax,
            Expires = DateTimeOffset.UtcNow.Add(TokenGenerator.AccessTokenLifetime)
        });

        context.Response.Cookies.Append("refreshToken", refreshToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = isHttps,
            SameSite = SameSiteMode.Lax,
            Expires = refreshTokenExpiration ?? DateTime.UtcNow.AddDays(7)
        });
    }

    public static void ClearAuthCookies(HttpContext context)
    {
        context.Response.Cookies.Delete("authToken");
        context.Response.Cookies.Delete("refreshToken");
    }
}
