using api.Shared;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using Microsoft.EntityFrameworkCore;

namespace api.Products.Commands;

public static class UpdateProduct
{
    public sealed class Request
    {
        public string? Name { get; set; }
        public string? Description { get; set; }
        public string? Brand { get; set; }
        public string? Material { get; set; }
        public decimal? NewPrice { get; set; }
        public decimal? OldPrice { get; set; }
        public int? StockQuantity { get; set; }
        public List<string>? Colors { get; set; }
        public List<string>? Sizes { get; set; }
        public string? CouponCode { get; set; }
        public decimal? CouponDiscountPercent { get; set; }
        public int? CategoryId { get; set; }
        public IFormFile? Photo { get; set; }
    }

    public sealed record Command(int Id, Request Body) : ICommand<ApiResponse>;

    public sealed class Validator : AbstractValidator<Request>
    {
        public Validator()
        {
            RuleFor(x => x.Name).MaximumLength(200).When(x => x.Name is not null);
            RuleFor(x => x.Brand).MaximumLength(100).When(x => x.Brand is not null);
            RuleFor(x => x.Material).MaximumLength(200).When(x => x.Material is not null);
            RuleFor(x => x.NewPrice).GreaterThan(0).When(x => x.NewPrice.HasValue);
            RuleFor(x => x.OldPrice).GreaterThanOrEqualTo(0).When(x => x.OldPrice.HasValue);
            RuleFor(x => x.StockQuantity).GreaterThanOrEqualTo(0).When(x => x.StockQuantity.HasValue);
            RuleFor(x => x.CouponCode).MaximumLength(50).When(x => x.CouponCode is not null);
            RuleFor(x => x.CouponDiscountPercent).InclusiveBetween(0m, 90m).When(x => x.CouponDiscountPercent.HasValue);
            RuleFor(x => x.CategoryId).GreaterThan(0).When(x => x.CategoryId.HasValue);
        }
    }

    public sealed class Handler(AppDbContext db, IImageStorage imageStorage, IOutputCacheStore cache)
        : ICommandHandler<Command, ApiResponse>
    {
        public async Task<Result<ApiResponse>> HandleAsync(Command command, CancellationToken ct = default)
        {
            var product = await db.Products
                .Include(p => p.Photos)
                .FirstOrDefaultAsync(p => p.Id == command.Id, ct);

            if (product is null)
                return Result<ApiResponse>.NotFound($"Product with id={command.Id} was not found.");

            var request = command.Body;
            if (request.Photo is { Length: > 0 })
            {
                var (isValid, _, error) = ImageStorage.ValidateImage(request.Photo);
                if (!isValid)
                    return Result<ApiResponse>.BadRequest(error ?? "Invalid image upload.");
            }

            if (request.CategoryId.HasValue)
            {
                var categoryExists = await db.Categories.AnyAsync(c => c.Id == request.CategoryId.Value, ct);
                if (!categoryExists)
                    return Result<ApiResponse>.BadRequest("Category not found.");

                product.CategoryId = request.CategoryId.Value;
            }

            if (!string.IsNullOrWhiteSpace(request.Name))
                product.Name = request.Name.Trim();

            if (!string.IsNullOrWhiteSpace(request.Description))
                product.Description = request.Description.Trim();

            if (request.Brand is not null)
                product.Brand = request.Brand.Trim();

            if (request.Material is not null)
                product.Material = request.Material.Trim();

            if (request.NewPrice.HasValue)
                product.NewPrice = request.NewPrice.Value;

            if (request.OldPrice.HasValue)
                product.OldPrice = request.OldPrice.Value;

            if (request.StockQuantity.HasValue)
                product.StockQuantity = request.StockQuantity.Value;

            if (request.Colors is not null)
                product.Colors = request.Colors.Where(c => !string.IsNullOrWhiteSpace(c)).Select(c => c.Trim()).Distinct().ToList();

            if (request.Sizes is not null)
                product.Sizes = request.Sizes.Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Trim()).Distinct().ToList();

            if (request.CouponCode is not null)
            {
                var code = request.CouponCode.Trim().ToUpperInvariant();
                product.CouponCode = string.IsNullOrEmpty(code) ? null : code;
                if (string.IsNullOrEmpty(code))
                    product.CouponDiscountPercent = 0m;
            }

            if (request.CouponDiscountPercent.HasValue)
                product.CouponDiscountPercent = string.IsNullOrEmpty(product.CouponCode) ? 0m : Math.Clamp(request.CouponDiscountPercent.Value, 0m, 90m);

            List<string> oldPhotoPaths = [];
            string? newlySavedPath = null;

            if (request.Photo is { Length: > 0 })
            {
                oldPhotoPaths = product.Photos.Select(p => p.ImageName).ToList();
                newlySavedPath = await imageStorage.SaveImageAsync(request.Photo, "products", ct);

                db.Photos.RemoveRange(product.Photos);
                if (!string.IsNullOrEmpty(newlySavedPath))
                {
                    product.Photos.Add(new Photo
                    {
                        ImageName = newlySavedPath,
                        ProductId = product.Id
                    });
                }
            }

            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch
            {
                if (!string.IsNullOrEmpty(newlySavedPath))
                    await imageStorage.DeleteImageAsync(newlySavedPath, CancellationToken.None);
                throw;
            }

            // Delete old files strictly AFTER DB commit succeeds.
            foreach (var oldPath in oldPhotoPaths)
                await imageStorage.DeleteImageAsync(oldPath, ct);

            await cache.EvictByTagAsync("catalog", ct);

            return Result<ApiResponse>.Success(new ApiResponse(200, "Product has been updated."));
        }
    }

    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPut("/products/{id:int}", async (
                int id,
                [FromForm] Request request,
                ICommandHandler<Command, ApiResponse> handler,
                CancellationToken ct) =>
            {
                var result = await handler.HandleAsync(new Command(id, request), ct);
                return result.ToHttpResult();
            })
            .WithTags("Products")
            .RequireAuthorization("AdminOnly")
            .WithValidation<Request>()
            .DisableAntiforgery()
            .Produces<ApiResponse>()
            .Produces<ApiResponse>(StatusCodes.Status404NotFound)
            .ProducesValidationProblem();
        }
    }
}
