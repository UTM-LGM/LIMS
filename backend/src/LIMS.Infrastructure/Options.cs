namespace LIMS.Infrastructure;

public sealed class AuthOptions
{
    public const string Section = "Auth";

    public JwtOptions Jwt { get; set; } = new();
    public int RefreshTokenDays { get; set; } = 1;
    public int RememberMeRefreshTokenDays { get; set; } = 30;

    /// <summary>Lifetime of a "forgot password" temporary password.</summary>
    public int TemporaryPasswordMinutes { get; set; } = 30;

    /// <summary>Email domains allowed for staff accounts (URS 4.1: internal users use LGM email).</summary>
    public string[] StaffEmailDomains { get; set; } = ["lgm.gov.my"];

    /// <summary>
    /// Window in which a just-rotated refresh token may be presented again (parallel refresh from two tabs)
    /// without being treated as token theft.
    /// </summary>
    public int RefreshReuseGraceSeconds { get; set; } = 30;
}

public sealed class JwtOptions
{
    public string Issuer { get; set; } = "lims-api";
    public string Audience { get; set; } = "lims-portals";

    /// <summary>
    /// HMAC-SHA256 key, at least 32 characters. Required outside Development. In Development an empty value
    /// makes the API generate a random key at startup (tokens then do not survive a restart).
    /// </summary>
    public string SigningKey { get; set; } = "";
    public int AccessTokenMinutes { get; set; } = 15;
}

public sealed class AppUrlOptions
{
    public const string Section = "App";

    /// <summary>Public URL of this API (the dev tunnel URL in development). Falls back to the request host.</summary>
    public string? PublicApiUrl { get; set; }
    public string UserPortalUrl { get; set; } = "http://localhost:4200";
    public string AdminPortalUrl { get; set; } = "http://localhost:4201";
    public string LabPortalUrl { get; set; } = "http://localhost:4202";
}

public sealed class RecaptchaOptions
{
    public const string Section = "Recaptcha";

    public bool Enabled { get; set; } = true;
    public string SecretKey { get; set; } = "";
    public string VerifyUrl { get; set; } = "https://www.google.com/recaptcha/api/siteverify";
}

public sealed class EmailOptions
{
    public const string Section = "Email";

    /// <summary><c>Pickup</c> writes .eml files to <see cref="PickupDirectory"/>; <c>Smtp</c> sends via <see cref="Smtp"/>.</summary>
    public string Mode { get; set; } = "Pickup";
    public string PickupDirectory { get; set; } = "App_Data/dev-mail";
    public string From { get; set; } = "no-reply@lgm.gov.my";
    public string FromName { get; set; } = "SPTB / ITSS - LGM";
    public SmtpOptions Smtp { get; set; } = new();
}

public sealed class SmtpOptions
{
    public string Host { get; set; } = "";
    public int Port { get; set; } = 587;
    public bool UseStartTls { get; set; } = true;
    public string? UserName { get; set; }
    public string? Password { get; set; }
}

public sealed class SeedOptions
{
    public const string Section = "Seed";

    /// <summary>Apply pending EF migrations at startup (Development only).</summary>
    public bool MigrateOnStartup { get; set; }

    /// <summary>If set and no such user exists, a System Manager is created and its password emailed.</summary>
    public string? SystemManagerEmail { get; set; }
}

public sealed class MyLesenOptions
{
    public const string Section = "MyLesen";

    /// <summary><c>Http</c> calls the MyLesen API at <see cref="BaseUrl"/>; <c>Stub</c> serves built-in sample licences.</summary>
    public string Mode { get; set; } = "Http";
    public string BaseUrl { get; set; } = "https://api02.lgm.gov.my/API_Mylesen2201/";
    public int TimeoutSeconds { get; set; } = 10;
}
