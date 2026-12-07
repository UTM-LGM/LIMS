using LIMS.Application.Common;
using LIMS.Domain.Identity;

namespace LIMS.Application.Auth;

// ---- Requests -------------------------------------------------------------------------------

/// <summary>Customer self-registration (URS 4.1.1). Field names match user-portal register form.</summary>
public sealed record RegisterCustomerRequest(
    string FirstName,
    string LastName,
    string Email,
    string Password,
    string CountryIso,
    string DialCode,
    string ContactNumber,
    string Company,
    string AddressLine1,
    string? AddressLine2,
    string Postcode,
    string City,
    string State,
    string? MyLesenId);

public sealed record LoginRequest(string Email, string Password, string? RecaptchaToken, bool RememberMe = false);

/// <summary>Staff login: <c>login</c> is the LGM email or the staff ID.</summary>
public sealed record StaffLoginRequest(string Login, string Password, bool RememberMe = false);

public sealed record RefreshRequest(string RefreshToken);

public sealed record LogoutRequest(string RefreshToken);

public sealed record VerifyEmailRequest(Guid UserId, string Token);

public sealed record EmailOnlyRequest(string Email);

public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword);

// ---- Responses ------------------------------------------------------------------------------

public sealed record RegisterCustomerResponse(Guid UserId, string Email, bool VerificationEmailSent);

public sealed record AuthResponse(
    string AccessToken,
    DateTimeOffset AccessTokenExpiresAt,
    string RefreshToken,
    DateTimeOffset RefreshTokenExpiresAt,
    bool MustChangePassword,
    MeResponse User);

public sealed record UnitDto(int Id, string Code, string Name);

public sealed record CustomerProfileDto(
    string? MyLesenId,
    string Company,
    string AddressLine1,
    string? AddressLine2,
    string Postcode,
    string City,
    string State,
    string CountryIso,
    string DialCode,
    string ContactNumber);

public sealed record MeResponse(
    Guid Id,
    string UserName,
    string Email,
    string FirstName,
    string LastName,
    UserType UserType,
    IReadOnlyList<string> Roles,
    IReadOnlyList<UnitDto> Units,
    bool MustChangePassword,
    bool IsOverseas,
    CustomerProfileDto? Profile);

// ---- Service --------------------------------------------------------------------------------

/// <param name="IpAddress">Caller IP (for reCAPTCHA).</param>
/// <param name="ApiBaseUrl">Public base URL of this API, used to build links in emails.</param>
public sealed record ClientInfo(string? IpAddress, string ApiBaseUrl);

public interface IAuthService
{
    Task<Result<RegisterCustomerResponse>> RegisterCustomerAsync(RegisterCustomerRequest request, ClientInfo client, CancellationToken ct);
    Task<Result> VerifyEmailAsync(VerifyEmailRequest request, CancellationToken ct);
    Task ResendVerificationAsync(string email, ClientInfo client, CancellationToken ct);
    Task<Result<AuthResponse>> LoginCustomerAsync(LoginRequest request, ClientInfo client, CancellationToken ct);
    Task<Result<AuthResponse>> LoginStaffAsync(StaffLoginRequest request, CancellationToken ct);
    Task<Result<AuthResponse>> RefreshAsync(string refreshToken, CancellationToken ct);
    Task LogoutAsync(string refreshToken, CancellationToken ct);
    Task ForgotPasswordAsync(string email, CancellationToken ct);
    /// <summary>Changes the password, signs out every other session and returns fresh tokens.</summary>
    Task<Result<AuthResponse>> ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken ct);
    Task<Result<MeResponse>> GetMeAsync(Guid userId, CancellationToken ct);
}
