using System.Security.Cryptography;
using api.Emails;
using api.Shared;
using FluentValidation;
using Hangfire;
using Microsoft.AspNetCore.Identity;

namespace api.Account.Commands;

public static class ForgotPassword
{
    public sealed record Command(string Email) : ICommand<Response>;

    // Never return the reset code in HTTP responses.
    public sealed record Response(string Message, string? EmailTrackingId = null);

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Email).NotEmpty().EmailAddress();
        }
    }

    public sealed class Handler(
        UserManager<AppUser> userManager,
        IBackgroundJobClient jobs,
        EmailEventBroadcaster broadcaster) : ICommandHandler<Command, Response>
    {
        private const string GenericMessage = "If an account exists for that email, a password reset code has been queued for delivery.";

        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var user = await userManager.FindByEmailAsync(command.Email.Trim());
            if (user is null)
                return Result<Response>.Success(new Response(GenericMessage));

            var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            user.VerificationCode = VerificationCodeHelper.FormatPasswordResetCode(code);
            user.CodeExpiry = DateTime.UtcNow.AddMinutes(10);

            await userManager.UpdateAsync(user);

            var html = EmailTemplates.PasswordResetEmail(user.DisplayName, code);
            var trackingId = EmailBackgroundJob.Enqueue(jobs, broadcaster, user.Email!, "Reset Your Password", html);

            return Result<Response>.Success(new Response(GenericMessage, trackingId));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/forgot-password", async (
                Command command,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                return result.ToHttpResult();
            })
            .WithTags("Account")
            .RequireRateLimiting("auth")
            .WithValidation<Command>()
            .Produces<Response>()
            .ProducesValidationProblem();
        }
    }
}
