using System.Net;
using LIMS.Application.Abstractions;

namespace LIMS.Infrastructure.Email;

/// <summary>Plain HTML emails for the auth flows. Wording to be reviewed by BKPT.</summary>
public static class EmailTemplates
{
    private const string SystemName = "Integrated Technical Services System (ITSS / SPTB)";

    public static EmailMessage VerifyEmail(string to, string firstName, string verifyUrl) => new(
        to,
        "Verify your email address - ITSS / SPTB",
        Wrap(firstName,
            $"""
            <p>Thank you for registering with the {SystemName}, Malaysian Rubber Board.</p>
            <p>Please confirm your email address to activate your account:</p>
            <p><a href="{E(verifyUrl)}">Verify my email address</a></p>
            <p>If you did not register, you can ignore this email.</p>
            """));

    public static EmailMessage TemporaryPassword(string to, string firstName, string password, int validMinutes, string loginUrl) => new(
        to,
        "Your temporary password - ITSS / SPTB",
        Wrap(firstName,
            $"""
            <p>A new password was requested for your account.</p>
            <p>Temporary password: <strong style="font-family:monospace">{E(password)}</strong></p>
            <p>It is valid for {validMinutes} minutes. You will be asked to choose a new password after signing in at
            <a href="{E(loginUrl)}">{E(loginUrl)}</a>.</p>
            <p>Your current password keeps working. If you did not request this, ignore this email.</p>
            """));

    public static EmailMessage StaffAccountCreated(string to, string firstName, string userName, string password, string loginUrl) => new(
        to,
        "Your ITSS / SPTB staff account",
        Wrap(firstName,
            $"""
            <p>An account has been created for you in the {SystemName}.</p>
            <p>User ID: <strong>{E(userName)}</strong><br>
            Password: <strong style="font-family:monospace">{E(password)}</strong></p>
            <p>Sign in at <a href="{E(loginUrl)}">{E(loginUrl)}</a>. You will be asked to choose a new password.</p>
            """));

    private static string Wrap(string firstName, string body) =>
        $"""
        <div style="font-family:Arial,sans-serif;font-size:14px;color:#222">
        <p>Dear {E(firstName)},</p>
        {body}
        <p>Regards,<br>Bahagian Kualiti dan Perkhidmatan Teknikal (BKPT)<br>Lembaga Getah Malaysia</p>
        <p style="color:#888;font-size:12px">This is an automated message. Please do not reply.</p>
        </div>
        """;

    private static string E(string value) => WebUtility.HtmlEncode(value);
}
