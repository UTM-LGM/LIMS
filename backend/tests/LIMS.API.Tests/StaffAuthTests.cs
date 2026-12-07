using System.Net;
using System.Net.Http.Json;
using LIMS.Application.Auth;
using LIMS.Application.Staff;
using LIMS.Domain.Identity;

namespace LIMS.API.Tests;

public class StaffAuthTests(LimsApiFactory factory) : IClassFixture<LimsApiFactory>
{
    private readonly TestApi _api = new(factory);

    [Fact]
    public async Task New_staff_logs_in_with_emailed_password_and_must_change_it()
    {
        var (staff, temp) = await _api.CreateStaffAsync([RoleNames.Admin], unitIds: [1, 3]);

        var login = await _api.StaffLoginAsync(staff.Email, temp);
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var auth = await login.Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);

        Assert.True(auth!.MustChangePassword);
        Assert.Equal(UserType.Staff, auth.User.UserType);
        Assert.Equal([RoleNames.Admin], auth.User.Roles);
        Assert.Equal(["G-TACR", "UKJK"], auth.User.Units.Select(u => u.Code));
    }

    [Fact]
    public async Task Staff_can_log_in_with_staff_id()
    {
        var staffId = $"S{Random.Shared.Next(100000, 999999)}";
        var (_, temp) = await _api.CreateStaffAsync([RoleNames.Operator], staffId: staffId);

        Assert.Equal(HttpStatusCode.OK, (await _api.StaffLoginAsync(staffId, temp)).StatusCode);
    }

    [Fact]
    public async Task Customers_and_staff_cannot_use_each_others_login()
    {
        var (customerEmail, _) = await _api.NewVerifiedCustomerAsync();
        var (staff, temp) = await _api.CreateStaffAsync([RoleNames.Admin]);

        Assert.Equal("invalid_credentials", (await TestApi.ProblemAsync(await _api.StaffLoginAsync(customerEmail, TestApi.StrongPassword))).Code);
        Assert.Equal("invalid_credentials", (await TestApi.ProblemAsync(await _api.LoginAsync(staff.Email, temp))).Code);
    }

    [Fact]
    public async Task Pending_password_change_blocks_other_endpoints_until_changed()
    {
        var (staff, temp) = await _api.CreateStaffAsync([RoleNames.SystemManager]);
        var auth = await (await _api.StaffLoginAsync(staff.Email, temp)).Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);

        var blocked = await _api.SendAsync(HttpMethod.Get, "/api/v1/admin/staff", auth!.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, blocked.StatusCode);

        var changed = await (await _api.ChangePasswordAsync(auth.AccessToken, temp, TestApi.StrongPassword))
            .Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);
        var allowed = await _api.SendAsync(HttpMethod.Get, "/api/v1/admin/staff", changed!.AccessToken);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
    }

    [Fact]
    public async Task System_manager_creates_lists_and_updates_staff()
    {
        var (_, sm) = await _api.SignedInSystemManagerAsync();
        var email = TestApi.NewEmail("LGM.GOV.MY");

        var created = await _api.SendAsync(HttpMethod.Post, "/api/v1/admin/staff", sm.AccessToken,
            new CreateStaffRequest(email, "Nur", "Hidayah", null, [RoleNames.Supervisor], [2]));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var dto = await created.Content.ReadFromJsonAsync<StaffDto>(TestApi.Json);
        Assert.Equal(["UPKS"], dto!.Units.Select(u => u.Code));
        Assert.True(dto.MustChangePassword);
        Assert.Equal(1, factory.Emails.CountTo(email));

        var list = await (await _api.SendAsync(HttpMethod.Get, "/api/v1/admin/staff", sm.AccessToken))
            .Content.ReadFromJsonAsync<List<StaffDto>>(TestApi.Json);
        Assert.Contains(list!, s => s.Id == dto.Id);

        var updated = await _api.SendAsync(HttpMethod.Put, $"/api/v1/admin/staff/{dto.Id}", sm.AccessToken,
            new UpdateStaffRequest("Nur", "Hidayah", [RoleNames.Supervisor, RoleNames.Signatory], [2, 4], true));
        var updatedDto = await updated.Content.ReadFromJsonAsync<StaffDto>(TestApi.Json);
        Assert.Equal([RoleNames.Signatory, RoleNames.Supervisor], updatedDto!.Roles);
        Assert.Equal(["UKTP", "UPKS"], updatedDto.Units.Select(u => u.Code));

        // Same units again must not fail (no duplicate tracking).
        var again = await _api.SendAsync(HttpMethod.Put, $"/api/v1/admin/staff/{dto.Id}", sm.AccessToken,
            new UpdateStaffRequest("Nur", "Hidayah", [RoleNames.Supervisor], [2, 4], true));
        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
    }

    [Fact]
    public async Task Deactivated_staff_cannot_log_in_and_sessions_end()
    {
        var (_, sm) = await _api.SignedInSystemManagerAsync();
        var (staff, temp) = await _api.CreateStaffAsync([RoleNames.Operator]);
        var session = await (await _api.StaffLoginAsync(staff.Email, temp)).Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);

        var update = await _api.SendAsync(HttpMethod.Put, $"/api/v1/admin/staff/{staff.Id}", sm.AccessToken,
            new UpdateStaffRequest(staff.FirstName, staff.LastName, [RoleNames.Operator], [1], false));
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);

        Assert.Equal("account_inactive", (await TestApi.ProblemAsync(await _api.StaffLoginAsync(staff.Email, temp))).Code);
        var refresh = await _api.Client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshRequest(session!.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }

    [Fact]
    public async Task Staff_email_must_use_an_allowed_domain()
    {
        var (_, sm) = await _api.SignedInSystemManagerAsync();

        var (status, code, _) = await TestApi.ProblemAsync(await _api.SendAsync(HttpMethod.Post, "/api/v1/admin/staff", sm.AccessToken,
            new CreateStaffRequest("someone@gmail.com", "A", "B", null, [RoleNames.Admin], [1])));

        Assert.Equal(400, status);
        Assert.Equal("staff_email_domain_not_allowed", code);
    }

    [Fact]
    public async Task Unknown_unit_and_unknown_role_are_rejected()
    {
        var (_, sm) = await _api.SignedInSystemManagerAsync();

        var unit = await TestApi.ProblemAsync(await _api.SendAsync(HttpMethod.Post, "/api/v1/admin/staff", sm.AccessToken,
            new CreateStaffRequest(TestApi.NewEmail("lgm.gov.my"), "A", "B", null, [RoleNames.Admin], [999])));
        Assert.Equal("unknown_service_unit", unit.Code);

        var role = await TestApi.ProblemAsync(await _api.SendAsync(HttpMethod.Post, "/api/v1/admin/staff", sm.AccessToken,
            new CreateStaffRequest(TestApi.NewEmail("lgm.gov.my"), "A", "B", null, [RoleNames.Customer], [1])));
        Assert.Equal("validation_failed", role.Code);
    }

    [Fact]
    public async Task Duplicate_staff_id_is_rejected()
    {
        var (_, sm) = await _api.SignedInSystemManagerAsync();
        var staffId = $"S{Random.Shared.Next(100000, 999999)}";
        await _api.CreateStaffAsync([RoleNames.Admin], staffId: staffId);

        var (status, code, _) = await TestApi.ProblemAsync(await _api.SendAsync(HttpMethod.Post, "/api/v1/admin/staff", sm.AccessToken,
            new CreateStaffRequest(TestApi.NewEmail("lgm.gov.my"), "A", "B", staffId, [RoleNames.Admin], [1])));

        Assert.Equal(409, status);
        Assert.Equal("staff_id_taken", code);
    }

    [Fact]
    public async Task Staff_admin_endpoints_require_system_manager()
    {
        var (_, customer) = await _api.NewVerifiedCustomerAsync();

        Assert.Equal(HttpStatusCode.Unauthorized, (await _api.SendAsync(HttpMethod.Get, "/api/v1/admin/staff", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await _api.SendAsync(HttpMethod.Get, "/api/v1/admin/staff", customer.AccessToken)).StatusCode);
    }
}

/// <summary>Own fixture: needs to know exactly how many System Managers exist.</summary>
public class LastSystemManagerTests(LimsApiFactory factory) : IClassFixture<LimsApiFactory>
{
    private readonly TestApi _api = new(factory);

    [Fact]
    public async Task The_last_active_system_manager_cannot_be_removed()
    {
        var (sm, auth) = await _api.SignedInSystemManagerAsync();

        var (status, code, _) = await TestApi.ProblemAsync(await _api.SendAsync(HttpMethod.Put, $"/api/v1/admin/staff/{sm.Id}", auth.AccessToken,
            new UpdateStaffRequest(sm.FirstName, sm.LastName, [RoleNames.Admin], [1], true)));

        Assert.Equal(409, status);
        Assert.Equal("last_system_manager", code);
    }
}
