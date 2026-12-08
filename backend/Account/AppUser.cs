using api.Comments;
using api.Favorites;
using Microsoft.AspNetCore.Identity;

namespace api.Account;

public sealed class AppUser : IdentityUser
{
    public string DisplayName { get; set; } = string.Empty;
    public Address? Address { get; set; }
    public string? VerificationCode { get; set; }
    public DateTime? CodeExpiry { get; set; }
    public bool IsEmailConfirmed { get; set; }
    public bool IsFirstLogin { get; set; } = true;

    public ICollection<Comment> Comments { get; set; } = [];
    public ICollection<RefreshToken> RefreshTokens { get; set; } = [];
    public ICollection<Favorite> Favorites { get; set; } = [];
}
