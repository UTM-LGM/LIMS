using LIMS.Domain.Common;

namespace LIMS.Domain.Customers;

/// <summary>Registration details of an external customer (URS 4.1.1). One per customer user account.</summary>
public class CustomerProfile : AuditableEntity
{
    public const string MalaysiaIso = "MY";

    public Guid UserId { get; set; }
    public string? MyLesenId { get; set; }
    public string Company { get; set; } = default!;
    public string AddressLine1 { get; set; } = default!;
    public string? AddressLine2 { get; set; }
    public string Postcode { get; set; } = default!;
    public string City { get; set; } = default!;
    public string State { get; set; } = default!;

    /// <summary>ISO 3166-1 alpha-2, upper case.</summary>
    public string CountryIso { get; set; } = default!;
    public string DialCode { get; set; } = default!;
    public string ContactNumber { get; set; } = default!;

    /// <summary>Overseas customers are quoted in USD with a handling charge (URS 5.1, 5.1.2).</summary>
    public bool IsOverseas => !string.Equals(CountryIso, MalaysiaIso, StringComparison.OrdinalIgnoreCase);
}
