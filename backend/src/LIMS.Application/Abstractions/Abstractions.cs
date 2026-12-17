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

/// <summary>
/// Company details held by MyLesen (URS 4.1.1 auto-fill), used to pre-fill the company part of the register form.
/// MyLesen gives the address as one string; <see cref="FullAddress"/> keeps it as received and the other address
/// fields are a best-effort split of it, so the customer should still be able to edit them.
/// </summary>
public sealed record MyLesenRecord(
    string MyLesenId,
    string Company,
    string AddressLine1,
    string? AddressLine2,
    string Postcode,
    string City,
    string State,
    string CountryIso,
    string FullAddress);

/// <summary>MyLesen could not be reached or answered with an error (not a missing licence).</summary>
public sealed class MyLesenUnavailableException(string message, Exception? inner = null) : Exception(message, inner);

public interface IMyLesenClient
{
    /// <summary>Returns the licence holder, or null when MyLesen has no such licence.</summary>
    /// <exception cref="MyLesenUnavailableException">MyLesen is down, timed out or returned an error.</exception>
    Task<MyLesenRecord?> FindAsync(string myLesenId, CancellationToken ct = default);
}
