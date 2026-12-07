using LIMS.API.Infrastructure;
using LIMS.Application.Abstractions;
using LIMS.Application.Auth;
using LIMS.Infrastructure;
using Microsoft.Extensions.Options;

namespace LIMS.API.Endpoints;

public static class AuthEndpoints
{
    public const string RateLimitPolicy = "auth";

    public static RouteGroupBuilder MapAuthEndpoints(this RouteGroupBuilder api)
    {
        var auth = api.MapGroup("/auth").WithTags("Auth");

        auth.MapPost("/register", async (RegisterCustomerRequest request, IAuthService service, HttpContext http, CancellationToken ct) =>
            {
                var result = await service.RegisterCustomerAsync(request, Client(http), ct);
                return result.IsSuccess
                    ? Results.Created("/api/v1/auth/me", result.Value)
                    : result.Error!.ToProblem();
            })
            .Validate<RegisterCustomerRequest>()
            .RequireRateLimiting(RateLimitPolicy)
            .WithSummary("Customer self-registration; sends a verification email")
            .Produces<RegisterCustomerResponse>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status409Conflict);

        auth.MapGet("/verify-email", async (Guid userId, string token, IAuthService service,
                IOptions<AppUrlOptions> urls, CancellationToken ct) =>
            {
                var result = await service.VerifyEmailAsync(new VerifyEmailRequest(userId, token), ct);
                var target = $"{urls.Value.UserPortalUrl.TrimEnd('/')}/login?emailVerified={(result.IsSuccess ? "true" : "false")}";
                return Results.Redirect(target);
            })
            .WithSummary("Link target in the verification email; redirects to the user-portal login page")
            .Produces(StatusCodes.Status302Found);

        auth.MapPost("/verify-email", async (VerifyEmailRequest request, IAuthService service, CancellationToken ct) =>
                (await service.VerifyEmailAsync(request, ct)).ToNoContent())
            .Validate<VerifyEmailRequest>()
            .WithSummary("Verify email from a frontend page (alternative to the link)")
            .Produces(StatusCodes.Status204NoContent);

        auth.MapPost("/resend-verification", async (EmailOnlyRequest request, IAuthService service, HttpContext http, CancellationToken ct) =>
            {
                await service.ResendVerificationAsync(request.Email, Client(http), ct);
                return Results.Accepted();
            })
            .Validate<EmailOnlyRequest>()
            .RequireRateLimiting(RateLimitPolicy)
            .WithSummary("Re-send the verification email (always 202)")
            .Produces(StatusCodes.Status202Accepted);

        auth.MapPost("/login", async (LoginRequest request, IAuthService service, HttpContext http, CancellationToken ct) =>
                (await service.LoginCustomerAsync(request, Client(http), ct)).ToHttp())
            .Validate<LoginRequest>()
            .RequireRateLimiting(RateLimitPolicy)
            .WithSummary("Customer login (user-portal) with reCAPTCHA")
            .Produces<AuthResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status423Locked);

        auth.MapPost("/staff/login", async (StaffLoginRequest request, IAuthService service, CancellationToken ct) =>
                (await service.LoginStaffAsync(request, ct)).ToHttp())
            .Validate<StaffLoginRequest>()
            .RequireRateLimiting(RateLimitPolicy)
            .WithSummary("Staff login (admin-portal, lab-portal) with LGM email or staff ID")
            .Produces<AuthResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status423Locked);

        auth.MapPost("/refresh", async (RefreshRequest request, IAuthService service, CancellationToken ct) =>
                (await service.RefreshAsync(request.RefreshToken, ct)).ToHttp())
            .Validate<RefreshRequest>()
            .WithSummary("Exchange a refresh token for new tokens (rotation)")
            .Produces<AuthResponse>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        auth.MapPost("/logout", async (LogoutRequest request, IAuthService service, CancellationToken ct) =>
            {
                await service.LogoutAsync(request.RefreshToken, ct);
                return Results.NoContent();
            })
            .Validate<LogoutRequest>()
            .WithSummary("Revoke a refresh token")
            .Produces(StatusCodes.Status204NoContent);

        auth.MapPost("/forgot-password", async (EmailOnlyRequest request, IAuthService service, CancellationToken ct) =>
            {
                await service.ForgotPasswordAsync(request.Email, ct);
                return Results.Accepted();
            })
            .Validate<EmailOnlyRequest>()
            .RequireRateLimiting(RateLimitPolicy)
            .WithSummary("Email a temporary password (always 202)")
            .Produces(StatusCodes.Status202Accepted);

        auth.MapPost("/change-password", async (ChangePasswordRequest request, IAuthService service, ICurrentUser user, CancellationToken ct) =>
                (await service.ChangePasswordAsync(user.UserId!.Value, request, ct)).ToHttp())
            .Validate<ChangePasswordRequest>()
            .RequireAuthorization(AuthorizationPolicies.AllowPendingPasswordChange)
            .WithSummary("Change password; ends other sessions and returns new tokens")
            .Produces<AuthResponse>();

        auth.MapGet("/me", async (IAuthService service, ICurrentUser user, CancellationToken ct) =>
                (await service.GetMeAsync(user.UserId!.Value, ct)).ToHttp())
            .RequireAuthorization(AuthorizationPolicies.AllowPendingPasswordChange)
            .WithSummary("Current user, roles, units and customer profile")
            .Produces<MeResponse>();

        return auth;
    }

    private static ClientInfo Client(HttpContext http) =>
        new(http.Connection.RemoteIpAddress?.ToString(), http.ApiBaseUrl());
}
