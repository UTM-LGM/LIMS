using System.Net.Http.Json;
using System.Text.Json.Serialization;
using LIMS.Application.Abstractions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace LIMS.Infrastructure.Integrations;

/// <summary>Verifies Google reCAPTCHA v2 tokens server-side.</summary>
public sealed class GoogleRecaptchaVerifier(
    HttpClient http,
    IOptions<RecaptchaOptions> options,
    ILogger<GoogleRecaptchaVerifier> logger) : IRecaptchaVerifier
{
    public async Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct = default)
    {
        var settings = options.Value;
        if (!settings.Enabled)
            return true;
        if (string.IsNullOrWhiteSpace(token))
            return false;

        var form = new Dictionary<string, string> { ["secret"] = settings.SecretKey, ["response"] = token };
        if (!string.IsNullOrEmpty(remoteIp))
            form["remoteip"] = remoteIp;

        try
        {
            using var response = await http.PostAsync(settings.VerifyUrl, new FormUrlEncodedContent(form), ct);
            response.EnsureSuccessStatusCode();
            var result = await response.Content.ReadFromJsonAsync<SiteVerifyResponse>(ct);
            if (result is { Success: false })
                logger.LogInformation("reCAPTCHA rejected: {Errors}", string.Join(",", result.ErrorCodes ?? []));
            return result?.Success == true;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            logger.LogWarning(ex, "reCAPTCHA verification unavailable");
            return false;
        }
    }

    private sealed record SiteVerifyResponse(
        [property: JsonPropertyName("success")] bool Success,
        [property: JsonPropertyName("error-codes")] string[]? ErrorCodes);
}

/// <summary>
/// Stand-in for MyLesen until API access is granted (URS 1.3, 4.1.1). Returns sample data for known IDs only.
/// </summary>
public sealed class StubMyLesenClient : IMyLesenClient
{
    private static readonly Dictionary<string, MyLesenRecord> Records = new(StringComparer.OrdinalIgnoreCase)
    {
        ["ML-000001"] = new("ML-000001", "Siti", "Aminah", "siti.aminah@example.com", "Contoh Rubber Sdn Bhd",
            "Lot 12, Jalan Industri 3", "Kawasan Perindustrian Sungai Buloh", "47000", "Sungai Buloh", "Selangor",
            "MY", "+60", "12-345 6789"),
        ["ML-000002"] = new("ML-000002", "Lim", "Wei Ming", "weiming.lim@example.com", "Sample Gloves Bhd",
            "No. 8, Jalan Perusahaan 2", null, "31200", "Ipoh", "Perak", "MY", "+60", "5-123 4567"),
    };

    public Task<MyLesenRecord?> FindAsync(string myLesenId, CancellationToken ct = default) =>
        Task.FromResult(Records.GetValueOrDefault(myLesenId.Trim()));
}
