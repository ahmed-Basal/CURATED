using System.Net;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;
using MimeKit.Text;

namespace api.Emails;

public interface IEmailService
{
    Task<string> SendAsync(string to, string subject, string htmlContent, CancellationToken ct = default);
}

public sealed class EmailService(
    IConfiguration configuration,
    IHostEnvironment env,
    ILogger<EmailService> logger) : IEmailService
{
    public async Task<string> SendAsync(string to, string subject, string htmlContent, CancellationToken ct = default)
    {
        var from = configuration["EmailSetting:From"]
                   ?? configuration["EmailSetting:Form"]
                   ?? configuration["EmailSetting:form"]
                   ?? "noreply@shopping.local";

        var username = ResolveSmtpUsername(configuration, from);

        var host = configuration["EmailSetting:Host"]
                   ?? configuration["EmailSetting:host"]
                   ?? "smtp.gmail.com";

        var password = configuration["EmailSetting:Password"]
                       ?? configuration["EmailSetting:password"];

        if (env.IsDevelopment() && string.IsNullOrWhiteSpace(password))
        {
            await Task.Delay(250, ct);
            logger.LogInformation(
                "[Simulated Email] To: {To} | Subject: {Subject} | BodyLength: {Length}",
                to, subject, htmlContent.Length);

            return "Simulated in Development (SMTP password not configured).";
        }

        if (string.IsNullOrWhiteSpace(password))
            throw new InvalidOperationException("EmailSetting:Password is not configured.");

        var portRaw = configuration["EmailSetting:Port"] ?? configuration["EmailSetting:port"];
        var port = int.TryParse(portRaw, out var parsed) ? parsed : 587;

        var message = new MimeMessage();
        message.From.Add(MailboxAddress.Parse(from));
        message.To.Add(MailboxAddress.Parse(to));
        message.Subject = subject;
        message.Body = new TextPart(TextFormat.Html) { Text = htmlContent };

        using var smtp = new SmtpClient();
        await smtp.ConnectAsync(host, port, SecureSocketOptions.StartTls, ct);
        await smtp.AuthenticateAsync(username, password, ct);
        await smtp.SendAsync(message, ct);
        await smtp.DisconnectAsync(true, ct);

        return "Sent via SMTP.";
    }

    public static string ResolveSmtpUsername(IConfiguration configuration, string fallbackFrom)
    {
        var configuredUsername = configuration["EmailSetting:Username"]
                                 ?? configuration["EmailSetting:username"];
        return string.IsNullOrWhiteSpace(configuredUsername) ? fallbackFrom : configuredUsername.Trim();
    }
}

public static class EmailTemplates
{
    public static string VerificationEmail(string displayName, string email, string code, string baseUrl)
    {
        var encodedEmail = WebUtility.UrlEncode(email);
        var encodedCode = WebUtility.UrlEncode(code);
        var activationUrl = $"{baseUrl.TrimEnd('/')}/auth/activate?email={encodedEmail}&code={encodedCode}";
        var safeName = WebUtility.HtmlEncode(displayName);

        return $"""
            <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
              <h2 style="color:#111827;margin-top:0;">Welcome, {safeName}!</h2>
              <p style="color:#374151;">Use the verification code below to activate your account (valid for 20 minutes):</p>
              <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#2563eb;margin:16px 0;">{WebUtility.HtmlEncode(code)}</div>
              <p><a href="{activationUrl}" style="display:inline-block;padding:10px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;">Activate Account</a></p>
            </div>
            """;
    }

    public static string PasswordResetEmail(string displayName, string code)
    {
        var safeName = WebUtility.HtmlEncode(displayName);
        return $"""
            <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
              <h2 style="color:#111827;margin-top:0;">Password Reset</h2>
              <p style="color:#374151;">Hi {safeName}, use this code to reset your password (valid for 10 minutes):</p>
              <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#dc2626;margin:16px 0;">{WebUtility.HtmlEncode(code)}</div>
            </div>
            """;
    }

    public static string OrderConfirmationEmail(int orderId, decimal total) =>
        $"""
        <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
          <h2 style="color:#111827;margin-top:0;">Order #{orderId} Confirmed</h2>
          <p style="color:#374151;">Thank you for your order! Your order total is <strong>${total:F2}</strong>.</p>
        </div>
        """;

    public static string PaymentStatusEmail(int orderId, bool succeeded) =>
        succeeded
            ? $"""
              <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
                <h2 style="color:#16a34a;margin-top:0;">Payment Received for Order #{orderId}</h2>
                <p style="color:#374151;">Your payment has been confirmed and your order is being prepared.</p>
              </div>
              """
            : $"""
              <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
                <h2 style="color:#dc2626;margin-top:0;">Payment Failed for Order #{orderId}</h2>
                <p style="color:#374151;">Your payment could not be processed. Please try again.</p>
              </div>
              """;

    public static string NewsletterWelcomeEmail(string email) =>
        $"""
        <div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
          <h2 style="color:#1a1c1e;margin-top:0;">Welcome to CURATED Private Releases</h2>
          <p style="color:#374151;">You are now subscribed with <strong>{WebUtility.HtmlEncode(email)}</strong>. You will receive early access to seasonal drops and studio capsules.</p>
        </div>
        """;
}
