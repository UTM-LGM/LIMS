using System.Net;
using System.Net.Http.Json;
using LIMS.Application.Auth;
using LIMS.Domain.Identity;

namespace LIMS.API.Tests;

public class CustomerAuthTests(LimsApiFactory factory) : IClassFixture<LimsApiFactory>
{
    private readonly TestApi _api = new(factory);

    [Fact]
    public async Task Register_verify_login_and_me_happy_path()
    {
        var email = TestApi.NewEmail();

        var registered = await _api.RegisterAsync(TestApi.Registration(email));
        Assert.Equal(HttpStatusCode.Created, registered.StatusCode);
        var body = await registered.Content.ReadFromJsonAsync<RegisterCustomerResponse>(TestApi.Json);
        Assert.True(body!.VerificationEmailSent);

        // Not verified yet: correct password still refused, with a specific code.
        var early = await _api.LoginAsync(email, TestApi.StrongPassword);
        var (status, code, _) = await TestApi.ProblemAsync(early);
        Assert.Equal(403, status);
        Assert.Equal("email_not_verified", code);

        var verified = await _api.VerifyFromEmailAsync(email);
        Assert.Equal(HttpStatusCode.Redirect, verified.StatusCode);
        Assert.Equal("http://localhost:4200/login?emailVerified=true", verified.Headers.Location!.ToString());

        var login = await _api.LoginAsync(email, TestApi.StrongPassword);
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var auth = await login.Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);
        Assert.False(auth!.MustChangePassword);
        Assert.False(string.IsNullOrEmpty(auth.AccessToken));
        Assert.False(string.IsNullOrEmpty(auth.RefreshToken));

        var me = await _api.SendAsync(HttpMethod.Get, "/api/v1/auth/me", auth.AccessToken);
        var meBody = await me.Content.ReadFromJsonAsync<MeResponse>(TestApi.Json);
        Assert.Equal(email, meBody!.Email);
        Assert.Equal(UserType.Customer, meBody.UserType);
        Assert.Equal([RoleNames.Customer], meBody.Roles);
        Assert.False(meBody.IsOverseas);
        Assert.Equal("Contoh Sdn Bhd", meBody.Profile!.Company);
        Assert.Empty(meBody.Units);
    }

    [Fact]
    public async Task Enums_are_serialised_as_strings()
    {
        var (_, auth) = await _api.NewVerifiedCustomerAsync();

        var json = await (await _api.SendAsync(HttpMethod.Get, "/api/v1/auth/me", auth.AccessToken)).Content.ReadAsStringAsync();

        Assert.Contains("\"userType\":\"Customer\"", json);
    }

    [Fact]
    public async Task Overseas_customer_is_flagged()
    {
        var (_, auth) = await _api.NewVerifiedCustomerAsync(countryIso: "sg");

        Assert.True(auth.User.IsOverseas);
        Assert.Equal("SG", auth.User.Profile!.CountryIso);
    }

    [Fact]
    public async Task Duplicate_email_is_rejected()
    {
        var email = TestApi.NewEmail();
        (await _api.RegisterAsync(TestApi.Registration(email))).EnsureSuccessStatusCode();

        var (status, code, _) = await TestApi.ProblemAsync(await _api.RegisterAsync(TestApi.Registration(email.ToUpperInvariant())));

        Assert.Equal(409, status);
        Assert.Equal("email_already_registered", code);
    }

    [Fact]
    public async Task Weak_password_is_rejected_with_field_errors()
    {
        var (status, code, body) = await TestApi.ProblemAsync(
            await _api.RegisterAsync(TestApi.Registration(TestApi.NewEmail(), password: "password")));

        Assert.Equal(400, status);
        Assert.Equal("password_rejected", code);
        Assert.True(body.GetProperty("errors").GetProperty("password").GetArrayLength() > 0);
    }

    [Fact]
    public async Task Invalid_fields_return_validation_problem()
    {
        var request = TestApi.Registration("not-an-email") with { CountryIso = "Malaysia", FirstName = "" };

        var (status, code, body) = await TestApi.ProblemAsync(await _api.RegisterAsync(request));

        Assert.Equal(400, status);
        Assert.Equal("validation_failed", code);
        var errors = body.GetProperty("errors");
        Assert.True(errors.TryGetProperty("email", out _));
        Assert.True(errors.TryGetProperty("countryIso", out _));
        Assert.True(errors.TryGetProperty("firstName", out _));
    }

    [Fact]
    public async Task Bad_verification_link_redirects_with_false()
    {
        var response = await _api.Client.GetAsync($"/api/v1/auth/verify-email?userId={Guid.NewGuid()}&token=nope");

        Assert.Equal("http://localhost:4200/login?emailVerified=false", response.Headers.Location!.ToString());
    }

    [Fact]
    public async Task Resend_verification_sends_again_for_unverified_account()
    {
        var email = TestApi.NewEmail();
        (await _api.RegisterAsync(TestApi.Registration(email))).EnsureSuccessStatusCode();

        var response = await _api.Client.PostAsJsonAsync("/api/v1/auth/resend-verification", new EmailOnlyRequest(email));

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Equal(2, factory.Emails.CountTo(email));
    }

    [Fact]
    public async Task Missing_or_wrong_captcha_is_rejected()
    {
        var (email, _) = await _api.NewVerifiedCustomerAsync();

        var (status, code, _) = await TestApi.ProblemAsync(await _api.LoginAsync(email, TestApi.StrongPassword, captcha: null));

        Assert.Equal(400, status);
        Assert.Equal("captcha_failed", code);
    }

    [Fact]
    public async Task Wrong_password_then_lockout_after_five_attempts()
    {
        var (email, _) = await _api.NewVerifiedCustomerAsync();

        for (var i = 0; i < 4; i++)
        {
            var (status, code, _) = await TestApi.ProblemAsync(await _api.LoginAsync(email, "Wrong1234x"));
            Assert.Equal(401, status);
            Assert.Equal("invalid_credentials", code);
        }

        var fifth = await TestApi.ProblemAsync(await _api.LoginAsync(email, "Wrong1234x"));
        Assert.Equal(423, fifth.Status);
        Assert.Equal("account_locked", fifth.Code);

        // Locked even with the right password.
        var right = await TestApi.ProblemAsync(await _api.LoginAsync(email, TestApi.StrongPassword));
        Assert.Equal("account_locked", right.Code);
    }

    [Fact]
    public async Task Unknown_email_gives_same_error_as_wrong_password()
    {
        var (status, code, _) = await TestApi.ProblemAsync(await _api.LoginAsync(TestApi.NewEmail(), TestApi.StrongPassword));

        Assert.Equal(401, status);
        Assert.Equal("invalid_credentials", code);
    }

    [Fact]
    public async Task Forgot_password_issues_temporary_password_and_forces_change()
    {
        var (email, _) = await _api.NewVerifiedCustomerAsync();

        var forgot = await _api.Client.PostAsJsonAsync("/api/v1/auth/forgot-password", new EmailOnlyRequest(email));
        Assert.Equal(HttpStatusCode.Accepted, forgot.StatusCode);
        var temp = _api.PasswordFromEmail(email);

        // The old password still works until the temporary one is used.
        Assert.Equal(HttpStatusCode.OK, (await _api.LoginAsync(email, TestApi.StrongPassword)).StatusCode);

        var tempLogin = await _api.LoginAsync(email, temp);
        var auth = await tempLogin.Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);
        Assert.True(auth!.MustChangePassword);

        // /me is allowed while the change is pending.
        Assert.Equal(HttpStatusCode.OK, (await _api.SendAsync(HttpMethod.Get, "/api/v1/auth/me", auth.AccessToken)).StatusCode);

        var changed = await _api.ChangePasswordAsync(auth.AccessToken, temp, "NewRubber2027");
        Assert.Equal(HttpStatusCode.OK, changed.StatusCode);
        var after = await changed.Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);
        Assert.False(after!.MustChangePassword);

        Assert.Equal(HttpStatusCode.OK, (await _api.LoginAsync(email, "NewRubber2027")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await _api.LoginAsync(email, TestApi.StrongPassword)).StatusCode);
    }

    [Fact]
    public async Task Forgot_password_for_unknown_email_still_returns_202()
    {
        var email = TestApi.NewEmail();

        var response = await _api.Client.PostAsJsonAsync("/api/v1/auth/forgot-password", new EmailOnlyRequest(email));

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.Equal(0, factory.Emails.CountTo(email));
    }

    [Fact]
    public async Task Change_password_with_wrong_current_password_is_rejected()
    {
        var (_, auth) = await _api.NewVerifiedCustomerAsync();

        var (status, _, body) = await TestApi.ProblemAsync(await _api.ChangePasswordAsync(auth.AccessToken, "Wrong1234x", "NewRubber2027"));

        Assert.Equal(400, status);
        Assert.True(body.GetProperty("errors").TryGetProperty("currentPassword", out _));
    }

    [Fact]
    public async Task Me_requires_a_token()
    {
        var response = await _api.Client.GetAsync("/api/v1/auth/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("/api/v1/mylesen/U/06/12750")]
    [InlineData("/api/v1/mylesen/U%2F06%2F12750")]
    public async Task MyLesen_lookup_accepts_licence_numbers_with_slashes(string url)
    {
        var found = await _api.Client.GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, found.StatusCode);
        var body = await found.Content.ReadAsStringAsync();
        Assert.Contains("\"myLesenId\":\"U/06/12750\"", body);
        Assert.Contains("GM NABIELA TRADING", body);
        Assert.Contains("\"postcode\":\"50450\"", body);
    }

    [Theory]
    [InlineData("/api/v1/mylesen/U/99/99999")]
    [InlineData("/api/v1/mylesen/..%2F..%2Fsecret")]
    public async Task MyLesen_lookup_returns_404_for_unknown_or_malformed_numbers(string url)
    {
        var (status, code, _) = await TestApi.ProblemAsync(await _api.Client.GetAsync(url));
        Assert.Equal(404, status);
        Assert.Equal("mylesen_not_found", code);
    }
}
