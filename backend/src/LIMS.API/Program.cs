using LIMS.API.Endpoints;
using LIMS.Infrastructure;
using Serilog;

// Startup logger for failures before the host is built; replaced by the configured logger below.
Log.Logger = new LoggerConfiguration().WriteTo.Console().CreateLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);

    builder.Services.AddSerilog((services, config) => config
        .ReadFrom.Configuration(builder.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext());

    builder.Services.AddProblemDetails();
    builder.Services.AddOpenApi();
    builder.Services.AddInfrastructure(builder.Configuration);

    var portalOrigins = builder.Configuration.GetSection("Cors:PortalOrigins").Get<string[]>() ?? [];
    builder.Services.AddCors(options => options.AddPolicy(CorsPolicies.Portals, policy => policy
        .WithOrigins(portalOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials()));

    var app = builder.Build();

    app.UseExceptionHandler();
    app.UseStatusCodePages();
    app.UseSerilogRequestLogging();

    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi(); // /openapi/v1.json
    }
    else
    {
        app.UseHsts();
        app.UseHttpsRedirection();
    }

    app.UseCors(CorsPolicies.Portals);

    app.MapHealthChecks("/health");

    var api = app.MapGroup("/api/v1");
    api.MapServiceUnitEndpoints();

    app.Run();
}
catch (Exception ex) when (ex is not HostAbortedException)
{
    Log.Fatal(ex, "LIMS API terminated unexpectedly");
    throw;
}
finally
{
    Log.CloseAndFlush();
}

public static class CorsPolicies
{
    public const string Portals = "Portals";
}

// Exposed for WebApplicationFactory in LIMS.API.Tests.
public partial class Program;
