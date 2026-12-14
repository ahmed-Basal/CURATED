using System.Security.Cryptography;
using api.Emails;
using api.Shared;
using FluentValidation;
using Hangfire;
using Microsoft.AspNetCore.Identity;

namespace api.Account.Commands;

public static class ResendVerificationEmail
{
    public sealed record Command(string Email) : ICommand<Response>;

    public sealed record Response(string Message, string EmailTrackingId);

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
        EmailEventBroadcaster broadcaster,
        IConfiguration configuration) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var user = await userManager.FindByEmailAsync(command.Email.Trim());
            if (user is null)
                return Result<Response>.BadRequest("User not found.");

            if (user.EmailConfirmed)
                return Result<Response>.BadRequest("Account is already confirmed.");

            var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();
            user.VerificationCode = VerificationCodeHelper.FormatEmailCode(code);
            user.CodeExpiry = DateTime.UtcNow.AddMinutes(20);

            await userManager.UpdateAsync(user);

            var baseUrl = configuration["EmailSetting:BaseUrl"] ?? "https://localhost:5239";
            var html = EmailTemplates.VerificationEmail(user.DisplayName, user.Email!, code, baseUrl);
            var trackingId = EmailBackgroundJob.Enqueue(jobs, broadcaster, user.Email!, "Verify Your Account", html);

            return Result<Response>.Success(new Response("Verification email queued.", trackingId));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/resend-verification", async (
                Command command,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                return result.ToAcceptedResult();
            })
            .WithTags("Account")
            .RequireRateLimiting("auth")
            .WithValidation<Command>()
            .Produces<Response>(StatusCodes.Status202Accepted)
            .ProducesValidationProblem();
        }
    }
}
