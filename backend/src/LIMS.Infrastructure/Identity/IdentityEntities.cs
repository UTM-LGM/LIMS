using LIMS.Domain.Identity;
using Microsoft.AspNetCore.Identity;

namespace LIMS.Infrastructure.Identity;

/// <summary>
/// Login account for customers and staff. Customers: UserName = email. Staff: UserName = staff ID if given, else email.
/// </summary>
public class AppUser : IdentityUser<Guid>
{
    public string FirstName { get; set; } = default!;
    public string LastName { get; set; } = default!;
    public UserType UserType { get; set; }
    public bool IsActive { get; set; } = true;

    /// <summary>Set for system-issued passwords (new staff, forgot password); cleared by change-password.</summary>
    public bool MustChangePassword { get; set; }

    /// <summary>
    /// Hash of a password issued by "forgot password". Valid until <see cref="TemporaryPasswordExpiresAt"/>, alongside the
    /// current password, so a reset requested by someone else cannot lock the owner out.
    /// </summary>
    public string? TemporaryPasswordHash { get; set; }
    public DateTimeOffset? TemporaryPasswordExpiresAt { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? LastLoginAt { get; set; }
}

public class AppRole : IdentityRole<Guid>
{
    public AppRole() { }
    public AppRole(string name) : base(name) { }
}

/// <summary>Rotating refresh token. Only the SHA-256 hash is stored.</summary>
public class RefreshToken
{
    public long Id { get; set; }
    public Guid UserId { get; set; }
    public string TokenHash { get; set; } = default!;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
    public string? ReplacedByTokenHash { get; set; }
    public bool RememberMe { get; set; }

    public bool IsActive(DateTimeOffset now) => RevokedAt is null && ExpiresAt > now;
}
