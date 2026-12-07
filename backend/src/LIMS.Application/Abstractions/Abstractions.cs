namespace LIMS.Application.Abstractions;

/// <summary>The authenticated caller of the current request, if any.</summary>
public interface ICurrentUser
{
    Guid? UserId { get; }
    bool IsAuthenticated { get; }
    bool IsInRole(string role);

    /// <summary>Service units the staff user is assigned to (empty for customers).</summary>
    IReadOnlyList<int> UnitIds { get; }
}

public sealed record EmailMessage(string To, string Subject, string HtmlBody, string? TextBody = null);

public interface IEmailSender
{
    Task SendAsync(EmailMessage message, CancellationToken ct = default);
}

public interface IRecaptchaVerifier
{
    Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct = default);
}

/// <summary>Customer details held by MyLesen (URS 4.1.1 auto-fill). Fields mirror the register form.</summary>
public sealed record MyLesenRecord(
    string MyLesenId,
    string FirstName,
    string LastName,
    string Email,
    string Company,
    string AddressLine1,
    string? AddressLine2,
    string Postcode,
    string City,
    string State,
    string CountryIso,
    string DialCode,
    string ContactNumber);

public interface IMyLesenClient
{
    Task<MyLesenRecord?> FindAsync(string myLesenId, CancellationToken ct = default);
}
