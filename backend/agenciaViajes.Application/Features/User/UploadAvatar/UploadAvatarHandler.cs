using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using MediatR;
using Microsoft.Extensions.Options;

namespace agenciaViajes.Application.Features.User.UploadAvatar;

/// <summary>
/// Guarda el avatar del usuario autenticado y actualiza <c>UserIconUrl</c> con
/// una URL versionada (<c>?v=...</c>). La versión es lo que evita que el
/// navegador siga mostrando la imagen anterior desde su caché: al cambiar la
/// URL, la nueva imagen se descarga sin necesidad de refrescar la página.
/// </summary>
public class UploadAvatarHandler : IRequestHandler<UploadAvatarCommand, Result<string>>
{
    private const long MaxFileSize = 2 * 1024 * 1024; // 2 MB

    private readonly IUserRepository _userRepository;
    private readonly IAccountService _accountService;
    private readonly UploadsPathSettings _uploadsPath;

    public UploadAvatarHandler(
        IUserRepository userRepository,
        IAccountService accountService,
        IOptions<UploadsPathSettings> uploadsPath)
    {
        _userRepository = userRepository;
        _accountService = accountService;
        _uploadsPath = uploadsPath.Value;
    }

    public async Task<Result<string>> Handle(UploadAvatarCommand command, CancellationToken cancellationToken)
    {
        var file = command.File;

        if (file is null || file.Length == 0)
        {
            return Result<string>.Failure("No se ha proporcionado un archivo");
        }

        if (file.Length > MaxFileSize)
        {
            return Result<string>.Failure("El archivo excede el tamaño máximo de 2 MB");
        }

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AvatarFileStore.IsAllowedExtension(extension))
        {
            return Result<string>.Failure("Solo se permiten archivos JPG, JPEG o PNG");
        }

        var userId = _accountService.UserId;
        if (userId <= 0)
        {
            return Result<string>.Failure("Usuario no encontrado");
        }

        var user = await _userRepository.GetByIdAsync(userId, cancellationToken);
        if (user is null)
        {
            return Result<string>.Failure("Usuario no encontrado");
        }

        var directory = _uploadsPath.Avatars;
        Directory.CreateDirectory(directory);

        // Un solo avatar por usuario: se reemplaza el anterior sea cual sea su
        // extensión, para que no quede un archivo viejo servido por error.
        AvatarFileStore.DeleteExisting(directory, userId);

        var filePath = AvatarFileStore.PathFor(directory, userId, extension);
        await using (var stream = new FileStream(filePath, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            await file.CopyToAsync(stream, cancellationToken);
        }

        var avatarUrl = AvatarUrl(userId);
        user.UserIconUrl = avatarUrl;
        await _userRepository.UpdateAsync(user, cancellationToken);

        return Result<string>.Success(avatarUrl, "Avatar actualizado correctamente");
    }

    private static string AvatarUrl(int userId) =>
        $"/User/avatar/{userId}?v={DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}";
}
