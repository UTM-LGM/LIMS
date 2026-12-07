namespace LIMS.Domain.Identity;

/// <summary>System roles (URS 2.1–2.3 and the System Manager module).</summary>
public static class RoleNames
{
    public const string Customer = "Customer";
    public const string Admin = "Admin";
    public const string Operator = "Operator";
    public const string Supervisor = "Supervisor";
    public const string Signatory = "Signatory";
    public const string SystemManager = "SystemManager";

    /// <summary>Roles that can be given to MRB staff accounts.</summary>
    public static readonly IReadOnlyList<string> StaffRoles = [Admin, Operator, Supervisor, Signatory, SystemManager];

    public static readonly IReadOnlyList<string> All = [Customer, .. StaffRoles];
}

public enum UserType
{
    Customer = 1,
    Staff = 2,
}
