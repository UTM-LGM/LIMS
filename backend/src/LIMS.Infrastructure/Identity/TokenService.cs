using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace LIMS.Infrastructure.Identity;

/// <summary>Claim names in the access token. Listed in docs/sharedContract.md.</summary>
public static class LimsClaims
{
    public const string Subject = "sub";
    public const string Email = "email";
    public const string Name = "name";
    public const string GivenName = "given_name";
    public const string FamilyName = "family_name";
    public const string Role = "role";
    public const string UserType = "user_type";
    public const string Unit = "unit";

    /// <summary>Present (value "true") while the user must change a system-issued password.</summary>
    public const string PasswordChangeRequired = "pwd_change";
}

/// <summary>Holds the JWT signing key; a random key is generated in Development when none is configured.</summary>
public sealed class JwtSigningKey
{
    public JwtSigningKey(SymmetricSecurityKey key, bool isEphemeral)
    {
        Key = key;
        IsEphemeral = isEphemeral;
    }

    public SymmetricSecurityKey Key { get; }
    public bool IsEphemeral { get; }

    public static JwtSigningKey Create(string configuredKey, bool isDevelopment)
    {
        if (!string.IsNullOrWhiteSpace(configuredKey))
        {
            if (configuredKey.Length < 32)
                throw new InvalidOperationException("Auth:Jwt:SigningKey must be at least 32 characters.");
            return new JwtSigningKey(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuredKey)), false);
        }

        if (!isDevelopment)
            throw new InvalidOperationException("Auth:Jwt:SigningKey is not configured.");

        return new JwtSigningKey(new SymmetricSecurityKey(RandomNumberGenerator.GetBytes(64)), true);
    }
}

public sealed record IssuedAccessToken(string Token, DateTimeOffset ExpiresAt);
public sealed record IssuedRefreshToken(string Token, string Hash, DateTimeOffset ExpiresAt);

public sealed class TokenService(IOptions<AuthOptions> options, JwtSigningKey signingKey, TimeProvider clock)
{
    private readonly AuthOptions _options = options.Value;
    private readonly JsonWebTokenHandler _handler = new();

    public IssuedAccessToken CreateAccessToken(AppUser user, IEnumerable<string> roles, IEnumerable<int> unitIds)
    {
        var now = clock.GetUtcNow();
        var expires = now.AddMinutes(_options.Jwt.AccessTokenMinutes);

        var claims = new List<Claim>
        {
            new(LimsClaims.Subject, user.Id.ToString()),
            new(LimsClaims.Email, user.Email ?? ""),
            new(LimsClaims.Name, user.UserName ?? ""),
            new(LimsClaims.GivenName, user.FirstName),
            new(LimsClaims.FamilyName, user.LastName),
            new(LimsClaims.UserType, user.UserType.ToString()),
        };
        claims.AddRange(roles.Select(r => new Claim(LimsClaims.Role, r)));
        claims.AddRange(unitIds.Select(u => new Claim(LimsClaims.Unit, u.ToString(), ClaimValueTypes.Integer32)));
        if (user.MustChangePassword)
            claims.Add(new Claim(LimsClaims.PasswordChangeRequired, "true", ClaimValueTypes.Boolean));

        var token = _handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = _options.Jwt.Issuer,
            Audience = _options.Jwt.Audience,
            Subject = new ClaimsIdentity(claims),
            IssuedAt = now.UtcDateTime,
            NotBefore = now.UtcDateTime,
            Expires = expires.UtcDateTime,
            SigningCredentials = new SigningCredentials(signingKey.Key, SecurityAlgorithms.HmacSha256),
        });

        return new IssuedAccessToken(token, expires);
    }

    public IssuedRefreshToken CreateRefreshToken(bool rememberMe)
    {
        var token = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));
        var days = rememberMe ? _options.RememberMeRefreshTokenDays : _options.RefreshTokenDays;
        return new IssuedRefreshToken(token, Hash(token), clock.GetUtcNow().AddDays(days));
    }

    public static string Hash(string refreshToken) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(refreshToken)));
}

/// <summary>Generates system-issued passwords that satisfy the password policy.</summary>
public static class PasswordGenerator
{
    private const string Upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private const string Lower = "abcdefghijkmnpqrstuvwxyz";
    private const string Digits = "23456789";
    private const string All = Upper + Lower + Digits;

    public static string Generate(int length = 14)
    {
        var chars = new char[length];
        chars[0] = Upper[RandomNumberGenerator.GetInt32(Upper.Length)];
        chars[1] = Lower[RandomNumberGenerator.GetInt32(Lower.Length)];
        chars[2] = Digits[RandomNumberGenerator.GetInt32(Digits.Length)];
        for (var i = 3; i < length; i++)
            chars[i] = All[RandomNumberGenerator.GetInt32(All.Length)];
        RandomNumberGenerator.Shuffle(chars.AsSpan());
        return new string(chars);
    }
}
