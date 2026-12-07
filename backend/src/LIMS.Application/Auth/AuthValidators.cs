using FluentValidation;
using LIMS.Application.Staff;
using LIMS.Domain.Identity;

namespace LIMS.Application.Auth;

internal static class Rules
{
    public const int NameMax = 100;
    public const int EmailMax = 256;

    public static IRuleBuilderOptions<T, string> ValidEmail<T>(this IRuleBuilder<T, string> rule) =>
        rule.NotEmpty().MaximumLength(EmailMax).EmailAddress();

    public static IRuleBuilderOptions<T, string> PersonName<T>(this IRuleBuilder<T, string> rule) =>
        rule.NotEmpty().MaximumLength(NameMax);
}

public sealed class RegisterCustomerRequestValidator : AbstractValidator<RegisterCustomerRequest>
{
    public RegisterCustomerRequestValidator()
    {
        RuleFor(x => x.FirstName).PersonName();
        RuleFor(x => x.LastName).PersonName();
        RuleFor(x => x.Email).ValidEmail();
        RuleFor(x => x.Password).NotEmpty(); // strength rules are enforced by Identity (see contract)
        RuleFor(x => x.CountryIso).NotEmpty().Length(2).Matches("^[A-Za-z]{2}$");
        RuleFor(x => x.DialCode).NotEmpty().MaximumLength(8).Matches(@"^\+\d{1,4}$");
        RuleFor(x => x.ContactNumber).NotEmpty().MaximumLength(20).Matches(@"^[0-9 \-]+$");
        RuleFor(x => x.Company).NotEmpty().MaximumLength(200);
        RuleFor(x => x.AddressLine1).NotEmpty().MaximumLength(200);
        RuleFor(x => x.AddressLine2).MaximumLength(200);
        RuleFor(x => x.Postcode).NotEmpty().MaximumLength(20);
        RuleFor(x => x.City).NotEmpty().MaximumLength(100);
        RuleFor(x => x.State).NotEmpty().MaximumLength(100);
        RuleFor(x => x.MyLesenId).MaximumLength(50);
    }
}

public sealed class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(x => x.Email).NotEmpty().MaximumLength(Rules.EmailMax);
        RuleFor(x => x.Password).NotEmpty();
    }
}

public sealed class StaffLoginRequestValidator : AbstractValidator<StaffLoginRequest>
{
    public StaffLoginRequestValidator()
    {
        RuleFor(x => x.Login).NotEmpty().MaximumLength(Rules.EmailMax);
        RuleFor(x => x.Password).NotEmpty();
    }
}

public sealed class RefreshRequestValidator : AbstractValidator<RefreshRequest>
{
    public RefreshRequestValidator() => RuleFor(x => x.RefreshToken).NotEmpty().MaximumLength(200);
}

public sealed class LogoutRequestValidator : AbstractValidator<LogoutRequest>
{
    public LogoutRequestValidator() => RuleFor(x => x.RefreshToken).NotEmpty().MaximumLength(200);
}

public sealed class VerifyEmailRequestValidator : AbstractValidator<VerifyEmailRequest>
{
    public VerifyEmailRequestValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
        RuleFor(x => x.Token).NotEmpty().MaximumLength(2000);
    }
}

public sealed class EmailOnlyRequestValidator : AbstractValidator<EmailOnlyRequest>
{
    public EmailOnlyRequestValidator() => RuleFor(x => x.Email).ValidEmail();
}

public sealed class ChangePasswordRequestValidator : AbstractValidator<ChangePasswordRequest>
{
    public ChangePasswordRequestValidator()
    {
        RuleFor(x => x.CurrentPassword).NotEmpty();
        RuleFor(x => x.NewPassword).NotEmpty()
            .NotEqual(x => x.CurrentPassword).WithMessage("New password must differ from the current password.");
    }
}

public sealed class CreateStaffRequestValidator : AbstractValidator<CreateStaffRequest>
{
    public CreateStaffRequestValidator()
    {
        RuleFor(x => x.Email).ValidEmail();
        RuleFor(x => x.FirstName).PersonName();
        RuleFor(x => x.LastName).PersonName();
        RuleFor(x => x.StaffId).MaximumLength(50).Matches("^[A-Za-z0-9._-]+$").When(x => x.StaffId is not null);
        RuleFor(x => x.Roles).NotEmpty();
        RuleForEach(x => x.Roles).Must(r => RoleNames.StaffRoles.Contains(r))
            .WithMessage($"Role must be one of: {string.Join(", ", RoleNames.StaffRoles)}.");
        RuleFor(x => x.UnitIds).NotNull();
    }
}

public sealed class UpdateStaffRequestValidator : AbstractValidator<UpdateStaffRequest>
{
    public UpdateStaffRequestValidator()
    {
        RuleFor(x => x.FirstName).PersonName();
        RuleFor(x => x.LastName).PersonName();
        RuleFor(x => x.Roles).NotEmpty();
        RuleForEach(x => x.Roles).Must(r => RoleNames.StaffRoles.Contains(r))
            .WithMessage($"Role must be one of: {string.Join(", ", RoleNames.StaffRoles)}.");
        RuleFor(x => x.UnitIds).NotNull();
    }
}
