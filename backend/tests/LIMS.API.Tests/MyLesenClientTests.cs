using System.Net;
using System.Text;
using LIMS.Application.Abstractions;
using LIMS.Infrastructure.Integrations;
using Microsoft.Extensions.Logging.Abstractions;

namespace LIMS.API.Tests;

public class MyLesenClientTests
{
    private const string SampleBody =
        """{"license":{"licenseId":13044,"licenseNo":"U/06/12750","companyName":"GM NABIELA TRADING","companyAddress":"UNIT TEKNOLOGI MAKLUMAT, TINGKAT 1, BANGUNAN GETAH ASLI, 50450 KUALA LUMPUR, WILAYAH PERSEKUTUAN"},"productRubberType":[{"category":"-"}]}""";

    [Fact]
    public async Task Found_licence_is_mapped_and_the_number_is_url_encoded()
    {
        var handler = new FakeHandler(HttpStatusCode.OK, SampleBody);
        var record = await Client(handler).FindAsync(" U/06/12750 ");

        Assert.Equal("/API_Mylesen2201/api/Bancian/GetLicense/U%2F06%2F12750", handler.LastRequest!.RequestUri!.AbsolutePath);
        Assert.NotNull(record);
        Assert.Equal("U/06/12750", record.MyLesenId);
        Assert.Equal("GM NABIELA TRADING", record.Company);
        Assert.Equal("Unit Teknologi Maklumat, Tingkat 1", record.AddressLine1);
        Assert.Equal("Bangunan Getah Asli", record.AddressLine2);
        Assert.Equal("50450", record.Postcode);
        Assert.Equal("Kuala Lumpur", record.City);
        Assert.Equal("Kuala Lumpur", record.State);
        Assert.Equal("MY", record.CountryIso);
        Assert.StartsWith("UNIT TEKNOLOGI MAKLUMAT", record.FullAddress);
    }

    [Fact]
    public async Task Missing_licence_returns_null()
    {
        var record = await Client(new FakeHandler(HttpStatusCode.NotFound, """{"message":"License not found."}""")).FindAsync("U/99/99999");
        Assert.Null(record);
    }

    [Theory]
    [InlineData(HttpStatusCode.InternalServerError, "")]
    [InlineData(HttpStatusCode.OK, "<html>not json</html>")]
    public async Task Server_errors_and_bad_payloads_are_reported_as_unavailable(HttpStatusCode status, string body)
    {
        await Assert.ThrowsAsync<MyLesenUnavailableException>(() => Client(new FakeHandler(status, body)).FindAsync("U/06/12750"));
    }

    [Fact]
    public async Task Network_failure_is_reported_as_unavailable()
    {
        var handler = new FakeHandler(HttpStatusCode.OK, "") { Throw = new HttpRequestException("no route") };
        await Assert.ThrowsAsync<MyLesenUnavailableException>(() => Client(handler).FindAsync("U/06/12750"));
    }

    [Theory]
    [InlineData("LOT 12, JALAN INDUSTRI 3, 47000 SUNGAI BULOH, SELANGOR", "Lot 12", "Jalan Industri 3", "47000", "Sungai Buloh", "Selangor")]
    [InlineData("NO 5 JALAN MAWAR, 81400 SENAI, JOHOR", "No 5 Jalan Mawar", null, "81400", "Senai", "Johor")]
    [InlineData("1, JALAN P1, 62000 PUTRAJAYA, WILAYAH PERSEKUTUAN", "1", "Jalan P1", "62000", "Putrajaya", "Putrajaya")]
    [InlineData("KAWASAN PERINDUSTRIAN, 14000 BUKIT MERTAJAM, PULAU PINANG", "Kawasan Perindustrian", null, "14000", "Bukit Mertajam", "Pulau Pinang")]
    [InlineData("ADDRESS WITHOUT POSTCODE", "Address Without Postcode", null, "", "", "")]
    public void Address_is_split_into_form_fields(string raw, string line1, string? line2, string postcode, string city, string state)
    {
        var record = MyLesenAddress.ToRecord("U/01/00001", "X SDN BHD", raw);

        Assert.Equal(line1, record.AddressLine1);
        Assert.Equal(line2, record.AddressLine2);
        Assert.Equal(postcode, record.Postcode);
        Assert.Equal(city, record.City);
        Assert.Equal(state, record.State);
    }

    private static HttpMyLesenClient Client(FakeHandler handler) =>
        new(new HttpClient(handler) { BaseAddress = new Uri("https://api02.lgm.gov.my/API_Mylesen2201/") },
            NullLogger<HttpMyLesenClient>.Instance);

    private sealed class FakeHandler(HttpStatusCode status, string body) : HttpMessageHandler
    {
        public HttpRequestMessage? LastRequest { get; private set; }
        public Exception? Throw { get; init; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            LastRequest = request;
            if (Throw is not null) throw Throw;
            return Task.FromResult(new HttpResponseMessage(status)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json"),
            });
        }
    }
}
