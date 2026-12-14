using api.Shared;
using FluentValidation;
using Hangfire;

namespace api.Emails.Commands;

public static class SendEmail
{
    public sealed record Command(string To, string Subject, string HtmlBody) : ICommand<Response>;

    public sealed record Response(string TrackingId, string Status, string To, string Subject);

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.To).NotEmpty().EmailAddress();
            RuleFor(x => x.Subject).NotEmpty().MaximumLength(200);
            RuleFor(x => x.HtmlBody).NotEmpty();
        }
    }

    public sealed class Handler(IBackgroundJobClient jobs, EmailEventBroadcaster broadcaster)
        : ICommandHandler<Command, Response>
    {
        public Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var to = command.To.Trim();
            var subject = command.Subject.Trim();
            var trackingId = EmailBackgroundJob.Enqueue(jobs, broadcaster, to, subject, command.HtmlBody);

            return Task.FromResult(Result<Response>.Success(
                new Response(trackingId, "queued", to, subject)));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/emails/send", async (
                Command command,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                return result.ToAcceptedResult();
            })
            .WithTags("Emails")
            .RequireAuthorization("AdminOnly")
            .WithValidation<Command>()
            .Produces<Response>(StatusCodes.Status202Accepted)
            .ProducesValidationProblem();
        }
    }
}
