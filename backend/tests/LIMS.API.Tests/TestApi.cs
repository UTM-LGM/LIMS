using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using LIMS.Application.Auth;
using LIMS.Application.Staff;
using LIMS.Domain.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace LIMS.API.Tests;

/// <summary>Helpers that drive the API the way the portals will.</summary>
public sealed partial class TestApi(LimsApiFactory factory)
{
    public const string StrongPassword = "Rubber2026x";

    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    public HttpClient Client { get; } = factory.CreateClient(new() { AllowAutoRedirect = false });

    public static string NewEmail(string domain = "example.com") => $"u{Guid.NewGuid():N}@{domain}";

    public static RegisterCustomerRequest Registration(string email, string countryIso = "MY", string password = StrongPassword) =>
        new("Aisyah", "Rahman", email, password, countryIso, "+60", "12-345 6789", "Contoh Sdn Bhd",
            "Lot 1, Jalan Getah", null, "47000", "Sungai Buloh", "Selangor", null);

    public Task<HttpResponseMessage> RegisterAsync(RegisterCustomerRequest request) =>
        Client.PostAsJsonAsync("/api/v1/auth/register", request, Json);

    /// <summary>Follows the link in the verification email.</summary>
    public async Task<HttpResponseMessage> VerifyFromEmailAsync(string email)
    {
        var html = factory.Emails.LastTo(email).HtmlBody;
        var url = WebUtility.HtmlDecode(LinkRegex().Match(html).Groups[1].Value);
        Assert.StartsWith("https://api.test/api/v1/auth/verify-email?", url);
        return await Client.GetAsync(new Uri(url).PathAndQuery);
    }

    public Task<HttpResponseMessage> LoginAsync(string email, string password, string? captcha = FakeRecaptchaVerifier.ValidToken, bool rememberMe = false) =>
        Client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password, captcha, rememberMe), Json);

    public Task<HttpResponseMessage> StaffLoginAsync(string login, string password) =>
        Client.PostAsJsonAsync("/api/v1/auth/staff/login", new StaffLoginRequest(login, password), Json);

    /// <summary>Registers, verifies and signs in a customer.</summary>
    public async Task<(string Email, AuthResponse Auth)> NewVerifiedCustomerAsync(string countryIso = "MY")
    {
        var email = NewEmail();
        (await RegisterAsync(Registration(email, countryIso))).EnsureSuccessStatusCode();
        (await VerifyFromEmailAsync(email)).Dispose();
        var login = await LoginAsync(email, StrongPassword);
        login.EnsureSuccessStatusCode();
        return (email, (await login.Content.ReadFromJsonAsync<AuthResponse>(Json))!);
    }

    /// <summary>Creates a staff account directly (as the seeder does) and returns the emailed password.</summary>
    public async Task<(StaffDto Staff, string Password)> CreateStaffAsync(
        IReadOnlyList<string> roles, string? staffId = null, IReadOnlyList<int>? unitIds = null)
    {
        using var scope = factory.Services.CreateScope();
        var service = scope.ServiceProvider.GetRequiredService<IStaffAdminService>();
        var email = NewEmail("lgm.gov.my");
        var result = await service.CreateAsync(new CreateStaffRequest(email, "Staff", "Member", staffId, roles, unitIds ?? [1]), default);
        Assert.True(result.IsSuccess, result.Error?.Message);
        return (result.Value, PasswordFromEmail(email));
    }

    /// <summary>Creates a System Manager, signs in, changes the password and returns a usable token.</summary>
    public async Task<(StaffDto Staff, AuthResponse Auth)> SignedInSystemManagerAsync()
    {
        var (staff, temp) = await CreateStaffAsync([RoleNames.SystemManager]);
        var login = await (await StaffLoginAsync(staff.Email, temp)).Content.ReadFromJsonAsync<AuthResponse>(Json);
        var changed = await ChangePasswordAsync(login!.AccessToken, temp, StrongPassword);
        changed.EnsureSuccessStatusCode();
        return (staff, (await changed.Content.ReadFromJsonAsync<AuthResponse>(Json))!);
    }

    public Task<HttpResponseMessage> ChangePasswordAsync(string accessToken, string current, string next) =>
        SendAsync(HttpMethod.Post, "/api/v1/auth/change-password", accessToken, new ChangePasswordRequest(current, next));

    public string PasswordFromEmail(string email) =>
        WebUtility.HtmlDecode(PasswordRegex().Match(factory.Emails.LastTo(email).HtmlBody).Groups[1].Value);

    public async Task<HttpResponseMessage> SendAsync(HttpMethod method, string url, string? accessToken, object? body = null)
    {
        using var request = new HttpRequestMessage(method, url);
        if (accessToken is not null)
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        if (body is not null)
            request.Content = JsonContent.Create(body, body.GetType(), options: Json);
        return await Client.SendAsync(request);
    }

    public static async Task<(int Status, string? Code, JsonElement Body)> ProblemAsync(HttpResponseMessage response)
    {
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(Json);
        var code = body.ValueKind == JsonValueKind.Object && body.TryGetProperty("code", out var c) ? c.GetString() : null;
        return ((int)response.StatusCode, code, body);
    }

    [GeneratedRegex("href=\"([^\"]*verify-email[^\"]*)\"")]
    private static partial Regex LinkRegex();

    [GeneratedRegex("monospace\">([^<]+)</strong>")]
    private static partial Regex PasswordRegex();
}
