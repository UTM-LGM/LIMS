using System.Security.Claims;
using FluentValidation;
using LIMS.Application.Abstractions;
using LIMS.Application.Common;
using LIMS.Infrastructure;
using LIMS.Infrastructure.Identity;
using Microsoft.Extensions.Options;

namespace LIMS.API.Infrastructure;

/// <summary>Reads the caller from the validated access token.</summary>
public sealed class HttpCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public Guid? UserId =>
        Guid.TryParse(Principal?.FindFirstValue(LimsClaims.Subject), out var id) ? id : null;

    public bool IsInRole(string role) => Principal?.IsInRole(role) == true;

    public IReadOnlyList<int> UnitIds =>
        Principal?.FindAll(LimsClaims.Unit).Select(c => int.TryParse(c.Value, out var v) ? v : (int?)null)
            .OfType<int>().ToList() ?? [];
}

public static class AuthorizationPolicies
{
    /// <summary>Authenticated, password change not pending. The default for every protected endpoint.</summary>
    public const string Default = "Default";

    /// <summary>Authenticated, even with a pending password change (me, change-password, logout only).</summary>
    public const string AllowPendingPasswordChange = "AllowPendingPasswordChange";

    public const string Customer = "Customer";
    public const string Staff = "Staff";
    public const string SystemManager = "SystemManager";
}

public static class ResultHttpExtensions
{
    /// <summary>Converts a failed <see cref="Result"/> into an RFC 7807 problem with a stable <c>code</c>.</summary>
    public static IResult ToProblem(this Error error)
    {
        var status = error.Kind switch
        {
            ErrorKind.Validation => StatusCodes.Status400BadRequest,
            ErrorKind.Unauthorized => StatusCodes.Status401Unauthorized,
            ErrorKind.Forbidden => StatusCodes.Status403Forbidden,
            ErrorKind.NotFound => StatusCodes.Status404NotFound,
            ErrorKind.Conflict => StatusCodes.Status409Conflict,
            ErrorKind.Locked => StatusCodes.Status423Locked,
            _ => StatusCodes.Status500InternalServerError,
        };
        var extensions = new Dictionary<string, object?> { ["code"] = error.Code };

        return error.Fields is { Count: > 0 }
            ? TypedResults.ValidationProblem(
                error.Fields.ToDictionary(f => f.Key, f => f.Value), detail: error.Message,
                title: "One or more fields are invalid.", extensions: extensions)
            : TypedResults.Problem(detail: error.Message, statusCode: status, extensions: extensions);
    }

    public static IResult ToHttp<T>(this Result<T> result) =>
        result.IsSuccess ? TypedResults.Ok(result.Value) : result.Error!.ToProblem();

    public static IResult ToNoContent(this Result result) =>
        result.IsSuccess ? TypedResults.NoContent() : result.Error!.ToProblem();
}

/// <summary>Runs the FluentValidation validator for <typeparamref name="T"/> before the handler.</summary>
public sealed class ValidationFilter<T>(IValidator<T> validator) : IEndpointFilter where T : class
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var argument = context.Arguments.OfType<T>().FirstOrDefault();
        if (argument is null)
            return Error.Validation(new Dictionary<string, string[]> { [""] = ["A request body is required."] }).ToProblem();

        var result = await validator.ValidateAsync(argument, context.HttpContext.RequestAborted);
        if (result.IsValid)
            return await next(context);

        var fields = result.Errors
            .GroupBy(e => ToCamelCasePath(e.PropertyName))
            .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray());
        return Error.Validation(fields).ToProblem();
    }

    private static string ToCamelCasePath(string path) =>
        string.Join('.', path.Split('.').Select(p => p.Length == 0 ? p : char.ToLowerInvariant(p[0]) + p[1..]));
}

public static class ValidationExtensions
{
    public static RouteHandlerBuilder Validate<T>(this RouteHandlerBuilder builder) where T : class =>
        builder.AddEndpointFilter<ValidationFilter<T>>().ProducesValidationProblem();
}

public static class HttpContextExtensions
{
    /// <summary>Public base URL of the API for links in emails: <c>App:PublicApiUrl</c> (tunnel URL) or the request host.</summary>
    public static string ApiBaseUrl(this HttpContext http)
    {
        var configured = http.RequestServices.GetRequiredService<IOptions<AppUrlOptions>>().Value.PublicApiUrl;
        return string.IsNullOrWhiteSpace(configured)
            ? $"{http.Request.Scheme}://{http.Request.Host}{http.Request.PathBase}"
            : configured.TrimEnd('/');
    }
}
