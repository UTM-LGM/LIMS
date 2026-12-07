using LIMS.Application.Abstractions;
using LIMS.Application.Auth;
using LIMS.Application.Common;
using LIMS.Application.Staff;
using LIMS.Domain.Identity;
using LIMS.Domain.Organisation;
using LIMS.Infrastructure.Email;
using LIMS.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace LIMS.Infrastructure.Identity;

public sealed class StaffAdminService(
    LimsDbContext db,
    UserManager<AppUser> users,
    AuthService auth,
    IEmailSender email,
    IOptions<AuthOptions> authOptions,
    IOptions<AppUrlOptions> urlOptions,
    TimeProvider clock,
    ILogger<StaffAdminService> logger) : IStaffAdminService
{
    public async Task<IReadOnlyList<StaffDto>> ListAsync(CancellationToken ct)
    {
        var staff = await db.Users.AsNoTracking()
            .Where(u => u.UserType == UserType.Staff)
            .OrderBy(u => u.FirstName).ThenBy(u => u.LastName)
            .ToListAsync(ct);
        var ids = staff.Select(s => s.Id).ToList();

        var roles = await (from ur in db.UserRoles
                           join r in db.Roles on ur.RoleId equals r.Id
                           where ids.Contains(ur.UserId)
                           select new { ur.UserId, r.Name }).ToListAsync(ct);
        var units = await db.StaffUnitAssignments
            .Where(a => ids.Contains(a.UserId))
            .Select(a => new { a.UserId, Unit = new UnitDto(a.ServiceUnit.Id, a.ServiceUnit.Code, a.ServiceUnit.Name) })
            .ToListAsync(ct);

        return staff.Select(u => ToDto(u,
                roles.Where(r => r.UserId == u.Id).Select(r => r.Name!).Order().ToList(),
                units.Where(x => x.UserId == u.Id).Select(x => x.Unit).OrderBy(x => x.Code).ToList()))
            .ToList();
    }

    public async Task<Result<StaffDto>> GetAsync(Guid id, CancellationToken ct)
    {
        var user = await db.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Id == id && u.UserType == UserType.Staff, ct);
        if (user is null)
            return NotFound();
        var me = await auth.BuildMeAsync(user, ct);
        return ToDto(user, me.Roles, me.Units);
    }

    public async Task<Result<StaffDto>> CreateAsync(CreateStaffRequest request, CancellationToken ct)
    {
        var emailAddress = request.Email.Trim();
        var domain = emailAddress[(emailAddress.LastIndexOf('@') + 1)..];
        if (!authOptions.Value.StaffEmailDomains.Contains(domain, StringComparer.OrdinalIgnoreCase))
            return new Error(ErrorKind.Validation, ErrorCodes.StaffEmailDomainNotAllowed,
                $"Staff accounts must use an email address in: {string.Join(", ", authOptions.Value.StaffEmailDomains)}.",
                new Dictionary<string, string[]> { ["email"] = ["Email domain is not allowed for staff accounts."] });

        var unitCheck = await CheckUnitsAsync(request.UnitIds, ct);
        if (unitCheck is not null)
            return unitCheck;

        if (await users.FindByEmailAsync(emailAddress) is not null)
            return new Error(ErrorKind.Conflict, ErrorCodes.EmailAlreadyRegistered, "This email address is already registered.");

        var staffId = string.IsNullOrWhiteSpace(request.StaffId) ? null : request.StaffId.Trim();
        if (staffId is not null && await users.FindByNameAsync(staffId) is not null)
            return new Error(ErrorKind.Conflict, ErrorCodes.StaffIdTaken, "This staff ID is already in use.");

        var user = new AppUser
        {
            UserName = staffId ?? emailAddress,
            Email = emailAddress,
            EmailConfirmed = true,
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            UserType = UserType.Staff,
            MustChangePassword = true,
            CreatedAt = clock.GetUtcNow(),
        };
        var password = PasswordGenerator.Generate();

        Error? failure = null;
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            failure = null;
            db.ChangeTracker.Clear();
            await using var tx = await db.Database.BeginTransactionAsync(ct);

            var created = await users.CreateAsync(user, password);
            if (!created.Succeeded)
            {
                failure = AuthService.MapIdentityErrors(created, "password");
                return;
            }
            await users.AddToRolesAsync(user, request.Roles.Distinct());
            db.StaffUnitAssignments.AddRange(request.UnitIds.Distinct()
                .Select(id => new StaffUnitAssignment { UserId = user.Id, ServiceUnitId = id }));
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });
        if (failure is not null)
            return failure;

        try
        {
            var loginUrl = $"{urlOptions.Value.AdminPortalUrl.TrimEnd('/')}/login";
            await email.SendAsync(EmailTemplates.StaffAccountCreated(emailAddress, user.FirstName, user.UserName!, password, loginUrl), ct);
        }
        catch (Exception ex)
        {
            // The account exists; the System Manager can trigger "forgot password" to issue a new one.
            logger.LogError(ex, "Failed to email credentials to new staff user {Email}", emailAddress);
        }

        return await GetAsync(user.Id, ct);
    }

    public async Task<Result<StaffDto>> UpdateAsync(Guid id, UpdateStaffRequest request, CancellationToken ct)
    {
        var user = await users.FindByIdAsync(id.ToString());
        if (user is not { UserType: UserType.Staff })
            return NotFound();

        var unitCheck = await CheckUnitsAsync(request.UnitIds, ct);
        if (unitCheck is not null)
            return unitCheck;

        var currentRoles = await users.GetRolesAsync(user);
        var newRoles = request.Roles.Distinct().ToList();
        var losesSystemManager = currentRoles.Contains(RoleNames.SystemManager)
                                 && (!newRoles.Contains(RoleNames.SystemManager) || !request.IsActive);
        if (losesSystemManager && await CountActiveSystemManagersAsync(ct) <= 1)
            return new Error(ErrorKind.Conflict, ErrorCodes.LastSystemManager,
                "At least one active System Manager must remain.");

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);

            user.FirstName = request.FirstName.Trim();
            user.LastName = request.LastName.Trim();
            var deactivated = user.IsActive && !request.IsActive;
            user.IsActive = request.IsActive;
            await users.UpdateAsync(user);

            await users.RemoveFromRolesAsync(user, currentRoles.Except(newRoles));
            await users.AddToRolesAsync(user, newRoles.Except(currentRoles));

            var wanted = request.UnitIds.Distinct().ToHashSet();
            var existing = await db.StaffUnitAssignments.Where(a => a.UserId == id).ToListAsync(ct);
            db.StaffUnitAssignments.RemoveRange(existing.Where(a => !wanted.Contains(a.ServiceUnitId)));
            db.StaffUnitAssignments.AddRange(wanted.Except(existing.Select(a => a.ServiceUnitId))
                .Select(unitId => new StaffUnitAssignment { UserId = id, ServiceUnitId = unitId }));
            await db.SaveChangesAsync(ct);

            // Role/unit changes reach the token on next refresh; deactivation ends sessions now.
            if (deactivated)
                await auth.RevokeAllAsync(id, ct);

            await tx.CommitAsync(ct);
        });

        return await GetAsync(id, ct);
    }

    private async Task<int> CountActiveSystemManagersAsync(CancellationToken ct) =>
        await (from u in db.Users
               join ur in db.UserRoles on u.Id equals ur.UserId
               join r in db.Roles on ur.RoleId equals r.Id
               where r.Name == RoleNames.SystemManager && u.IsActive
               select u.Id).Distinct().CountAsync(ct);

    private async Task<Error?> CheckUnitsAsync(IReadOnlyList<int> unitIds, CancellationToken ct)
    {
        var distinct = unitIds.Distinct().ToList();
        var found = await db.ServiceUnits.CountAsync(u => distinct.Contains(u.Id), ct);
        return found == distinct.Count
            ? null
            : new Error(ErrorKind.Validation, ErrorCodes.UnknownServiceUnit, "One or more service units do not exist.",
                new Dictionary<string, string[]> { ["unitIds"] = ["Unknown service unit."] });
    }

    private static StaffDto ToDto(AppUser u, IReadOnlyList<string> roles, IReadOnlyList<UnitDto> units) => new(
        u.Id, u.Email!, u.UserName == u.Email ? null : u.UserName, u.FirstName, u.LastName,
        roles, units, u.IsActive, u.MustChangePassword, u.LastLoginAt);

    private static Error NotFound() => new(ErrorKind.NotFound, ErrorCodes.NotFound, "Staff user not found.");
}
