using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using LIMS.API.Endpoints;
using LIMS.API.Infrastructure;
using LIMS.Application;
using LIMS.Application.Abstractions;
using LIMS.Application.Common;
using LIMS.Domain.Identity;
using LIMS.Infrastructure;
using LIMS.Infrastructure.Identity;
using LIMS.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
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
    builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
    builder.Services.AddOpenApi(o => o.AddDocumentTransformer((document, _, _) =>
    {
        document.Info.Title = "LIMS / SPTB API";
        document.Components ??= new OpenApiComponents();
        document.Components.SecuritySchemes["Bearer"] = new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            BearerFormat = "JWT",
            Description = "Access token from POST /api/v1/auth/login or /api/v1/auth/staff/login",
        };
        return Task.CompletedTask;
    }));

    builder.Services.AddHttpContextAccessor();
    builder.Services.AddScoped<ICurrentUser, HttpCurrentUser>();
    builder.Services.AddApplication();
    builder.Services.AddInfrastructure(builder.Configuration, builder.Environment);

    // The API is reached through a tunnel in development (and a reverse proxy in production):
    // honour X-Forwarded-For / X-Forwarded-Proto so client IPs and https links are correct.
    builder.Services.Configure<ForwardedHeadersOptions>(o =>
    {
        o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        if (builder.Environment.IsDevelopment())
        {
            o.KnownNetworks.Clear();
            o.KnownProxies.Clear();
        }
    });

    var authOptions = builder.Configuration.GetSection(AuthOptions.Section).Get<AuthOptions>() ?? new AuthOptions();
    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddJwtBearer();
    builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
        .Configure<JwtSigningKey>((o, signingKey) =>
        {
            o.MapInboundClaims = false;
            o.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = authOptions.Jwt.Issuer,
                ValidAudience = authOptions.Jwt.Audience,
                IssuerSigningKey = signingKey.Key,
                NameClaimType = LimsClaims.Name,
                RoleClaimType = LimsClaims.Role,
                ClockSkew = TimeSpan.FromSeconds(30),
            };
        });

    builder.Services.AddAuthorizationBuilder()
        .SetDefaultPolicy(new AuthorizationPolicyBuilder()
            .RequireAuthenticatedUser()
            .RequireAssertion(c => !c.User.HasClaim(LimsClaims.PasswordChangeRequired, "true"))
            .Build())
        .AddPolicy(AuthorizationPolicies.AllowPendingPasswordChange, p => p.RequireAuthenticatedUser())
        .AddPolicy(AuthorizationPolicies.Customer, p => p.Combine(DefaultPolicy()).RequireRole(RoleNames.Customer))
        .AddPolicy(AuthorizationPolicies.Staff, p => p.Combine(DefaultPolicy()).RequireClaim(LimsClaims.UserType, nameof(UserType.Staff)))
        .AddPolicy(AuthorizationPolicies.SystemManager, p => p.Combine(DefaultPolicy()).RequireRole(RoleNames.SystemManager));

    var authPermitPerMinute = builder.Configuration.GetValue("RateLimiting:AuthPermitPerMinute", 10);
    builder.Services.AddRateLimiter(o =>
    {
        o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        o.AddPolicy(AuthEndpoints.RateLimitPolicy, http => RateLimitPartition.GetFixedWindowLimiter(
            http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = authPermitPerMinute, Window = TimeSpan.FromMinutes(1) }));
        o.OnRejected = async (context, ct) =>
        {
            context.HttpContext.Response.ContentType = "application/problem+json";
            await context.HttpContext.Response.WriteAsJsonAsync(new
            {
                type = "https://tools.ietf.org/html/rfc6585#section-4",
                title = "Too many requests",
                status = 429,
                detail = "Too many attempts. Please wait a minute and try again.",
                code = "rate_limited",
            }, ct);
        };
    });

    var portalOrigins = builder.Configuration.GetSection("Cors:PortalOrigins").Get<string[]>() ?? [];
    builder.Services.AddCors(options => options.AddPolicy(CorsPolicies.Portals, policy => policy
        .WithOrigins(portalOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials()));

    var app = builder.Build();

    app.UseForwardedHeaders();
    app.UseExceptionHandler();
    app.UseStatusCodePages();
    app.UseSerilogRequestLogging();

    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi(); // /openapi/v1.json
        var signingKey = app.Services.GetRequiredService<JwtSigningKey>();
        if (signingKey.IsEphemeral)
            app.Logger.LogWarning("Auth:Jwt:SigningKey not set: using a random key; tokens will not survive a restart");
    }
    else
    {
        app.UseHsts();
        app.UseHttpsRedirection();
    }

    app.UseCors(CorsPolicies.Portals);
    app.UseAuthentication();
    app.UseAuthorization();
    app.UseRateLimiter();

    app.MapHealthChecks("/health");

    var api = app.MapGroup("/api/v1");
    api.MapServiceUnitEndpoints();
    api.MapAuthEndpoints();
    api.MapStaffAdminEndpoints();
    api.MapMyLesenEndpoints();

    if (app.Environment.IsDevelopment())
        await DevDataSeeder.RunAsync(app.Services);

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

static AuthorizationPolicy DefaultPolicy() => new AuthorizationPolicyBuilder()
    .RequireAuthenticatedUser()
    .RequireAssertion(c => !c.User.HasClaim(LimsClaims.PasswordChangeRequired, "true"))
    .Build();

public static class CorsPolicies
{
    public const string Portals = "Portals";
}

// Exposed for WebApplicationFactory in LIMS.API.Tests.
public partial class Program;
