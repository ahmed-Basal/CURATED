using Amazon;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;

namespace api.Shared;

public sealed record PresignedUploadResult(
    string UploadUrl,
    string PublicUrl,
    string Key,
    DateTime ExpiresAtUtc);

public interface IImageStorage
{
    Task<string?> SaveImageAsync(IFormFile? file, string folder, CancellationToken ct = default);
    Task<List<string>> SaveImagesAsync(IFormFileCollection? files, string folder, CancellationToken ct = default);
    Task DeleteImageAsync(string? relativeOrPublicUrl, CancellationToken ct = default);
    Task<PresignedUploadResult?> CreatePresignedUploadUrlAsync(
        string folder,
        string fileName,
        string contentType,
        long contentLength,
        CancellationToken ct = default);
}

public sealed class ImageStorage(IWebHostEnvironment env) : IImageStorage
{
    public const long MaxImageSizeBytes = 5 * 1024 * 1024; // 5 MB

    internal static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".jpg", ".jpeg", ".png", ".webp"
    };

    internal static readonly HashSet<string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg", "image/jpg", "image/png", "image/webp"
    };

    private string WebRoot =>
        string.IsNullOrWhiteSpace(env.WebRootPath)
            ? Path.Combine(env.ContentRootPath, "wwwroot")
            : env.WebRootPath;

    public static (bool IsValid, string? CanonicalExtension, string? ErrorMessage) ValidateImage(IFormFile? file)
    {
        if (file is null || file.Length == 0)
            return (false, null, "Image file is empty.");

        if (file.Length > MaxImageSizeBytes)
            return (false, null, $"Image '{file.FileName}' exceeds the maximum allowed size of 5 MB.");

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext))
            return (false, null, $"Unsupported image extension '{ext}'. Allowed formats: .jpg, .jpeg, .png, .webp.");

        if (!string.IsNullOrWhiteSpace(file.ContentType) && !AllowedContentTypes.Contains(file.ContentType))
            return (false, null, $"Unsupported image content type '{file.ContentType}'.");

        Span<byte> header = stackalloc byte[12];
        int bytesRead;
        using (var stream = file.OpenReadStream())
        {
            bytesRead = stream.Read(header);
        }

        var detectedExt = DetectImageExtension(header[..bytesRead]);
        if (detectedExt is null)
            return (false, null, $"File '{file.FileName}' is not a valid JPEG, PNG, or WebP image.");

        var normalizedInputExt = ext.Equals(".jpeg", StringComparison.OrdinalIgnoreCase) ? ".jpg" : ext.ToLowerInvariant();
        if (!string.Equals(normalizedInputExt, detectedExt, StringComparison.OrdinalIgnoreCase))
            return (false, null, $"File '{file.FileName}' content does not match its '{ext}' extension.");

        return (true, detectedExt, null);
    }

    public static (bool IsValid, string? CanonicalExtension, string? ErrorMessage) ValidateUploadMetadata(
        string fileName,
        string contentType,
        long contentLength)
    {
        if (contentLength <= 0 || contentLength > MaxImageSizeBytes)
            return (false, null, $"Image size must be between 1 byte and {MaxImageSizeBytes / (1024 * 1024)} MB.");

        var ext = Path.GetExtension(fileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext))
            return (false, null, $"Unsupported image extension '{ext}'. Allowed formats: .jpg, .jpeg, .png, .webp.");

        if (string.IsNullOrWhiteSpace(contentType) || !AllowedContentTypes.Contains(contentType))
            return (false, null, $"Unsupported image content type '{contentType}'.");

        var canonical = ext.Equals(".jpeg", StringComparison.OrdinalIgnoreCase) ? ".jpg" : ext.ToLowerInvariant();
        return (true, canonical, null);
    }

    public static string? DetectImageExtension(ReadOnlySpan<byte> header)
    {
        // JPEG: FF D8 FF
        if (header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
            return ".jpg";

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (header.Length >= 8 &&
            header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
            header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A)
            return ".png";

        // WebP: "RIFF" + 4 bytes size + "WEBP"
        if (header.Length >= 12 &&
            header[0] == (byte)'R' && header[1] == (byte)'I' && header[2] == (byte)'F' && header[3] == (byte)'F' &&
            header[8] == (byte)'W' && header[9] == (byte)'E' && header[10] == (byte)'B' && header[11] == (byte)'P')
            return ".webp";

        return null;
    }

    public async Task<string?> SaveImageAsync(IFormFile? file, string folder, CancellationToken ct = default)
    {
        if (file is null || file.Length == 0)
            return null;

        var (isValid, canonicalExt, error) = ValidateImage(file);
        if (!isValid || canonicalExt is null)
            throw new InvalidOperationException(error ?? "Invalid image file.");

        var safeFolder = SanitizeFolder(folder);
        var imagesRoot = Path.GetFullPath(Path.Combine(WebRoot, "images"));
        var targetDir = Path.GetFullPath(Path.Combine(imagesRoot, safeFolder));

        if (!IsSubPathOf(targetDir, imagesRoot) && !string.Equals(targetDir, imagesRoot, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Invalid target upload folder.");

        Directory.CreateDirectory(targetDir);

        var fileName = $"{Guid.NewGuid():N}{canonicalExt}";
        var fullPath = Path.GetFullPath(Path.Combine(targetDir, fileName));
        if (!IsSubPathOf(fullPath, imagesRoot))
            throw new InvalidOperationException("Invalid target upload path.");

        await using var stream = new FileStream(fullPath, FileMode.CreateNew);
        await file.CopyToAsync(stream, ct);

        return $"/images/{safeFolder}/{fileName}";
    }

    public async Task<List<string>> SaveImagesAsync(IFormFileCollection? files, string folder, CancellationToken ct = default)
    {
        var paths = new List<string>();
        if (files is null || files.Count == 0)
            return paths;

        foreach (var file in files)
        {
            var saved = await SaveImageAsync(file, folder, ct);
            if (!string.IsNullOrEmpty(saved))
                paths.Add(saved);
        }

        return paths;
    }

    public void DeleteImage(string? relativePath)
    {
        if (string.IsNullOrWhiteSpace(relativePath))
            return;

        if (Uri.TryCreate(relativePath, UriKind.Absolute, out _))
            return;

        var imagesRoot = Path.GetFullPath(Path.Combine(WebRoot, "images"));
        var normalized = relativePath.TrimStart('/', '\\')
            .Replace('/', Path.DirectorySeparatorChar)
            .Replace('\\', Path.DirectorySeparatorChar);

        var fullPath = Path.GetFullPath(Path.Combine(WebRoot, normalized));
        if (!IsSubPathOf(fullPath, imagesRoot))
            return;

        if (!File.Exists(fullPath))
        {
            var fileName = Path.GetFileName(normalized);
            if (!string.IsNullOrWhiteSpace(fileName))
            {
                var legacyPath = Path.GetFullPath(Path.Combine(imagesRoot, fileName));
                if (IsSubPathOf(legacyPath, imagesRoot) && File.Exists(legacyPath))
                    File.Delete(legacyPath);
            }
            return;
        }

        File.Delete(fullPath);
    }

    public Task DeleteImageAsync(string? relativeOrPublicUrl, CancellationToken ct = default)
    {
        DeleteImage(relativeOrPublicUrl);
        return Task.CompletedTask;
    }

    public Task<PresignedUploadResult?> CreatePresignedUploadUrlAsync(
        string folder,
        string fileName,
        string contentType,
        long contentLength,
        CancellationToken ct = default) => Task.FromResult<PresignedUploadResult?>(null);

    internal static string SanitizeFolder(string? folder)
    {
        if (string.IsNullOrWhiteSpace(folder))
            return "uploads";

        var cleaned = new string(folder.Trim().Where(c => char.IsLetterOrDigit(c) || c == '-' || c == '_').ToArray());
        return string.IsNullOrWhiteSpace(cleaned) ? "uploads" : cleaned;
    }

    private static bool IsSubPathOf(string candidatePath, string basePath)
    {
        var normalizedBase = basePath.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
                             + Path.DirectorySeparatorChar;
        return candidatePath.StartsWith(normalizedBase, StringComparison.OrdinalIgnoreCase);
    }
}

public sealed class S3ObjectImageStorage : IImageStorage, IDisposable
{
    private readonly AmazonS3Client _s3Client;
    private readonly string _bucketName;
    private readonly string _publicBaseUrl;

    public S3ObjectImageStorage(IConfiguration configuration)
    {
        var section = configuration.GetSection("Storage:S3");
        _bucketName = section["BucketName"] ?? throw new InvalidOperationException("Storage:S3:BucketName is not configured.");
        _publicBaseUrl = (section["PublicBaseUrl"] ?? throw new InvalidOperationException("Storage:S3:PublicBaseUrl is not configured.")).TrimEnd('/');

        var accessKey = section["AccessKey"] ?? throw new InvalidOperationException("Storage:S3:AccessKey is not configured.");
        var secretKey = section["SecretKey"] ?? throw new InvalidOperationException("Storage:S3:SecretKey is not configured.");
        var serviceUrl = section["ServiceUrl"];
        var region = section["Region"] ?? "auto";
        var forcePathStyle = section.GetValue<bool>("ForcePathStyle", true);

        var config = new AmazonS3Config
        {
            ForcePathStyle = forcePathStyle
        };

        if (!string.IsNullOrWhiteSpace(serviceUrl))
        {
            config.ServiceURL = serviceUrl;
        }
        else
        {
            config.RegionEndpoint = RegionEndpoint.GetBySystemName(region);
        }

        _s3Client = new AmazonS3Client(new BasicAWSCredentials(accessKey, secretKey), config);
    }

    public async Task<string?> SaveImageAsync(IFormFile? file, string folder, CancellationToken ct = default)
    {
        if (file is null || file.Length == 0)
            return null;

        var (isValid, canonicalExt, error) = ImageStorage.ValidateImage(file);
        if (!isValid || canonicalExt is null)
            throw new InvalidOperationException(error ?? "Invalid image file.");

        var safeFolder = ImageStorage.SanitizeFolder(folder);
        var key = $"images/{safeFolder}/{Guid.NewGuid():N}{canonicalExt}";

        await using var stream = file.OpenReadStream();
        var putRequest = new PutObjectRequest
        {
            BucketName = _bucketName,
            Key = key,
            InputStream = stream,
            ContentType = string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType,
            AutoCloseStream = false
        };

        await _s3Client.PutObjectAsync(putRequest, ct);
        return $"{_publicBaseUrl}/{key}";
    }

    public async Task<List<string>> SaveImagesAsync(IFormFileCollection? files, string folder, CancellationToken ct = default)
    {
        var urls = new List<string>();
        if (files is null || files.Count == 0)
            return urls;

        foreach (var file in files)
        {
            var url = await SaveImageAsync(file, folder, ct);
            if (!string.IsNullOrEmpty(url))
                urls.Add(url);
        }

        return urls;
    }

    public async Task DeleteImageAsync(string? relativeOrPublicUrl, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(relativeOrPublicUrl))
            return;

        string key;
        if (Uri.TryCreate(relativeOrPublicUrl, UriKind.Absolute, out var uri))
        {
            key = uri.AbsolutePath.TrimStart('/');
        }
        else
        {
            key = relativeOrPublicUrl.TrimStart('/');
        }

        if (string.IsNullOrWhiteSpace(key))
            return;

        await _s3Client.DeleteObjectAsync(new DeleteObjectRequest
        {
            BucketName = _bucketName,
            Key = key
        }, ct);
    }

    public async Task<PresignedUploadResult?> CreatePresignedUploadUrlAsync(
        string folder,
        string fileName,
        string contentType,
        long contentLength,
        CancellationToken ct = default)
    {
        var (isValid, canonicalExt, error) = ImageStorage.ValidateUploadMetadata(fileName, contentType, contentLength);
        if (!isValid || canonicalExt is null)
            throw new InvalidOperationException(error ?? "Invalid upload metadata.");

        var safeFolder = ImageStorage.SanitizeFolder(folder);
        var key = $"images/{safeFolder}/{Guid.NewGuid():N}{canonicalExt}";
        var expiresAt = DateTime.UtcNow.AddMinutes(5);

        var presignRequest = new GetPreSignedUrlRequest
        {
            BucketName = _bucketName,
            Key = key,
            Verb = HttpVerb.PUT,
            Expires = expiresAt,
            ContentType = contentType
        };

        var uploadUrl = await _s3Client.GetPreSignedURLAsync(presignRequest);
        var publicUrl = $"{_publicBaseUrl}/{key}";
        return new PresignedUploadResult(uploadUrl, publicUrl, key, expiresAt);
    }

    public void Dispose() => _s3Client.Dispose();
}
