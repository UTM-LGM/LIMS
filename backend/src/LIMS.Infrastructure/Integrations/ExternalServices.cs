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
