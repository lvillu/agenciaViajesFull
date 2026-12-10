using agenciaViajes.Application.Domain.Entities;
using agenciaViajes.Application.Infrastructure.Behaivor;
using FluentValidation;
using MediatR;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Microsoft.Net.Http.Headers;
using System.Text;

namespace agenciaViajes.Application.Infrastructure.Configurations
{
    public static class AppConfiguration
    {
        public static IServiceCollection ConfigureCors(this IServiceCollection services)
        {
            var allowedOrigins = (Environment.GetEnvironmentVariable("CORS_ALLOWED_ORIGINS") ?? "http://localhost:3000,http://localhost:3001,http://localhost:3100")
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

            services.AddCors(options =>
            {
                options.AddPolicy("AllowSpecificOrigin", policy =>
                {
                    policy.WithOrigins(allowedOrigins)
                          .AllowAnyMethod()
                          .AllowAnyHeader()
                          .AllowCredentials()
                          .WithExposedHeaders("Content-Length", "Content-Type")
                          .SetPreflightMaxAge(TimeSpan.FromHours(12));
                });
            });

            return services;
        }


        public static IServiceCollection AddAppConfig(this IServiceCollection services, IConfiguration config)
        {
            services.Configure<AppSettings>(config.GetSection("AppSettings"));
            services.Configure<UploadsPathSettings>(config.GetSection("UploadsPath"));

            return services;
        }

        public static IServiceCollection AddFluentValidationConfig(this IServiceCollection services)
        {
            services.AddValidatorsFromAssembly(typeof(AppConfiguration).Assembly);
            return services;
        }

        public static IServiceCollection AddBehaivorConfig(this IServiceCollection services)
        {
            //Validaciones
            services.AddTransient(typeof(IPipelineBehavior<,>), typeof(ValidationBehaivor<,>));

            //Transacciones 
            services.AddTransient(typeof(IPipelineBehavior<,>), typeof(TransactionBehaivor<,>));
            return services;
        }

        public static IServiceCollection AddAuthenticationAuthorization(this IServiceCollection services, IConfiguration config)
        {
            // Los claims se emiten con nombres cortos (accountId, userId, role) y el
            // código los lee con esos mismos nombres. Sin esto, el handler JWT remapea
            // "role" al URI largo de ClaimTypes.Role y AccountService.Role queda vacío.
            System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler.DefaultMapInboundClaims = false;

            services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    var jwtSettings = config.GetSection("AppSettings");
                    var secretKey = jwtSettings.GetValue<string>("SecretKey");

                    options.TokenValidationParameters = new TokenValidationParameters
                    {
                        ValidateIssuer = false,
                        ValidateAudience = false,
                        ValidateLifetime = true,
                        ClockSkew = TimeSpan.Zero,
                        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey))
                    };
                });

            services.AddAuthorization();

            return services;
        }
    }
}
