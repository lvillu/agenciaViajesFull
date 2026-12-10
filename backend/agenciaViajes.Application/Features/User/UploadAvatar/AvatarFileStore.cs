namespace agenciaViajes.Application.Features.User.UploadAvatar;

/// <summary>
/// Utilidades de disco para los avatares: un archivo por usuario
/// (<c>avatar_{userId}.{ext}</c>) y un mapa extensión → content-type.
/// </summary>
public static class AvatarFileStore
{
    private static readonly Dictionary<string, string> ContentTypes =
        new(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png"
        };

    public static IReadOnlyCollection<string> AllowedExtensions => ContentTypes.Keys;

    public static bool IsAllowedExtension(string extension) =>
        ContentTypes.ContainsKey(extension);

    public static string ContentTypeFor(string extension) =>
        ContentTypes.TryGetValue(extension, out var contentType)
            ? contentType
            : "application/octet-stream";

    public static string PathFor(string directory, int userId, string extension) =>
        Path.Combine(directory, $"avatar_{userId}{extension}");

    /// <summary>Borra avatares previos del usuario (pueden tener otra extensión).</summary>
    public static void DeleteExisting(string directory, int userId)
    {
        foreach (var extension in ContentTypes.Keys)
        {
            var path = PathFor(directory, userId, extension);
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }
    }

    /// <summary>Devuelve el archivo de avatar existente del usuario, o null.</summary>
    public static string? Find(string directory, int userId)
    {
        foreach (var extension in ContentTypes.Keys)
        {
            var path = PathFor(directory, userId, extension);
            if (File.Exists(path))
            {
                return path;
            }
        }

        return null;
    }
}
