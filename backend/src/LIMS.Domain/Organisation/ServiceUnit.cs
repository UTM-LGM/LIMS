using LIMS.Domain.Common;

namespace LIMS.Domain.Organisation;

/// <summary>A BKPT service-providing unit (URS 1.2, 3.1.1), e.g. G-TACR, UPKS, UKJK, UKTP.</summary>
public class ServiceUnit : AuditableEntity
{
    public const int CodeMaxLength = 20;
    public const int NameMaxLength = 200;

    private ServiceUnit() { } // EF Core

    public ServiceUnit(string code, string name)
    {
        Rename(name);
        if (string.IsNullOrWhiteSpace(code))
            throw new ArgumentException("Unit code is required.", nameof(code));
        code = code.Trim().ToUpperInvariant();
        if (code.Length > CodeMaxLength)
            throw new ArgumentException($"Unit code must be at most {CodeMaxLength} characters.", nameof(code));
        Code = code;
        IsActive = true;
    }

    public string Code { get; private set; } = default!;
    public string Name { get; private set; } = default!;
    public bool IsActive { get; private set; }

    public void Rename(string name)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Unit name is required.", nameof(name));
        name = name.Trim();
        if (name.Length > NameMaxLength)
            throw new ArgumentException($"Unit name must be at most {NameMaxLength} characters.", nameof(name));
        Name = name;
    }

    public void Deactivate() => IsActive = false;
    public void Activate() => IsActive = true;
}
