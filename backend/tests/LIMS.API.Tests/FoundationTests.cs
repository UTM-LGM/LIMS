using System.Net;
using System.Net.Http.Json;
using LIMS.API.Endpoints;

namespace LIMS.API.Tests;

public class FoundationTests(LimsApiFactory factory) : IClassFixture<LimsApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Health_endpoint_reports_healthy()
    {
        var response = await _client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Units_endpoint_returns_seeded_units()
    {
        var units = await _client.GetFromJsonAsync<List<ServiceUnitDto>>("/api/v1/units");

        Assert.NotNull(units);
        Assert.Equal(["G-TACR", "UKJK", "UKTP", "UPKS"], units.Select(u => u.Code));
    }

    [Fact]
    public async Task Unknown_route_returns_problem_details()
    {
        var response = await _client.GetAsync("/api/v1/does-not-exist");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Theory]
    [InlineData("http://localhost:4200")]
    [InlineData("http://localhost:4201")]
    [InlineData("http://localhost:4202")]
    public async Task Portal_origins_are_allowed_by_cors(string origin)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/units");
        request.Headers.Add("Origin", origin);

        var response = await _client.SendAsync(request);

        Assert.True(response.Headers.TryGetValues("Access-Control-Allow-Origin", out var values));
        Assert.Equal(origin, Assert.Single(values));
    }

    [Fact]
    public async Task Other_origins_are_not_allowed_by_cors()
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/units");
        request.Headers.Add("Origin", "https://evil.example");

        var response = await _client.SendAsync(request);

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task OpenApi_document_is_served_in_development()
    {
        var response = await _client.GetAsync("/openapi/v1.json");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("/api/v1/units", await response.Content.ReadAsStringAsync());
    }
}
