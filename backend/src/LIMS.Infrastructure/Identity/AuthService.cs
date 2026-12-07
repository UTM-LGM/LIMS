using LIMS.Application.Abstractions;
using LIMS.Application.Auth;
using LIMS.Application.Common;
using LIMS.Domain.Customers;
using LIMS.Domain.Identity;
using LIMS.Infrastructure.Email;
using LIMS.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace LIMS.Infrastructure.Identity;

public sealed class AuthService(
    LimsDbContext db,
    UserManager<AppUser> users,
    TokenService tokens,
    IEmailSender email,
    IRecaptchaVerifier recaptcha,
    IOptions<AuthOptions> authOptions,
    IOptions<AppUrlOptions> urlOptions,
    TimeProvider clock,
    ILogger<AuthService> logger) : IAuthService
{
    private readonly AuthOptions _auth = authOptions.Value;
    private readonly AppUrlOptions _urls = urlOptions.Value;

    // ---- Registration & email verification ---------------------------------------------------

    public async Task<Result<RegisterCustomerResponse>> RegisterCustomerAsync(
        RegisterCustomerRequest request, ClientInfo client, CancellationToken ct)
    {
        var emailAddress = request.Email.Trim();
        if (await users.FindByEmailAsync(emailAddress) is not null)
            return new Error(ErrorKind.Conflict, ErrorCodes.EmailAlreadyRegistered, "This email address is already registered.");

        var user = new AppUser
        {
            UserName = emailAddress,
            Email = emailAddress,
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            UserType = UserType.Customer,
            CreatedAt = clock.GetUtcNow(),
        };

        Error? failure = null;
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            failure = null;
            db.ChangeTracker.Clear();
            await using var tx = await db.Database.BeginTransactionAsync(ct);

            var created = await users.CreateAsync(user, request.Password);
            if (!created.Succeeded)
            {
                failure = MapIdentityErrors(created, "password");
                return;
            }

            await users.AddToRoleAsync(user, RoleNames.Customer);
            db.CustomerProfiles.Add(new CustomerProfile
            {
                UserId = user.Id,
                MyLesenId = Clean(request.MyLesenId),
                Company = request.Company.Trim(),
                AddressLine1 = request.AddressLine1.Trim(),
                AddressLine2 = Clean(request.AddressLine2),
                Postcode = request.Postcode.Trim(),
                City = request.City.Trim(),
                State = request.State.Trim(),
                CountryIso = request.CountryIso.Trim().ToUpperInvariant(),
                DialCode = request.DialCode.Trim(),
                ContactNumber = request.ContactNumber.Trim(),
            });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });

        if (failure is not null)
            return failure;

        var sent = await TrySendAsync(await BuildVerificationEmailAsync(user, client.ApiBaseUrl), ct);
        return new RegisterCustomerResponse(user.Id, emailAddress, sent);
    }

    public async Task<Result> VerifyEmailAsync(VerifyEmailRequest request, CancellationToken ct)
    {
        var invalid = new Error(ErrorKind.Validation, ErrorCodes.InvalidVerificationToken,
            "The verification link is invalid or has expired.");

        var user = await users.FindByIdAsync(request.UserId.ToString());
        if (user is null)
            return invalid;
        if (user.EmailConfirmed)
            return Result.Success();

        var confirmed = await users.ConfirmEmailAsync(user, request.Token);
        return confirmed.Succeeded ? Result.Success() : invalid;
    }

    public async Task ResendVerificationAsync(string emailAddress, ClientInfo client, CancellationToken ct)
    {
        var user = await users.FindByEmailAsync(emailAddress.Trim());
        if (user is { UserType: UserType.Customer, EmailConfirmed: false, IsActive: true })
            await TrySendAsync(await BuildVerificationEmailAsync(user, client.ApiBaseUrl), ct);
    }

    private async Task<EmailMessage> BuildVerificationEmailAsync(AppUser user, string apiBaseUrl)
    {
        var token = await users.GenerateEmailConfirmationTokenAsync(user);
        var url = QueryHelpers.AddQueryString($"{apiBaseUrl.TrimEnd('/')}/api/v1/auth/verify-email",
            new Dictionary<string, string?> { ["userId"] = user.Id.ToString(), ["token"] = token });
        return EmailTemplates.VerifyEmail(user.Email!, user.FirstName, url);
    }

    // ---- Login, refresh, logout --------------------------------------------------------------

    public async Task<Result<AuthResponse>> LoginCustomerAsync(LoginRequest request, ClientInfo client, CancellationToken ct)
    {
        if (!await recaptcha.VerifyAsync(request.RecaptchaToken, client.IpAddress, ct))
            return new Error(ErrorKind.Validation, ErrorCodes.CaptchaFailed, "CAPTCHA verification failed. Please try again.");

        var user = await users.FindByEmailAsync(request.Email.Trim());
        if (user is not { UserType: UserType.Customer })
            return InvalidCredentials();

        var checkedIn = await CheckCredentialsAsync(user, request.Password);
        if (!checkedIn.IsSuccess)
            return checkedIn.Error!;

        // Checked after the password so the verification state is only revealed to the account owner.
        if (!user.EmailConfirmed)
            return new Error(ErrorKind.Forbidden, ErrorCodes.EmailNotVerified,
                "Please verify your email address before signing in.");

        return await IssueTokensAsync(user, request.RememberMe, ct);
    }

    public async Task<Result<AuthResponse>> LoginStaffAsync(StaffLoginRequest request, CancellationToken ct)
    {
        var login = request.Login.Trim();
        var user = login.Contains('@') ? await users.FindByEmailAsync(login) : await users.FindByNameAsync(login);
        if (user is not { UserType: UserType.Staff })
            return InvalidCredentials();

        var checkedIn = await CheckCredentialsAsync(user, request.Password);
        if (!checkedIn.IsSuccess)
            return checkedIn.Error!;

        return await IssueTokensAsync(user, request.RememberMe, ct);
    }

    public async Task<Result<AuthResponse>> RefreshAsync(string refreshToken, CancellationToken ct)
    {
        var invalid = new Error(ErrorKind.Unauthorized, ErrorCodes.InvalidRefreshToken, "Session expired. Please sign in again.");
        var now = clock.GetUtcNow();
        var hash = TokenService.Hash(refreshToken);

        var stored = await db.RefreshTokens.SingleOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (stored is null)
            return invalid;

        if (stored.RevokedAt is not null)
        {
            var withinGrace = stored.ReplacedByTokenHash is not null
                              && now - stored.RevokedAt.Value <= TimeSpan.FromSeconds(_auth.RefreshReuseGraceSeconds);
            if (!withinGrace)
            {
                // A rotated token was replayed: treat as theft and end every session of this user.
                if (stored.ReplacedByTokenHash is not null)
                {
                    logger.LogWarning("Refresh token reuse detected for user {UserId}; revoking all sessions", stored.UserId);
                    await RevokeAllAsync(stored.UserId, ct);
                }
                return invalid;
            }
        }
        else if (stored.ExpiresAt <= now)
        {
            return invalid;
        }

        var user = await users.FindByIdAsync(stored.UserId.ToString());
        if (user is null || !user.IsActive || await users.IsLockedOutAsync(user))
            return invalid;

        if (stored.RevokedAt is null)
            stored.RevokedAt = now;
        var response = await IssueTokensAsync(user, stored.RememberMe, ct, replacing: stored);
        return response;
    }

    public async Task LogoutAsync(string refreshToken, CancellationToken ct)
    {
        var hash = TokenService.Hash(refreshToken);
        var stored = await db.RefreshTokens.SingleOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (stored is { RevokedAt: null })
        {
            stored.RevokedAt = clock.GetUtcNow();
            await db.SaveChangesAsync(ct);
        }
    }

    // ---- Passwords ---------------------------------------------------------------------------

    public async Task ForgotPasswordAsync(string emailAddress, CancellationToken ct)
    {
        var user = await users.FindByEmailAsync(emailAddress.Trim());
        if (user is null || !user.IsActive || (user.UserType == UserType.Customer && !user.EmailConfirmed))
            return; // same response either way: no account enumeration

        var password = PasswordGenerator.Generate();
        user.TemporaryPasswordHash = users.PasswordHasher.HashPassword(user, password);
        user.TemporaryPasswordExpiresAt = clock.GetUtcNow().AddMinutes(_auth.TemporaryPasswordMinutes);
        await users.UpdateAsync(user);

        await TrySendAsync(EmailTemplates.TemporaryPassword(user.Email!, user.FirstName, password,
            _auth.TemporaryPasswordMinutes, LoginUrl(user)), ct);
    }

    public async Task<Result<AuthResponse>> ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken ct)
    {
        var user = await users.FindByIdAsync(userId.ToString());
        if (user is null || !user.IsActive)
            return InvalidCredentials();

        var changed = await users.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!changed.Succeeded)
        {
            if (changed.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.PasswordMismatch)))
                return Error.Validation(new Dictionary<string, string[]>
                {
                    ["currentPassword"] = ["Current password is incorrect."],
                });
            return MapIdentityErrors(changed, "newPassword");
        }

        user.MustChangePassword = false;
        user.TemporaryPasswordHash = null;
        user.TemporaryPasswordExpiresAt = null;
        await users.UpdateAsync(user);
        await RevokeAllAsync(user.Id, ct);

        return await IssueTokensAsync(user, rememberMe: false, ct);
    }

    // ---- Me ----------------------------------------------------------------------------------

    public async Task<Result<MeResponse>> GetMeAsync(Guid userId, CancellationToken ct)
    {
        var user = await users.FindByIdAsync(userId.ToString());
        if (user is null)
            return new Error(ErrorKind.NotFound, ErrorCodes.NotFound, "User not found.");
        return await BuildMeAsync(user, ct);
    }

    internal async Task<MeResponse> BuildMeAsync(AppUser user, CancellationToken ct)
    {
        var roles = (await users.GetRolesAsync(user)).Order().ToList();
        var units = await db.StaffUnitAssignments
            .Where(a => a.UserId == user.Id)
            .OrderBy(a => a.ServiceUnit.Code)
            .Select(a => new UnitDto(a.ServiceUnit.Id, a.ServiceUnit.Code, a.ServiceUnit.Name))
            .ToListAsync(ct);
        var profile = await db.CustomerProfiles.AsNoTracking().SingleOrDefaultAsync(p => p.UserId == user.Id, ct);

        return new MeResponse(
            user.Id,
            user.UserName!,
            user.Email!,
            user.FirstName,
            user.LastName,
            user.UserType,
            roles,
            units,
            user.MustChangePassword,
            profile?.IsOverseas ?? false,
            profile is null
                ? null
                : new CustomerProfileDto(profile.MyLesenId, profile.Company, profile.AddressLine1, profile.AddressLine2,
                    profile.Postcode, profile.City, profile.State, profile.CountryIso, profile.DialCode, profile.ContactNumber));
    }

    // ---- Helpers -----------------------------------------------------------------------------

    /// <summary>Lockout, active flag, password and (if issued) the temporary password.</summary>
    private async Task<Result> CheckCredentialsAsync(AppUser user, string password)
    {
        if (await users.IsLockedOutAsync(user))
            return Locked(user);
        if (!user.IsActive)
            return new Error(ErrorKind.Forbidden, ErrorCodes.AccountInactive, "This account has been deactivated.");

        if (await users.CheckPasswordAsync(user, password))
        {
            await users.ResetAccessFailedCountAsync(user);
            return Result.Success();
        }

        if (IsValidTemporaryPassword(user, password))
        {
            // The temporary password becomes the password; the user must replace it straight away.
            user.PasswordHash = user.TemporaryPasswordHash;
            user.TemporaryPasswordHash = null;
            user.TemporaryPasswordExpiresAt = null;
            user.MustChangePassword = true;
            await users.UpdateSecurityStampAsync(user); // also saves the user
            await users.ResetAccessFailedCountAsync(user);
            return Result.Success();
        }

        await users.AccessFailedAsync(user);
        return await users.IsLockedOutAsync(user) ? Locked(user) : InvalidCredentials();
    }

    private bool IsValidTemporaryPassword(AppUser user, string password) =>
        user.TemporaryPasswordHash is not null
        && user.TemporaryPasswordExpiresAt > clock.GetUtcNow()
        && users.PasswordHasher.VerifyHashedPassword(user, user.TemporaryPasswordHash, password)
            != PasswordVerificationResult.Failed;

    private async Task<AuthResponse> IssueTokensAsync(AppUser user, bool rememberMe, CancellationToken ct, RefreshToken? replacing = null)
    {
        var me = await BuildMeAsync(user, ct);
        var access = tokens.CreateAccessToken(user, me.Roles, me.Units.Select(u => u.Id));
        var refresh = tokens.CreateRefreshToken(rememberMe);
        var now = clock.GetUtcNow();

        db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = refresh.Hash,
            CreatedAt = now,
            ExpiresAt = refresh.ExpiresAt,
            RememberMe = rememberMe,
        });
        if (replacing is not null)
            replacing.ReplacedByTokenHash = refresh.Hash;

        if (replacing is null)
            user.LastLoginAt = now;
        await db.SaveChangesAsync(ct);

        return new AuthResponse(access.Token, access.ExpiresAt, refresh.Token, refresh.ExpiresAt, user.MustChangePassword, me);
    }

    internal async Task RevokeAllAsync(Guid userId, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var active = await db.RefreshTokens.Where(t => t.UserId == userId && t.RevokedAt == null).ToListAsync(ct);
        foreach (var token in active)
            token.RevokedAt = now;
        await db.SaveChangesAsync(ct);
    }

    private async Task<bool> TrySendAsync(EmailMessage message, CancellationToken ct)
    {
        try
        {
            await email.SendAsync(message, ct);
            return true;
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send email \"{Subject}\" to {To}", message.Subject, message.To);
            return false;
        }
    }

    private string LoginUrl(AppUser user) => user.UserType == UserType.Customer
        ? $"{_urls.UserPortalUrl.TrimEnd('/')}/login"
        : $"{_urls.AdminPortalUrl.TrimEnd('/')}/login";

    private static Error InvalidCredentials() =>
        new(ErrorKind.Unauthorized, ErrorCodes.InvalidCredentials, "Incorrect email or password.");

    private static Error Locked(AppUser user) =>
        new(ErrorKind.Locked, ErrorCodes.AccountLocked,
            $"Too many failed attempts. Try again after {user.LockoutEnd:yyyy-MM-dd HH:mm} UTC.");

    internal static Error MapIdentityErrors(IdentityResult result, string passwordField)
    {
        if (result.Errors.Any(e => e.Code is nameof(IdentityErrorDescriber.DuplicateEmail) or nameof(IdentityErrorDescriber.DuplicateUserName)))
            return new Error(ErrorKind.Conflict, ErrorCodes.EmailAlreadyRegistered, "This email address is already registered.");

        var passwordErrors = result.Errors.Where(e => e.Code.StartsWith("Password", StringComparison.Ordinal)).Select(e => e.Description).ToArray();
        if (passwordErrors.Length > 0)
            return new Error(ErrorKind.Validation, ErrorCodes.PasswordRejected, "The password does not meet the policy.",
                new Dictionary<string, string[]> { [passwordField] = passwordErrors });

        return Error.Validation(new Dictionary<string, string[]>
        {
            [""] = result.Errors.Select(e => e.Description).ToArray(),
        });
    }

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
