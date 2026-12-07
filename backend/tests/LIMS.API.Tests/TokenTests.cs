using System.Net;
using System.Net.Http.Json;
using LIMS.Application.Auth;

namespace LIMS.API.Tests;

public class TokenTests(LimsApiFactory factory) : IClassFixture<LimsApiFactory>
{
    private readonly TestApi _api = new(factory);

    private Task<HttpResponseMessage> RefreshAsync(string token) =>
        _api.Client.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshRequest(token));

    [Fact]
    public async Task Refresh_rotates_the_token()
    {
        var (_, auth) = await _api.NewVerifiedCustomerAsync();

        var refreshed = await RefreshAsync(auth.RefreshToken);

        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);
        var next = await refreshed.Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);
        Assert.NotEqual(auth.RefreshToken, next!.RefreshToken);
        Assert.Equal(HttpStatusCode.OK, (await _api.SendAsync(HttpMethod.Get, "/api/v1/auth/me", next.AccessToken)).StatusCode);
    }

    [Fact]
    public async Task Replaying_a_rotated_token_ends_all_sessions()
    {
        var (_, auth) = await _api.NewVerifiedCustomerAsync();
        var next = await (await RefreshAsync(auth.RefreshToken)).Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);

        var replay = await TestApi.ProblemAsync(await RefreshAsync(auth.RefreshToken));
        Assert.Equal(401, replay.Status);
        Assert.Equal("invalid_refresh_token", replay.Code);

        // The legitimate newer token was revoked too.
        Assert.Equal(HttpStatusCode.Unauthorized, (await RefreshAsync(next!.RefreshToken)).StatusCode);
    }

    [Fact]
    public async Task Logout_revokes_the_refresh_token()
    {
        var (_, auth) = await _api.NewVerifiedCustomerAsync();

        var logout = await _api.Client.PostAsJsonAsync("/api/v1/auth/logout", new LogoutRequest(auth.RefreshToken));

        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await RefreshAsync(auth.RefreshToken)).StatusCode);
    }

    [Fact]
    public async Task Unknown_refresh_token_is_rejected()
    {
        var (status, code, _) = await TestApi.ProblemAsync(await RefreshAsync("not-a-real-token"));

        Assert.Equal(401, status);
        Assert.Equal("invalid_refresh_token", code);
    }

    [Fact]
    public async Task Remember_me_gives_a_longer_refresh_token()
    {
        var (email, shortAuth) = await _api.NewVerifiedCustomerAsync();

        var longAuth = await (await _api.LoginAsync(email, TestApi.StrongPassword, rememberMe: true))
            .Content.ReadFromJsonAsync<AuthResponse>(TestApi.Json);

        Assert.True(longAuth!.RefreshTokenExpiresAt - shortAuth.RefreshTokenExpiresAt > TimeSpan.FromDays(25));
    }

    [Fact]
    public async Task Tampered_access_token_is_rejected()
    {
        var (_, auth) = await _api.NewVerifiedCustomerAsync();
        var tampered = auth.AccessToken[..^4] + (auth.AccessToken.EndsWith("AAAA") ? "BBBB" : "AAAA");

        var response = await _api.SendAsync(HttpMethod.Get, "/api/v1/auth/me", tampered);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
