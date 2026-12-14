using System.Security.Cryptography;
using api.Emails;
using api.Shared;
using FluentValidation;
using Hangfire;
using Microsoft.AspNetCore.Identity;

namespace api.Account.Commands;

public static class Register
{
    public sealed record Command(string Email, string UserName, string DisplayName, string Password) : ICommand<Response>;

    public sealed record Response(string Message, string EmailTrackingId);

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Email).NotEmpty().EmailAddress();
            RuleFor(x => x.UserName).NotEmpty().MinimumLength(3).MaximumLength(50);
            RuleFor(x => x.DisplayName).NotEmpty().MaximumLength(100);
            RuleFor(x => x.Password).NotEmpty().MinimumLength(6);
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
            var email = command.Email.Trim();
            var userName = command.UserName.Trim();

            if (await userManager.FindByEmailAsync(email) is not null)
                return Result<Response>.BadRequest("This email is already registered.");

            if (await userManager.FindByNameAsync(userName) is not null)
                return Result<Response>.BadRequest("This username already exists.");

            var code = RandomNumberGenerator.GetInt32(100000, 1000000).ToString();

            var user = new AppUser
            {
                DisplayName = command.DisplayName.Trim(),
                Email = email,
                UserName = userName,
                EmailConfirmed = false,
                IsFirstLogin = true,
                VerificationCode = VerificationCodeHelper.FormatEmailCode(code),
                CodeExpiry = DateTime.UtcNow.AddMinutes(20)
            };

            var result = await userManager.CreateAsync(user, command.Password);
            if (!result.Succeeded)
            {
                var error = result.Errors.FirstOrDefault()?.Description ?? "Registration failed.";
                return Result<Response>.BadRequest(error);
            }

            await userManager.AddToRoleAsync(user, Roles.Customer);

            var baseUrl = configuration["EmailSetting:BaseUrl"] ?? "https://localhost:5239";
            var html = EmailTemplates.VerificationEmail(user.DisplayName, user.Email!, code, baseUrl);
            var trackingId = EmailBackgroundJob.Enqueue(jobs, broadcaster, user.Email!, "Verify Your Account", html);

            return Result<Response>.Success(new Response(
                "Account created successfully. Verification email has been queued.",
                trackingId));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/auth/register", async (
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
