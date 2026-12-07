using LIMS.Application.Staff;
using LIMS.Domain.Identity;
using LIMS.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace LIMS.Infrastructure.Persistence;

/// <summary>Development start-up: apply migrations and make sure a System Manager can sign in.</summary>
public static class DevDataSeeder
{
    public static async Task RunAsync(IServiceProvider services, CancellationToken ct = default)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var options = sp.GetRequiredService<IOptions<SeedOptions>>().Value;
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(DevDataSeeder));

        if (options.MigrateOnStartup)
        {
            await sp.GetRequiredService<LimsDbContext>().Database.MigrateAsync(ct);
            logger.LogInformation("Database migrations applied");
        }

        if (string.IsNullOrWhiteSpace(options.SystemManagerEmail))
            return;

        var users = sp.GetRequiredService<UserManager<AppUser>>();
        if (await users.FindByEmailAsync(options.SystemManagerEmail) is not null)
            return;

        var db = sp.GetRequiredService<LimsDbContext>();
        var allUnits = await db.ServiceUnits.Select(u => u.Id).ToListAsync(ct);
        var created = await sp.GetRequiredService<IStaffAdminService>().CreateAsync(new CreateStaffRequest(
            options.SystemManagerEmail, "System", "Manager", null,
            [RoleNames.SystemManager, RoleNames.Admin], allUnits), ct);

        if (created.IsSuccess)
            logger.LogWarning("Seeded System Manager {Email}; the password was emailed (see the dev-mail folder)",
                options.SystemManagerEmail);
        else
            logger.LogError("Could not seed System Manager: {Code} {Message}", created.Error!.Code, created.Error.Message);
    }
}
