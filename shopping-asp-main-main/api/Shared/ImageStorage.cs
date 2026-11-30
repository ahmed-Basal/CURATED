namespace api.Shared;

public sealed class ImageStorage(IWebHostEnvironment env)
{
    private string WebRoot =>
        string.IsNullOrWhiteSpace(env.WebRootPath)
            ? Path.Combine(env.ContentRootPath, "wwwroot")
            : env.WebRootPath;

    public async Task<string?> SaveImageAsync(IFormFile? file, string folder, CancellationToken ct)
    {
        if (file is null || file.Length == 0)
            return null;

        var safeFolder = string.IsNullOrWhiteSpace(folder) ? "uploads" : folder.Trim();
        var targetDir = Path.Combine(WebRoot, "images", safeFolder);
        Directory.CreateDirectory(targetDir);

        var fileName = $"{Guid.NewGuid():N}{Path.GetExtension(file.FileName)}";
        var fullPath = Path.Combine(targetDir, fileName);

        await using var stream = new FileStream(fullPath, FileMode.Create);
        await file.CopyToAsync(stream, ct);

        return $"/images/{safeFolder}/{fileName}";
    }

    public async Task<List<string>> SaveImagesAsync(IFormFileCollection? files, string folder, CancellationToken ct)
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

        var normalized = relativePath.TrimStart('/', '\\')
            .Replace('/', Path.DirectorySeparatorChar)
            .Replace('\\', Path.DirectorySeparatorChar);

        var fullPath = Path.Combine(WebRoot, normalized);
        if (!File.Exists(fullPath))
        {
            // Fallback for legacy filenames stored directly under wwwroot/images
            var legacyPath = Path.Combine(WebRoot, "images", Path.GetFileName(normalized));
            if (File.Exists(legacyPath))
                File.Delete(legacyPath);
            return;
        }

        File.Delete(fullPath);
    }
}
