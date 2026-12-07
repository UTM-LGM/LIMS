using LIMS.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace LIMS.API.Endpoints;

public sealed record ServiceUnitDto(int Id, string Code, string Name);

public static class ServiceUnitEndpoints
{
    public static RouteGroupBuilder MapServiceUnitEndpoints(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/units").WithTags("Service units");

        group.MapGet("/", async (LimsDbContext db, CancellationToken ct) =>
                await db.ServiceUnits
                    .AsNoTracking()
                    .Where(u => u.IsActive)
                    .OrderBy(u => u.Code)
                    .Select(u => new ServiceUnitDto(u.Id, u.Code, u.Name))
                    .ToListAsync(ct))
            .WithName("ListServiceUnits")
            .WithSummary("Active BKPT service units");

        return group;
    }
}
