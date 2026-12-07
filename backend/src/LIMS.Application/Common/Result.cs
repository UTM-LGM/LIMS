namespace LIMS.Application.Common;

/// <summary>Kinds of failure, mapped to HTTP status codes by the API.</summary>
public enum ErrorKind
{
    Validation,     // 400
    Unauthorized,   // 401
    Forbidden,      // 403
    NotFound,       // 404
    Conflict,       // 409
    Locked,         // 423
}

/// <summary>
/// A failure with a stable machine-readable <see cref="Code"/> that the frontend can switch on.
/// All codes are listed in docs/sharedContract.md.
/// </summary>
public sealed record Error(ErrorKind Kind, string Code, string Message, IReadOnlyDictionary<string, string[]>? Fields = null)
{
    public static Error Validation(IReadOnlyDictionary<string, string[]> fields) =>
        new(ErrorKind.Validation, ErrorCodes.ValidationFailed, "One or more fields are invalid.", fields);
}

public class Result
{
    protected Result(Error? error) => Error = error;

    public Error? Error { get; }
    public bool IsSuccess => Error is null;

    public static Result Success() => new(null);
    public static Result Failure(Error error) => new(error);

    public static implicit operator Result(Error error) => Failure(error);
}

public sealed class Result<T> : Result
{
    private readonly T? _value;

    private Result(T value) : base(null) => _value = value;
    private Result(Error error) : base(error) { }

    public T Value => IsSuccess ? _value! : throw new InvalidOperationException("No value on a failed result.");

    public static Result<T> Success(T value) => new(value);
    public static new Result<T> Failure(Error error) => new(error);

    public static implicit operator Result<T>(T value) => Success(value);
    public static implicit operator Result<T>(Error error) => Failure(error);
}

public static class ErrorCodes
{
    public const string ValidationFailed = "validation_failed";
    public const string InvalidCredentials = "invalid_credentials";
    public const string EmailNotVerified = "email_not_verified";
    public const string AccountLocked = "account_locked";
    public const string AccountInactive = "account_inactive";
    public const string CaptchaFailed = "captcha_failed";
    public const string EmailAlreadyRegistered = "email_already_registered";
    public const string InvalidVerificationToken = "invalid_verification_token";
    public const string InvalidRefreshToken = "invalid_refresh_token";
    public const string PasswordChangeRequired = "password_change_required";
    public const string PasswordRejected = "password_rejected";
    public const string StaffEmailDomainNotAllowed = "staff_email_domain_not_allowed";
    public const string UnknownServiceUnit = "unknown_service_unit";
    public const string StaffIdTaken = "staff_id_taken";
    public const string LastSystemManager = "last_system_manager";
    public const string NotFound = "not_found";
}
