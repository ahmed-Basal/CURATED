using api.Shared;
using FluentValidation;

namespace api.Products.Commands;

public static class CreatePresignedUpload
{
    public sealed record Command(string Folder, string FileName, string ContentType, long ContentLength) : ICommand<Response>;

    public sealed record Response(string UploadUrl, string PublicUrl, string Key, DateTime ExpiresAtUtc);

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Folder).NotEmpty().MaximumLength(50);
            RuleFor(x => x.FileName).NotEmpty().MaximumLength(255);
            RuleFor(x => x.ContentType).NotEmpty().MaximumLength(100);
            RuleFor(x => x.ContentLength).InclusiveBetween(1, ImageStorage.MaxImageSizeBytes);
        }
    }

    public sealed class Handler(IImageStorage imageStorage) : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var (isValid, _, error) = ImageStorage.ValidateUploadMetadata(command.FileName, command.ContentType, command.ContentLength);
            if (!isValid)
                return Result<Response>.BadRequest(error ?? "Invalid upload metadata.");

            var presigned = await imageStorage.CreatePresignedUploadUrlAsync(
                command.Folder,
                command.FileName,
                command.ContentType,
                command.ContentLength,
                ct);

            if (presigned is null)
            {
                return Result<Response>.BadRequest(
                    "Direct pre-signed uploads require Storage:Provider=S3 (Cloudflare R2 / MinIO / AWS S3).");
            }

            return Result<Response>.Success(new Response(
                presigned.UploadUrl,
                presigned.PublicUrl,
                presigned.Key,
                presigned.ExpiresAtUtc));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/media/presign", async (
                Command command,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                return result.ToHttpResult();
            })
            .WithTags("Products")
            .RequireAuthorization("AdminOnly")
            .WithValidation<Command>()
            .Produces<Response>()
            .Produces<ApiResponse>(StatusCodes.Status400BadRequest);
        }
    }
}
