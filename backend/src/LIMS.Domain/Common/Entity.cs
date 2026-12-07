namespace LIMS.Domain.Common;

/// <summary>Base type for all persisted entities.</summary>
public abstract class Entity
{
    public int Id { get; protected set; }
}

/// <summary>Entity whose creation and last change are stamped automatically on save.</summary>
public abstract class AuditableEntity : Entity
{
    public DateTimeOffset CreatedAt { get; set; }
    public string? CreatedBy { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
    public string? UpdatedBy { get; set; }
}
