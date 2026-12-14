using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using api.Account;
using api.Categories;
using api.Products;
using api.Shared;
using backend.Tests.Infrastructure;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;

namespace backend.Tests;

public sealed class CatalogAndMediaTests
{
    private static readonly byte[] ValidPngBytes = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D];
    private static readonly byte[] ValidJpegBytes = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46];
    private static readonly byte[] ValidWebpBytes = [(byte)'R', (byte)'I', (byte)'F', (byte)'F', 0x10, 0x00, 0x00, 0x00, (byte)'W', (byte)'E', (byte)'B', (byte)'P'];

    private static IFormFile MakeFormFile(byte[] content, string fileName, string contentType)
    {
        var ms = new MemoryStream(content);
        return new FormFile(ms, 0, content.Length, "Photos", fileName)
        {
            Headers = new HeaderDictionary(),
            ContentType = contentType
        };
    }

    [Fact]
    public void ImageStorage_ValidatesMagicBytes_AcceptsJpegPngWebp_AndRejectsSpoofedOrSvgFiles()
    {
        Assert.True(ImageStorage.ValidateImage(MakeFormFile(ValidPngBytes, "coat.png", "image/png")).IsValid);
        Assert.True(ImageStorage.ValidateImage(MakeFormFile(ValidJpegBytes, "coat.jpg", "image/jpeg")).IsValid);
        Assert.True(ImageStorage.ValidateImage(MakeFormFile(ValidWebpBytes, "coat.webp", "image/webp")).IsValid);

        // SVG XSS payload rejected
        var svgBytes = Encoding.UTF8.GetBytes("<svg onload=alert(1)></svg>");
        Assert.False(ImageStorage.ValidateImage(MakeFormFile(svgBytes, "xss.svg", "image/svg+xml")).IsValid);

        // HTML renamed to .jpg rejected by magic-byte check
        var htmlBytes = Encoding.UTF8.GetBytes("<html><script>alert(1)</script></html>");
        Assert.False(ImageStorage.ValidateImage(MakeFormFile(htmlBytes, "fake.jpg", "image/jpeg")).IsValid);

        // PNG bytes with .jpg extension rejected (mismatch)
        Assert.False(ImageStorage.ValidateImage(MakeFormFile(ValidPngBytes, "mismatch.jpg", "image/jpeg")).IsValid);

        // Oversized (> 5 MB) rejected
        var oversized = new byte[ImageStorage.MaxImageSizeBytes + 1];
        ValidJpegBytes.CopyTo(oversized, 0);
        Assert.False(ImageStorage.ValidateImage(MakeFormFile(oversized, "huge.jpg", "image/jpeg")).IsValid);
    }

    [Fact]
    public async Task ImageStorage_DeleteImage_BlocksPathTraversalOutsideImagesFolder()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var storage = factory.Services.GetRequiredService<ImageStorage>();

        // Create a sensitive file outside wwwroot/images
        var outsideFile = Path.Combine(factory.TempWebRoot, "keep-me.txt");
        await File.WriteAllTextAsync(outsideFile, "important");

        storage.DeleteImage("/images/../keep-me.txt");
        storage.DeleteImage("../keep-me.txt");

        Assert.True(File.Exists(outsideFile), "Path traversal MUST NOT delete files outside wwwroot/images!");
    }

    [Fact]
    public async Task CreateProduct_RejectsSpoofedImageUpload_With400_AndAcceptsValidPng()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, adminClient) = await factory.CreateAuthenticatedUserAsync("catalog-admin@curated.test", role: Roles.Admin);

        // Create category
        var catRes = await adminClient.PostAsJsonAsync("/api/v1/categories", new { name = "Outerwear", description = "Coats" });
        Assert.Equal(HttpStatusCode.Created, catRes.StatusCode);
        using var catDoc = JsonDocument.Parse(await catRes.Content.ReadAsStringAsync());
        var catId = catDoc.RootElement.GetProperty("id").GetInt32();

        // Attempt upload with spoofed HTML-as-JPG
        using var badForm = new MultipartFormDataContent();
        badForm.Add(new StringContent("Spoofed Coat"), "Name");
        badForm.Add(new StringContent("Bad file"), "Description");
        badForm.Add(new StringContent("250"), "NewPrice");
        badForm.Add(new StringContent("0"), "OldPrice");
        badForm.Add(new StringContent("5"), "StockQuantity");
        badForm.Add(new StringContent(catId.ToString()), "CategoryId");
        var badFile = new ByteArrayContent(Encoding.UTF8.GetBytes("<script>alert(1)</script>"));
        badFile.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        badForm.Add(badFile, "Photos", "evil.jpg");

        var badRes = await adminClient.PostAsync("/api/v1/products", badForm);
        Assert.Equal(HttpStatusCode.BadRequest, badRes.StatusCode);

        // Valid PNG succeeds
        using var goodForm = new MultipartFormDataContent();
        goodForm.Add(new StringContent("Cashmere Coat"), "Name");
        goodForm.Add(new StringContent("Pure Italian cashmere"), "Description");
        goodForm.Add(new StringContent("890"), "NewPrice");
        goodForm.Add(new StringContent("990"), "OldPrice");
        goodForm.Add(new StringContent("10"), "StockQuantity");
        goodForm.Add(new StringContent(catId.ToString()), "CategoryId");
        var goodFile = new ByteArrayContent(ValidPngBytes);
        goodFile.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        goodForm.Add(goodFile, "Photos", "coat.png");

        var goodRes = await adminClient.PostAsync("/api/v1/products", goodForm);
        Assert.Equal(HttpStatusCode.Created, goodRes.StatusCode);
    }

    [Fact]
    public async Task DeleteCategory_Returns409ConflictWhenNonEmpty_AndSucceedsWhenEmpty()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, adminClient) = await factory.CreateAuthenticatedUserAsync("cat-admin@curated.test", role: Roles.Admin);

        int catId;
        int productId;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var cat = new Category { Name = "Knitwear", Description = "Fine knits" };
            db.Categories.Add(cat);
            await db.SaveChangesAsync();
            catId = cat.Id;

            var prod = new Product
            {
                Name = "Merino Sweater",
                Description = "Warm wool",
                Brand = "Curated",
                NewPrice = 180m,
                StockQuantity = 8,
                CategoryId = catId
            };
            db.Products.Add(prod);
            await db.SaveChangesAsync();
            productId = prod.Id;
        }

        // Cannot delete non-empty category (409 Conflict)
        var blockedRes = await adminClient.DeleteAsync($"/api/v1/categories/{catId}");
        Assert.Equal(HttpStatusCode.Conflict, blockedRes.StatusCode);

        // Delete product first, then category deletion succeeds
        var delProd = await adminClient.DeleteAsync($"/api/v1/products/{productId}");
        Assert.Equal(HttpStatusCode.OK, delProd.StatusCode);

        var delCat = await adminClient.DeleteAsync($"/api/v1/categories/{catId}");
        Assert.Equal(HttpStatusCode.OK, delCat.StatusCode);
    }

    [Fact]
    public async Task GetProducts_EscapesSqlLikeWildcards_SoPercentDoesNotMatchEverything()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var cat = new Category { Name = "Shirting", Description = "Shirts" };
            db.Categories.Add(cat);
            await db.SaveChangesAsync();

            db.Products.AddRange(
                new Product { Name = "100% Silk Shirt", Description = "Pure silk", Brand = "Atelier", NewPrice = 200m, StockQuantity = 5, CategoryId = cat.Id },
                new Product { Name = "Linen Jacket", Description = "Summer weave", Brand = "Atelier", NewPrice = 300m, StockQuantity = 5, CategoryId = cat.Id }
            );
            await db.SaveChangesAsync();
        }

        var client = factory.CreateClient();
        var res = await client.GetAsync("/api/v1/products?search=" + Uri.EscapeDataString("100%"));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);

        using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
        var data = doc.RootElement.GetProperty("data");
        Assert.Equal(1, data.GetArrayLength());
        Assert.Equal("100% Silk Shirt", data[0].GetProperty("name").GetString());
    }

    [Fact]
    public async Task CreatePresignedUpload_RequiresAdmin_ValidatesMetadata_AndReturns400OnLocalStorage()
    {
        await using var factory = new CuratedApiFactory();
        await factory.InitializeAsync();
        var (_, _, _, customerClient) = await factory.CreateAuthenticatedUserAsync("cust-presign@curated.test", role: Roles.Customer);
        var (_, _, _, adminClient) = await factory.CreateAuthenticatedUserAsync("admin-presign@curated.test", role: Roles.Admin);

        var forbidden = await customerClient.PostAsJsonAsync("/api/v1/media/presign", new
        {
            folder = "products",
            fileName = "coat.webp",
            contentType = "image/webp",
            contentLength = 102400
        });
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);

        // LocalDisk storage does not issue S3 pre-signed URLs -> clean 400
        var localRes = await adminClient.PostAsJsonAsync("/api/v1/media/presign", new
        {
            folder = "products",
            fileName = "coat.webp",
            contentType = "image/webp",
            contentLength = 102400
        });
        Assert.Equal(HttpStatusCode.BadRequest, localRes.StatusCode);

        // Invalid extension rejected by FluentValidation
        var invalidExt = await adminClient.PostAsJsonAsync("/api/v1/media/presign", new
        {
            folder = "products",
            fileName = "evil.svg",
            contentType = "image/svg+xml",
            contentLength = 1024
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidExt.StatusCode);
    }
}
