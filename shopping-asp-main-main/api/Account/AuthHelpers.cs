using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace api.Account;

public static class Roles
{
    public const string Admin = "Admin";
    public const string Customer = "Customer";
}

public sealed class TokenGenerator(IConfiguration configuration)
{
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

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = DateTime.UtcNow.AddDays(1),
            SigningCredentials = creds,
            Issuer = configuration["Token:Issuer"]
        };

        var handler = new JwtSecurityTokenHandler();
        var token = handler.CreateToken(descriptor);
        return handler.WriteToken(token);
    }

    public RefreshToken CreateRefreshToken(string userId)
    {
        var bytes = RandomNumberGenerator.GetBytes(64);
        return new RefreshToken
        {
            Token = Convert.ToBase64String(bytes),
            ExpiresOn = DateTime.UtcNow.AddDays(7),
            CreatedOn = DateTime.UtcNow,
            AppUserId = userId
        };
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
            Expires = DateTimeOffset.UtcNow.AddHours(1)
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
