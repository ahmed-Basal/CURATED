using api.Shared;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;

namespace api.Products.Commands;

public static class CreateProduct
{
    public sealed class Command : ICommand<Response>
    {
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string? Brand { get; set; }
        public string? Material { get; set; }
        public decimal NewPrice { get; set; }
        public decimal OldPrice { get; set; }
        public int StockQuantity { get; set; }
        public List<string>? Colors { get; set; }
        public List<string>? Sizes { get; set; }
        public string? CouponCode { get; set; }
        public decimal CouponDiscountPercent { get; set; }
        public int CategoryId { get; set; }
        public IFormFileCollection? Photos { get; set; }
    }

    public sealed record Response(int Id, string Name);

    public sealed class Validator : AbstractValidator<Command>
    {
        public Validator()
        {
            RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
            RuleFor(x => x.Description).NotEmpty();
            RuleFor(x => x.Brand).MaximumLength(100).When(x => x.Brand is not null);
            RuleFor(x => x.Material).MaximumLength(200).When(x => x.Material is not null);
            RuleFor(x => x.NewPrice).GreaterThan(0);
            RuleFor(x => x.OldPrice).GreaterThanOrEqualTo(0);
            RuleFor(x => x.StockQuantity).GreaterThanOrEqualTo(0);
            RuleFor(x => x.CouponCode).MaximumLength(50).When(x => x.CouponCode is not null);
            RuleFor(x => x.CouponDiscountPercent).InclusiveBetween(0m, 90m);
            RuleFor(x => x.CategoryId).GreaterThan(0);
        }
    }

    public sealed class Handler(AppDbContext db, IImageStorage imageStorage, IOutputCacheStore cache)
        : ICommandHandler<Command, Response>
    {
        public async Task<Result<Response>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var categoryExists = await db.Categories.AnyAsync(c => c.Id == command.CategoryId, ct);
            if (!categoryExists)
                return Result<Response>.BadRequest("Category not found.");

            if (command.Photos is { Count: > 0 })
            {
                foreach (var file in command.Photos)
                {
                    var (isValid, _, error) = ImageStorage.ValidateImage(file);
                    if (!isValid)
                        return Result<Response>.BadRequest(error ?? "Invalid image upload.");
                }
            }

            var product = new Product
            {
                Name = command.Name.Trim(),
                Description = command.Description.Trim(),
                Brand = command.Brand?.Trim() ?? string.Empty,
                Material = command.Material?.Trim() ?? string.Empty,
                NewPrice = command.NewPrice,
                OldPrice = command.OldPrice,
                StockQuantity = command.StockQuantity,
                Colors = command.Colors?.Where(c => !string.IsNullOrWhiteSpace(c)).Select(c => c.Trim()).Distinct().ToList() ?? [],
                Sizes = command.Sizes?.Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Trim()).Distinct().ToList() ?? [],
                CouponCode = string.IsNullOrWhiteSpace(command.CouponCode) ? null : command.CouponCode.Trim().ToUpperInvariant(),
                CouponDiscountPercent = string.IsNullOrWhiteSpace(command.CouponCode) ? 0m : Math.Clamp(command.CouponDiscountPercent, 0m, 90m),
                CategoryId = command.CategoryId
            };

            List<string> savedPaths = [];
            if (command.Photos is { Count: > 0 })
            {
                savedPaths = await imageStorage.SaveImagesAsync(command.Photos, "products", ct);
                product.Photos = savedPaths.Select(path => new Photo { ImageName = path }).ToList();
            }

            db.Products.Add(product);
            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch
            {
                foreach (var path in savedPaths)
                    await imageStorage.DeleteImageAsync(path, CancellationToken.None);
                throw;
            }

            await cache.EvictByTagAsync("catalog", ct);

            return Result<Response>.Success(new Response(product.Id, product.Name));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost("/products", async (
                [FromForm] Command command,
                ICommandHandler<Command, Response> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(command, ct);
                return result.ToCreatedResult(r => $"/api/v1/products/{r.Id}");
            })
            .WithTags("Products")
            .RequireAuthorization("AdminOnly")
            .WithValidation<Command>()
            .DisableAntiforgery()
            .Produces<Response>(StatusCodes.Status201Created)
            .ProducesValidationProblem();
        }
    }
}
