namespace LIMS.Domain.Organisation;

/// <summary>Links a staff user to a service unit. Staff only see and act on records of their units.</summary>
public class StaffUnitAssignment
{
    public Guid UserId { get; set; }
    public int ServiceUnitId { get; set; }
    public ServiceUnit ServiceUnit { get; set; } = default!;
}
