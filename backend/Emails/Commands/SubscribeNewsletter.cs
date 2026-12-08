using api.Shared;
using FluentValidation;
using Hangfire;

namespace api.Emails.Commands;

public static class SubscribeNewsletter
{
    public sealed record Command(string Email) : ICommand<Response>;

    public sealed record Response(string TrackingId, string Status, string Email);

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Email).NotEmpty().EmailAddress();
        }
    }

    public sealed class Handler(IBackgroundJobClient jobs, EmailEventBroadcaster broadcaster)
        : ICommandHandler<Command, Response>
    {
        public Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var email = command.Email.Trim();
            var trackingId = EmailBackgroundJob.Enqueue(
                jobs,
                broadcaster,
                email,
                "Welcome to CURATED Private Releases",
                EmailTemplates.NewsletterWelcomeEmail(email));

            return Task.FromResult(Result<Response>.Success(new Response(trackingId, "queued", email)));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/emails/subscribe", async (
                Command command,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                return result.ToAcceptedResult();
            })
            .WithTags("Emails")
            .WithValidation<Command>()
            .Produces<Response>(StatusCodes.Status202Accepted)
            .ProducesValidationProblem();
        }
    }
}
