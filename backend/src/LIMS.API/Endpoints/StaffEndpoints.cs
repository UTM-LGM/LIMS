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

    public static RouteGroupBuilder MapMyLesenEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/mylesen/{myLesenId}", async (string myLesenId, IMyLesenClient client, CancellationToken ct) =>
                await client.FindAsync(myLesenId, ct) is { } record
                    ? Results.Ok(record)
                    : TypedResults.Problem(detail: "No MyLesen record found for this ID.", statusCode: StatusCodes.Status404NotFound,
                        extensions: new Dictionary<string, object?> { ["code"] = "mylesen_not_found" }))
            .WithTags("Integrations")
            .RequireRateLimiting(AuthEndpoints.RateLimitPolicy)
            .WithSummary("Look up a customer in MyLesen to pre-fill registration (stub data until access is granted)")
            .Produces<MyLesenRecord>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        return api;
    }
}
