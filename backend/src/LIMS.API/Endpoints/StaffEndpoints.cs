using LIMS.API.Infrastructure;
using LIMS.Application.Abstractions;
using LIMS.Application.Staff;

namespace LIMS.API.Endpoints;

public static class StaffEndpoints
{
    public static RouteGroupBuilder MapStaffAdminEndpoints(this RouteGroupBuilder api)
    {
        var staff = api.MapGroup("/admin/staff")
            .WithTags("System Manager - Staff")
            .RequireAuthorization(AuthorizationPolicies.SystemManager);

        staff.MapGet("/", async (IStaffAdminService service, CancellationToken ct) => Results.Ok(await service.ListAsync(ct)))
            .WithSummary("List staff accounts")
            .Produces<IReadOnlyList<StaffDto>>();

        staff.MapGet("/{id:guid}", async (Guid id, IStaffAdminService service, CancellationToken ct) =>
                (await service.GetAsync(id, ct)).ToHttp())
            .WithSummary("Get a staff account")
            .Produces<StaffDto>();

        staff.MapPost("/", async (CreateStaffRequest request, IStaffAdminService service, CancellationToken ct) =>
            {
                var result = await service.CreateAsync(request, ct);
                return result.IsSuccess
                    ? Results.Created($"/api/v1/admin/staff/{result.Value.Id}", result.Value)
                    : result.Error!.ToProblem();
            })
            .Validate<CreateStaffRequest>()
            .WithSummary("Create a staff account; credentials are emailed")
            .Produces<StaffDto>(StatusCodes.Status201Created);

        staff.MapPut("/{id:guid}", async (Guid id, UpdateStaffRequest request, IStaffAdminService service, CancellationToken ct) =>
                (await service.UpdateAsync(id, request, ct)).ToHttp())
            .Validate<UpdateStaffRequest>()
            .WithSummary("Update names, roles, units and active flag")
            .Produces<StaffDto>();

        return staff;
    }

    /// <summary>Licence numbers look like <c>U/06/12750</c>: letters, digits, slashes and dashes only.</summary>
    private static readonly System.Text.RegularExpressions.Regex LicenceNoFormat =
        new(@"^[A-Za-z0-9][A-Za-z0-9/-]{0,49}$", System.Text.RegularExpressions.RegexOptions.Compiled);

    public static RouteGroupBuilder MapMyLesenEndpoints(this RouteGroupBuilder api)
    {
        // Catch-all so the licence number's slashes may be sent as-is (/mylesen/U/06/12750) or encoded (U%2F06%2F12750).
        api.MapGet("/mylesen/{**myLesenId}", async (string myLesenId, IMyLesenClient client, CancellationToken ct) =>
            {
                var licenceNo = Uri.UnescapeDataString(myLesenId ?? "").Trim();
                if (!LicenceNoFormat.IsMatch(licenceNo))
                    return NotFound();

                try
                {
                    return await client.FindAsync(licenceNo, ct) is { } record ? Results.Ok(record) : NotFound();
                }
                catch (MyLesenUnavailableException)
                {
                    return TypedResults.Problem(detail: "MyLesen is not available right now. Enter the company details manually.",
                        statusCode: StatusCodes.Status503ServiceUnavailable,
                        extensions: new Dictionary<string, object?> { ["code"] = "mylesen_unavailable" });
                }
            })
            .WithTags("Integrations")
            .RequireRateLimiting(AuthEndpoints.RateLimitPolicy)
            .WithSummary("Look up a company in MyLesen by licence number to pre-fill registration")
            .Produces<MyLesenRecord>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return api;

        static IResult NotFound() => TypedResults.Problem(detail: "No MyLesen record found for this licence number.",
            statusCode: StatusCodes.Status404NotFound,
            extensions: new Dictionary<string, object?> { ["code"] = "mylesen_not_found" });
    }
}
