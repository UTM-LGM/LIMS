using LIMS.Application.Auth;
using LIMS.Application.Common;

namespace LIMS.Application.Staff;

/// <summary>Creates an MRB staff account (System Manager, URS §4 "Modify MRB user login").</summary>
public sealed record CreateStaffRequest(
    string Email,
    string FirstName,
    string LastName,
    string? StaffId,
    IReadOnlyList<string> Roles,
    IReadOnlyList<int> UnitIds);

public sealed record UpdateStaffRequest(
    string FirstName,
    string LastName,
    IReadOnlyList<string> Roles,
    IReadOnlyList<int> UnitIds,
    bool IsActive);

public sealed record StaffDto(
    Guid Id,
    string Email,
    string? StaffId,
    string FirstName,
    string LastName,
    IReadOnlyList<string> Roles,
    IReadOnlyList<UnitDto> Units,
    bool IsActive,
    bool MustChangePassword,
    DateTimeOffset? LastLoginAt);

public interface IStaffAdminService
{
    Task<IReadOnlyList<StaffDto>> ListAsync(CancellationToken ct);
    Task<Result<StaffDto>> GetAsync(Guid id, CancellationToken ct);
    Task<Result<StaffDto>> CreateAsync(CreateStaffRequest request, CancellationToken ct);
    Task<Result<StaffDto>> UpdateAsync(Guid id, UpdateStaffRequest request, CancellationToken ct);
}
