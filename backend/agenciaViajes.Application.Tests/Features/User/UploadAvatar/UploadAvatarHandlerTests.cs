using System.Text.RegularExpressions;
using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.User.UploadAvatar;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using NSubstitute;
using UserEntity = agenciaViajes.Application.Domain.Entities.User;

namespace agenciaViajes.Application.Tests.Features.User.UploadAvatar;

public class UploadAvatarHandlerTests : IDisposable
{
    private readonly IUserRepository _userRepository = Substitute.For<IUserRepository>();
    private readonly IAccountService _accountService = Substitute.For<IAccountService>();
    private readonly string _avatarsDirectory =
        Path.Combine(Path.GetTempPath(), "agencia-viajes-avatar-tests", Guid.NewGuid().ToString("N"));
    private readonly UploadAvatarHandler _handler;
    private readonly UserEntity _user = new() { Id = 7, AccountId = Guid.NewGuid(), Name = "Ana", LastName = "Ruiz" };
    public UploadAvatarHandlerTests()
    {
        _accountService.UserId.Returns(7);
        _userRepository.GetByIdAsync(7, Arg.Any<CancellationToken>()).Returns(_user);
        _handler = new UploadAvatarHandler(
            _userRepository,
            _accountService,
            Options.Create(new UploadsPathSettings { Avatars = _avatarsDirectory }));
    }

    public void Dispose()
    {
        if (Directory.Exists(_avatarsDirectory))
        {
            Directory.Delete(_avatarsDirectory, recursive: true);
        }
    }

    [Fact]
    public async Task Handle_WhenFileTooLarge_ReturnsFailure()
    {
        var file = BuildFile(new byte[2 * 1024 * 1024 + 1], "grande.jpg");

        var result = await _handler.Handle(new UploadAvatarCommand(file), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Message.Should().Be("El archivo excede el tamaño máximo de 2 MB");
        Directory.Exists(_avatarsDirectory).Should().BeFalse();
    }

    [Fact]
    public async Task Handle_WhenExtensionNotAllowed_ReturnsFailure()
    {
        var file = BuildFile([1, 2, 3], "animacion.gif");

        var result = await _handler.Handle(new UploadAvatarCommand(file), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Message.Should().Be("Solo se permiten archivos JPG, JPEG o PNG");
    }

    [Fact]
    public async Task Handle_WhenUserHasNoClaims_ReturnsFailure()
    {
        _accountService.UserId.Returns(0);
        var file = BuildFile([1, 2, 3], "foto.png");

        var result = await _handler.Handle(new UploadAvatarCommand(file), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.Message.Should().Be("Usuario no encontrado");
    }

    [Fact]
    public async Task Handle_WhenValid_StoresFileAndSavesVersionedUrl()
    {
        var file = BuildFile([1, 2, 3, 4], "perfil.png");

        var result = await _handler.Handle(new UploadAvatarCommand(file), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data.Should().MatchRegex(@"^/User/avatar/7\?v=\d+$");
        File.Exists(Path.Combine(_avatarsDirectory, "avatar_7.png")).Should().BeTrue();
        _user.UserIconUrl.Should().Be(result.Data);
        await _userRepository.Received(1).UpdateAsync(_user, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task Handle_WhenChangingFormat_ReplacesPreviousAvatar()
    {
        await _handler.Handle(new UploadAvatarCommand(BuildFile([9], "viejo.jpg")), CancellationToken.None);
        var png = BuildFile([1, 2, 3], "nuevo.png");

        var first = await _handler.Handle(new UploadAvatarCommand(png), CancellationToken.None);

        Directory.GetFiles(_avatarsDirectory).Should().ContainSingle()
            .Which.Should().EndWith("avatar_7.png");
        first.Data.Should().Contain("/User/avatar/7");
        Regex.IsMatch(first.Data!, @"^/User/avatar/7\?v=\d+$").Should().BeTrue();
    }

    private static IFormFile BuildFile(byte[] content, string fileName)
    {
        var stream = new MemoryStream(content);
        return new FormFile(stream, 0, content.Length, "file", fileName)
        {
            Headers = new HeaderDictionary(),
            ContentType = fileName.EndsWith(".png", StringComparison.OrdinalIgnoreCase)
                ? "image/png"
                : "image/jpeg"
        };
    }
}
