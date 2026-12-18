using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.RegularExpressions;
using LIMS.Application.Abstractions;
using Microsoft.Extensions.Logging;

namespace LIMS.Infrastructure.Integrations;

/// <summary>
/// Calls the LGM MyLesen API: <c>GET {BaseUrl}/api/Bancian/GetLicense/{licenceNo}</c>.
/// 200 → licence found, 404 → no such licence, anything else → <see cref="MyLesenUnavailableException"/>.
/// </summary>
public sealed class HttpMyLesenClient(HttpClient http, ILogger<HttpMyLesenClient> logger) : IMyLesenClient
{
    public async Task<MyLesenRecord?> FindAsync(string myLesenId, CancellationToken ct = default)
    {
        var licenceNo = myLesenId.Trim();
        try
        {
            using var response = await http.GetAsync($"api/Bancian/GetLicense/{Uri.EscapeDataString(licenceNo)}", ct);
            if (response.StatusCode == HttpStatusCode.NotFound)
                return null;
            if (!response.IsSuccessStatusCode)
            {
                logger.LogWarning("MyLesen returned {Status} for a licence lookup", (int)response.StatusCode);
                throw new MyLesenUnavailableException($"MyLesen returned {(int)response.StatusCode}.");
            }

            var body = await response.Content.ReadFromJsonAsync<GetLicenseResponse>(ct);
            if (body?.License is not { } licence || string.IsNullOrWhiteSpace(licence.CompanyName))
                return null;

            return MyLesenAddress.ToRecord(licence.LicenseNo ?? licenceNo, licence.CompanyName, licence.CompanyAddress);
        }
        catch (Exception ex) when ((ex is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
                                   && !ct.IsCancellationRequested)
        {
            logger.LogWarning(ex, "MyLesen lookup failed");
            throw new MyLesenUnavailableException("MyLesen could not be reached.", ex);
        }
    }

    private sealed record GetLicenseResponse(LicenseDto? License);

    private sealed record LicenseDto(int LicenseId, string? LicenseNo, string? CompanyName, string? CompanyAddress);
}

/// <summary>
/// Splits a MyLesen one-line address such as
/// <c>"UNIT TEKNOLOGI MAKLUMAT, TINGKAT 1, BANGUNAN GETAH ASLI, 50450 KUALA LUMPUR, WILAYAH PERSEKUTUAN"</c>
/// into register-form fields. The part starting with a 5-digit postcode gives postcode and city, what follows
/// is the state, and what precedes it becomes address lines 1 and 2.
/// </summary>
public static partial class MyLesenAddress
{
    private static readonly TextInfo Text = CultureInfo.GetCultureInfo("en-MY").TextInfo;

    /// <summary>Upper-case state names (and common variants) → the names the portals show.</summary>
    private static readonly Dictionary<string, string> States = new(StringComparer.OrdinalIgnoreCase)
    {
        ["JOHOR"] = "Johor", ["KEDAH"] = "Kedah", ["KELANTAN"] = "Kelantan",
        ["MELAKA"] = "Melaka", ["MALACCA"] = "Melaka",
        ["NEGERI SEMBILAN"] = "Negeri Sembilan", ["PAHANG"] = "Pahang",
        ["PULAU PINANG"] = "Pulau Pinang", ["PENANG"] = "Pulau Pinang", ["P. PINANG"] = "Pulau Pinang",
        ["PERAK"] = "Perak", ["PERLIS"] = "Perlis", ["SABAH"] = "Sabah", ["SARAWAK"] = "Sarawak",
        ["SELANGOR"] = "Selangor", ["TERENGGANU"] = "Terengganu",
        ["KUALA LUMPUR"] = "Kuala Lumpur", ["WILAYAH PERSEKUTUAN KUALA LUMPUR"] = "Kuala Lumpur",
        ["LABUAN"] = "Labuan", ["WILAYAH PERSEKUTUAN LABUAN"] = "Labuan",
        ["PUTRAJAYA"] = "Putrajaya", ["WILAYAH PERSEKUTUAN PUTRAJAYA"] = "Putrajaya",
    };

    [GeneratedRegex(@"^(?<postcode>\d{5})\s*(?<city>.*)$")]
    private static partial Regex PostcodePart();

    public static MyLesenRecord ToRecord(string licenceNo, string companyName, string? rawAddress)
    {
        var full = Collapse(rawAddress ?? "");
        var parts = full.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();

        string postcode = "", city = "", state = "";
        var postcodeIndex = parts.FindLastIndex(p => PostcodePart().IsMatch(p));
        var streetParts = parts;
        if (postcodeIndex >= 0)
        {
            var match = PostcodePart().Match(parts[postcodeIndex]);
            postcode = match.Groups["postcode"].Value;
            city = match.Groups["city"].Value;
            state = string.Join(" ", parts.Skip(postcodeIndex + 1));
            streetParts = parts.Take(postcodeIndex).ToList();
        }

        state = NormaliseState(state, city);

        // Line 1 gets the first half of the street parts, line 2 the rest.
        var split = (streetParts.Count + 1) / 2;
        var line1 = string.Join(", ", streetParts.Take(split));
        var line2 = string.Join(", ", streetParts.Skip(split));

        return new MyLesenRecord(
            MyLesenId: licenceNo,
            Company: companyName.Trim(),
            AddressLine1: Title(line1),
            AddressLine2: line2.Length == 0 ? null : Title(line2),
            Postcode: postcode,
            City: Title(city),
            State: state,
            CountryIso: "MY",
            FullAddress: full);
    }

    private static string NormaliseState(string state, string city)
    {
        var key = Collapse(state);
        if (States.TryGetValue(key, out var known))
            return known;

        // "WILAYAH PERSEKUTUAN" alone: the city says which federal territory it is.
        if (key.Equals("WILAYAH PERSEKUTUAN", StringComparison.OrdinalIgnoreCase) || key.Length == 0)
        {
            foreach (var territory in new[] { "Kuala Lumpur", "Putrajaya", "Labuan" })
                if (city.Contains(territory, StringComparison.OrdinalIgnoreCase))
                    return territory;
        }

        return Title(key);
    }

    private static string Title(string value) => Text.ToTitleCase(value.ToLowerInvariant());

    private static string Collapse(string value) => string.Join(' ', value.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
}

/// <summary>
/// Offline stand-in for MyLesen (<c>MyLesen:Mode = Stub</c>), used by tests and when the API cannot be reached
/// from a developer machine. Shapes data the same way as the real client.
/// </summary>
public sealed class StubMyLesenClient : IMyLesenClient
{
    private static readonly Dictionary<string, MyLesenRecord> Records = new(StringComparer.OrdinalIgnoreCase)
    {
        ["U/06/12750"] = MyLesenAddress.ToRecord("U/06/12750", "GM NABIELA TRADING",
            "UNIT TEKNOLOGI MAKLUMAT, TINGKAT 1, BANGUNAN GETAH ASLI, 50450 KUALA LUMPUR, WILAYAH PERSEKUTUAN"),
        ["U/04/08921"] = MyLesenAddress.ToRecord("U/04/08921", "CONTOH RUBBER SDN BHD",
            "LOT 12, JALAN INDUSTRI 3, KAWASAN PERINDUSTRIAN SUNGAI BULOH, 47000 SUNGAI BULOH, SELANGOR"),
    };

    public Task<MyLesenRecord?> FindAsync(string myLesenId, CancellationToken ct = default) =>
        Task.FromResult(Records.GetValueOrDefault(myLesenId.Trim()));
}
