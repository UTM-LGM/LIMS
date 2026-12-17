using LIMS.Application.Abstractions;
using LIMS.Application.Auth;
using LIMS.Application.Staff;
using LIMS.Infrastructure.Email;
using LIMS.Infrastructure.Identity;
using LIMS.Infrastructure.Integrations;
using LIMS.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace LIMS.Infrastructure;

public static class DependencyInjection
{
    public const string ConnectionStringName = "LimsDb";

    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        services.AddSingleton(TimeProvider.System);

        services.AddOptions<AuthOptions>().Bind(configuration.GetSection(AuthOptions.Section));
        services.AddOptions<AppUrlOptions>().Bind(configuration.GetSection(AppUrlOptions.Section));
        services.AddOptions<RecaptchaOptions>().Bind(configuration.GetSection(RecaptchaOptions.Section));
        services.AddOptions<EmailOptions>().Bind(configuration.GetSection(EmailOptions.Section));
        services.AddOptions<SeedOptions>().Bind(configuration.GetSection(SeedOptions.Section));

        services.AddDbContext<LimsDbContext>(options =>
            options.UseSqlServer(
                configuration.GetConnectionString(ConnectionStringName),
                sql => sql.EnableRetryOnFailure()));

        services.AddHealthChecks().AddDbContextCheck<LimsDbContext>("database");

        services.AddIdentityCore<AppUser>(o =>
            {
                o.User.RequireUniqueEmail = true;
                o.Password.RequiredLength = 8;
                o.Password.RequireDigit = true;
                o.Password.RequireLowercase = true;
                o.Password.RequireUppercase = true;
                o.Password.RequireNonAlphanumeric = false;
                o.Lockout.AllowedForNewUsers = true;
                o.Lockout.MaxFailedAccessAttempts = 5;
                o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddRoles<AppRole>()
            .AddEntityFrameworkStores<LimsDbContext>()
            .AddDefaultTokenProviders();

        var authOptions = configuration.GetSection(AuthOptions.Section).Get<AuthOptions>() ?? new AuthOptions();
        services.AddSingleton(JwtSigningKey.Create(authOptions.Jwt.SigningKey, environment.IsDevelopment()));
        services.AddSingleton<TokenService>();
        services.AddScoped<AuthService>();
        services.AddScoped<IAuthService>(sp => sp.GetRequiredService<AuthService>());
        services.AddScoped<IStaffAdminService, StaffAdminService>();

        var emailMode = configuration.GetSection(EmailOptions.Section).Get<EmailOptions>()?.Mode ?? "Pickup";
        if (string.Equals(emailMode, "Smtp", StringComparison.OrdinalIgnoreCase))
            services.AddScoped<IEmailSender, SmtpEmailSender>();
        else
            services.AddScoped<IEmailSender, PickupDirectoryEmailSender>();

        services.AddHttpClient<IRecaptchaVerifier, GoogleRecaptchaVerifier>(c => c.Timeout = TimeSpan.FromSeconds(10));
        var myLesen = configuration.GetSection(MyLesenOptions.Section).Get<MyLesenOptions>() ?? new MyLesenOptions();
        if (string.Equals(myLesen.Mode, "Stub", StringComparison.OrdinalIgnoreCase))
            services.AddSingleton<IMyLesenClient, StubMyLesenClient>();
        else
            services.AddHttpClient<IMyLesenClient, HttpMyLesenClient>(c =>
            {
                c.BaseAddress = new Uri(myLesen.BaseUrl.EndsWith('/') ? myLesen.BaseUrl : myLesen.BaseUrl + "/");
                c.Timeout = TimeSpan.FromSeconds(myLesen.TimeoutSeconds);
            });

        return services;
    }
}
