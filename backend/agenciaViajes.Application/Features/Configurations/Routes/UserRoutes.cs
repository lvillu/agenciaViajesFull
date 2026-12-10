using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Domain.Repositories;
using agenciaViajes.Application.Domain.Shared;
using agenciaViajes.Application.Features.User.CreateSubAccount;
using agenciaViajes.Application.Features.User.DeleteSubAccount;
using agenciaViajes.Application.Features.User.GetMe;
using agenciaViajes.Application.Features.User.GetSubAccounts;
using agenciaViajes.Application.Features.User.SetFolioStart;
using agenciaViajes.Application.Features.User.UpdateSubAccount;
using agenciaViajes.Application.Features.User.UploadAvatar;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Options;
using System.Security.Claims;

namespace agenciaViajes.Application.Features.Configurations.Routes
{
    public static class UserRoutes
    {
        public const string ROUTE_TAGS = "User";
        public const string BASE_URL = "/api/User";

        public static void AddUserRoutes(this IEndpointRouteBuilder app)
        {
            var userGroup = app.MapGroup(BASE_URL)
                .WithTags(ROUTE_TAGS)
                .RequireAuthorization();  // Requiere autenticación

            userGroup.MapGet("/me", GetUserMe);

            // Avatar management (upload + lectura autenticada por cuenta)
            userGroup.MapPost("/avatar", UploadAvatar);
            userGroup.MapGet("/avatar/{userId:int}", GetAvatarFile);

            // Sub-account management
            userGroup.MapGet("/subaccounts", GetSubAccounts);
            userGroup.MapPost("/subaccounts", CreateSubAccount);
            userGroup.MapPut("/subaccounts/{id:int}", UpdateSubAccount);
            userGroup.MapDelete("/subaccounts/{id:int}", DeleteSubAccount);

            // Folio start configuration (owner only)
            userGroup.MapPatch("/folio-start", SetFolioStart);
        }

        private static async Task<IResult> GetUserMe(HttpContext context, ISender sender, CancellationToken cancellationToken)
        {
            // Obtener el username del token JWT (claim "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name")
            var userName = context.User.FindFirst(ClaimTypes.Name)?.Value;

            if (string.IsNullOrEmpty(userName))
                return Results.Unauthorized();

            var response = await sender.Send(new GetUserMeQuery(userName), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.NotFound(response);
        }

        private static async Task<IResult> GetSubAccounts(ISender sender, CancellationToken cancellationToken)
        {
            var response = await sender.Send(new GetSubAccountsQuery(), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> CreateSubAccount(
            agenciaViajes.Application.Features.User.Common.Requests.CreateSubAccountRequest request,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new CreateSubAccountCommand(request), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> UpdateSubAccount(
            int id,
            agenciaViajes.Application.Features.User.Common.Requests.UpdateSubAccountRequest request,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(new UpdateSubAccountCommand(id, request), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> DeleteSubAccount(int id, ISender sender, CancellationToken cancellationToken)
        {
            var response = await sender.Send(new DeleteSubAccountCommand(id), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        private static async Task<IResult> SetFolioStart(
            SetFolioStartCommand command,
            ISender sender,
            CancellationToken cancellationToken)
        {
            var response = await sender.Send(command, cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        /// <summary>
        /// Sube/actualiza el avatar del usuario autenticado (multipart/form-data,
        /// campo "file"; JPG o PNG, máx 2 MB).
        /// </summary>
        private static async Task<IResult> UploadAvatar(
            HttpContext context,
            ISender sender,
            CancellationToken cancellationToken)
        {
            if (!context.Request.HasFormContentType)
            {
                return Results.BadRequest(Result<string>.Failure(
                    "La petición debe enviarse como multipart/form-data"));
            }

            var file = context.Request.Form.Files.FirstOrDefault();
            if (file is null)
            {
                return Results.BadRequest(Result<string>.Failure("No se ha proporcionado un archivo"));
            }

            var response = await sender.Send(new UploadAvatarCommand(file), cancellationToken);
            return response.IsSuccess ? Results.Ok(response) : Results.BadRequest(response);
        }

        /// <summary>
        /// Devuelve el avatar de un usuario de la misma cuenta. La ruta exige
        /// autenticación: el frontend la descarga con el token y la muestra como
        /// blob, así no se exponen fotos de otras cuentas.
        /// </summary>
        private static async Task<IResult> GetAvatarFile(
            int userId,
            IOptions<UploadsPathSettings> uploadsPath,
            IAccountService accountService,
            IUserRepository userRepository,
            HttpContext context,
            CancellationToken cancellationToken)
        {
            var accountId = accountService.AccountId;
            if (accountId == Guid.Empty)
            {
                return Results.NotFound();
            }

            var user = await userRepository.GetByIdAsync(userId, cancellationToken);
            if (user is null || user.AccountId != accountId)
            {
                return Results.NotFound();
            }

            var path = AvatarFileStore.Find(uploadsPath.Value.Avatars, userId);
            if (path is null)
            {
                return Results.NotFound();
            }

            // La URL incluye ?v=<timestamp> en cada subida, así que el navegador
            // puede cachear esta respuesta indefinidamente sin quedarse con una
            // foto vieja.
            context.Response.Headers.CacheControl = "private, max-age=31536000, immutable";
            var contentType = AvatarFileStore.ContentTypeFor(Path.GetExtension(path));
            return Results.File(await File.ReadAllBytesAsync(path, cancellationToken), contentType);
        }
    }
}
