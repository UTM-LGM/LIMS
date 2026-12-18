using System.Collections.Concurrent;
using LIMS.Application.Abstractions;
using LIMS.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace LIMS.API.Tests;

/// <summary>
/// Runs the real API in memory against an in-memory SQLite database, so tests need no SQL Server.
/// SQL Server-specific behaviour is covered by applying the migrations in dev/CI, not here.
/// Email and reCAPTCHA are replaced by fakes; MyLesen uses the built-in stub.
/// </summary>
public class LimsApiFactory : WebApplicationFactory<Program>
{
    private readonly SqliteConnection _connection = new("DataSource=:memory:");

    public CapturingEmailSender Emails { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("Seed:MigrateOnStartup", "false");
        builder.UseSetting("Seed:SystemManagerEmail", "");
        builder.UseSetting("RateLimiting:AuthPermitPerMinute", "1000");
        builder.UseSetting("Auth:RefreshReuseGraceSeconds", "0");
        builder.UseSetting("App:PublicApiUrl", "https://api.test");
        builder.UseSetting("MyLesen:Mode", "Stub");

        builder.ConfigureServices(services =>
        {
            RemoveAll(services, typeof(DbContextOptions<LimsDbContext>));
            RemoveAll(services, typeof(IDbContextOptionsConfiguration<LimsDbContext>));
            RemoveAll(services, typeof(IEmailSender));
            RemoveAll(services, typeof(IRecaptchaVerifier));

            _connection.Open();
            services.AddDbContext<LimsDbContext>(options => options.UseSqlite(_connection));
            services.AddSingleton<IEmailSender>(Emails);
            services.AddSingleton<IRecaptchaVerifier, FakeRecaptchaVerifier>();
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);
        using var scope = host.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<LimsDbContext>().Database.EnsureCreated();
        return host;
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing) _connection.Dispose();
    }

    private static void RemoveAll(IServiceCollection services, Type serviceType)
    {
        foreach (var descriptor in services.Where(d => d.ServiceType == serviceType).ToList())
            services.Remove(descriptor);
    }
}

public sealed class CapturingEmailSender : IEmailSender
{
    private readonly ConcurrentQueue<EmailMessage> _sent = new();

    public Task SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        _sent.Enqueue(message);
        return Task.CompletedTask;
    }

    public EmailMessage LastTo(string to) =>
        _sent.Reverse().FirstOrDefault(m => string.Equals(m.To, to, StringComparison.OrdinalIgnoreCase))
        ?? throw new InvalidOperationException($"No email was sent to {to}.");

    public int CountTo(string to) => _sent.Count(m => string.Equals(m.To, to, StringComparison.OrdinalIgnoreCase));
}

/// <summary>Accepts only the token <c>valid-captcha</c>.</summary>
public sealed class FakeRecaptchaVerifier : IRecaptchaVerifier
{
    public const string ValidToken = "valid-captcha";

    public Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct = default) =>
        Task.FromResult(token == ValidToken);
}
