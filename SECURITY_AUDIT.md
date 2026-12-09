# SECURITY_AUDIT.md — Auditoría de Seguridad de la Aplicación

> **Módulo 2 — Privacy, Data Protection & Application Security Audit**
> Documento de análisis. **No se modificó código, configuración, infraestructura ni base de datos.**
> No se ejecutaron pruebas de explotación ni acciones destructivas.
> Fecha: 2026-12-03 · Alcance: `backend/`, `frontend/`, `deploy/KrakenD/`, `infra/`, `docker-compose*.yml`, `.env*`, `.github/`

---

## 1. Resumen ejecutivo

La aplicación es un back-office de agencia de viajes con un modelo de seguridad **"autenticado = autorizado"**. No existen roles, y el registro de cuentas es **público en Internet**. En la práctica, cualquier persona puede crear una cuenta desde `/signup` y, una vez autenticada, **leer, crear, modificar y borrar todos los clientes, reservas y pagos** de la agencia.

A esto se suman tres problemas críticos de transporte y secretos: **no hay TLS en la arquitectura de producción**, el **secreto de firma JWT y una contraseña de BD están versionados en el repositorio**, y la plantilla de despliegue arranca con **valores de ejemplo** que nadie obliga a cambiar.

| Severidad | Cantidad |
|---|---|
| Critical | 3 |
| High | 9 |
| Medium | 9 |
| Low | 4 |
| Informational | 0 |
| **Total** | **25** |

**Conclusión:** el sistema no es apto para manejar datos personales de clientes en producción hasta cerrar, como mínimo, `SEC-01`, `SEC-02` y `SEC-03`, y establecer roles (`SEC-08`).

---

## 2. Metodología y límites

- Revisión estática de código, configuración, Dockerfiles, plantillas de infraestructura y documentación.
- Verificación de rutas y middleware en el código (no se levantó la aplicación).
- **No** se probaron credenciales, **no** se atacó ningún entorno y **no** se accedió a datos reales.
- Las severidades evalúan **riesgo técnico**, no cumplimiento legal (ver `PRIVACY_AUDIT.md §9`).
- No se ejecutó `npm audit` / `dotnet list package --vulnerable` por la restricción de no instalar ni alterar el entorno; se documenta como tarea pendiente (SEC-18).

---

## 3. Superficie de ataque

```
Internet
  │
  ├── :3000  Frontend Next.js  (HTTP, sin TLS)
  ├── :5050  KrakenD Gateway   (HTTP, sin TLS)  ──► API :8080
  ├── :22    SSH (CIDR configurable)
  └── :80    Abierto en Security Group, sin servicio definido

API .NET :8080  (también publicada en el host en docker-compose.prod.yml)
  ├── /swagger                → público, siempre habilitado
  ├── /api/Auth/signup        → público, sin límite
  ├── /api/Auth/login         → público, sin límite
  ├── /api/Auth/refresh       → cookie
  ├── /api/Auth/logout        → público
  ├── /api/Base/unprotected*  → público
  └── /api/{Client,Sale,Payment,Provider,Dashboard,AgencyInfo,User} → "autenticado"
```

Endpoints públicos expuestos por KrakenD: `/health`, `/login`, `/signup`, `/logout`, `/refresh` (`deploy/KrakenD/krakend.json:38-106`). El resto exige `Authorization`.

---

## 4. Hallazgos

Formato: **Descripción · Evidencia · Riesgo · Impacto · Recurso · Recomendación · Alternativas · Complejidad · Dependencias · Criterios de aceptación.**

---

### SEC-01 — Registro público de cuentas sin aprobación ni verificación

| | |
|---|---|
| **Clasificación** | Código + Configuración |
| **Severidad** | 🔴 **Critical** |

**Descripción.** `POST /api/Auth/signup` es anónimo, crea el usuario con `Active = true` y sin rol, y se publica a través del gateway. No hay invitación, aprobación, verificación de email ni dominio corporativo permitido. El primer usuario tampoco se crea por un bootstrap administrativo: **la única vía de alta es este endpoint público**.

**Evidencia.**
- `backend/agenciaViajes.Application/Features/Configurations/Routes/AuthRoutes.cs:24-31` — grupo sin `RequireAuthorization`; `authGroup.MapPost("/signup", SignUp)`.
- `Features/Auth/SignUp/SignUpHandler.cs:29-43` — `Active = true`, sin rol, sin aprobación.
- `deploy/KrakenD/krakend.json:63-76` — `/signup` publicado sin autenticación.
- `infra/ec2.yaml:124-129` — el despliegue no crea usuario administrador; solo copia `.env`.

**Riesgo.** Cualquier actor en Internet obtiene credenciales válidas. Como todos los endpoints solo exigen "autenticado" (SEC-08), obtiene acceso completo a PII.

**Impacto en usuarios.** Exposición, alteración o borrado masivo de nombres, teléfonos, emails, direcciones y fechas de nacimiento de clientes; manipulación de reservas y pagos.

**Recurso.** `/api/Auth/signup`, `/signup`, todas las rutas de negocio.

**Recomendación.** Deshabilitar el auto-registro público. El alta de usuarios debe ser una operación administrativa (invitación con token de un solo uso + expiración) o, como mínimo, quedar pendiente de aprobación (`Active = false`) y requerir verificación de email. Añadir un bootstrap administrativo seguro para el primer usuario.

**Alternativas.**
- **A. Mecanismo existente:** dejar el endpoint pero exigir `Authorization` con rol `Admin` y crear el primer admin por script/migración controlada.
- **B. Herramienta específica:** flujo de invitaciones (tabla `user_invitations` con token hasheado, expiración 24-72 h, un solo uso) + proveedor de email transaccional.
- **C. Arquitectura:** sustituir autenticación local por SSO corporativo (OIDC con Google Workspace/Microsoft Entra), eliminando el alta local.

**Complejidad.** Media (A/B), Alta (C).

**Dependencias.** Modelo de roles (SEC-08); proveedor de email; decisión de negocio sobre quién puede crear usuarios.

**Criterios de aceptación.**
1. `POST /api/Auth/signup` devuelve 401/403 sin un token de invitación válido.
2. No existe ninguna ruta pública que cree usuarios.
3. Un usuario recién creado no puede autenticarse hasta ser aprobado/verificado.
4. Existe un procedimiento documentado y auditable para crear el primer administrador.

---

### SEC-02 — Ausencia de TLS/HTTPS en producción

| | |
|---|---|
| **Clasificación** | Infraestructura + Configuración |
| **Severidad** | 🔴 **Critical** |

**Descripción.** Toda la arquitectura de producción usa HTTP plano: el frontend se publica en `:3000`, el gateway en `:5050`, y `NEXT_PUBLIC_API_URL` apunta a `http://<IP>:5050`. No hay terminación TLS, ni reverse proxy, ni certificados, ni redirección HTTPS, ni HSTS. La cookie de refresh se emite con `Secure=false`.

**Evidencia.**
- `docker-compose.prod.yml:44-45` y `:77-78` — puertos publicados sin TLS; `:33` `COOKIE_SECURE:-false`.
- `.env.prod.example:29,38,45` — `COOKIE_SECURE=false`, `CORS_ALLOWED_ORIGIN=http://...:3000`, `NEXT_PUBLIC_API_URL=http://...:5050`.
- `backend/agenciaViajes.Api/Program.cs:122` — `//app.UseHttpsRedirection();` comentado.
- `infra/ec2.yaml:57-61` — puerto 80 abierto "reservado para futuro reverse proxy"; no hay proxy definido.
- `frontend/next.config.js:1-8` — sin headers HSTS.

**Riesgo.** Interceptación pasiva/activa (MITM, ARP spoofing, Wi-Fi hostil, proxy corporativo): robo de usuario/contraseña en el login, del JWT en cada petición y de la cookie de refresh; además permite inyección de contenido.

**Impacto en usuarios.** Suplantación de identidad del personal, acceso a PII de clientes, alteración de pagos.

**Recurso.** Navegador → frontend, navegador → gateway, gateway → API.

**Recomendación.** Terminar TLS en un reverse proxy (Nginx/Caddy/Traefik o ALB) delante de frontend y gateway; redirigir 80→443; emitir certificados (ACM/Let's Encrypt); activar HSTS; poner `COOKIE_SECURE=true`; actualizar `NEXT_PUBLIC_API_URL`, CORS y CSP a `https://`.

**Alternativas.**
- **A. Mecanismo existente:** añadir Nginx/Caddy al `docker-compose.prod.yml` con Certbot y cambiar los puertos publicados a `127.0.0.1`.
- **B. Servicio gestionado:** AWS ALB + ACM + Route 53 (o CloudFront) delante de la instancia; Security Group solo permite tráfico del ALB.
- **C. Arquitectura:** mover frontend a Vercel/CloudFront y API a ECS/Fargate con ALB, retirando la EC2.

**Complejidad.** Media (A/B), Alta (C).

**Dependencias.** Dominio propio o subdominio; DNS; decisión de topología.

**Criterios de aceptación.**
1. `http://` responde 301 a `https://` en frontend y API.
2. `Strict-Transport-Security: max-age>=31536000; includeSubDomains` presente.
3. La cookie `refresh_token` se emite con `Secure`.
4. Un escaneo TLS (p. ej. SSL Labs) no reporta protocolos/cifrados obsoletos.
5. `curl http://<host>:5050` ya no es accesible desde Internet.

---

### SEC-03 — Secretos y credenciales versionados / valores por defecto

| | |
|---|---|
| **Clasificación** | Configuración + Código |
| **Severidad** | 🔴 **Critical** |

**Descripción.** El repositorio contiene una contraseña de base de datos en claro y una clave de firma JWT. Además, `docker-compose.yml` define *fallbacks* inseguros y la plantilla de producción se copia automáticamente a `.env` con placeholders que, si no se editan, arrancan el sistema con credenciales conocidas.

**Evidencia.**
- `backend/agenciaViajes.Api/appsettings.json:4` — `Password=root;` (PostgreSQL).
- `backend/agenciaViajes.Api/appsettings.json:14` — `"SecretKey": "GiveASecretKeyHavingAtLeast32Characters"`.
- `backend/agenciaViajes.Api/appsettings.json:3` — cadena `SQLConnection` con `Server=Lauro\SQLEXPRESS` (revela usuario/equipo).
- `docker-compose.yml:8,41,42,46` — `postgres/postgres`, `SECRET_KEY:-GiveASecretKey...`, `COOKIE_SECURE:-false`.
- `infra/ec2.yaml:124-125` — `cp .env.prod.example .env` sin obligar a rotar valores.
- `.env.prod.example:12,17` — contraseña y secreto de ejemplo.
- `.gitignore:60-66,100` — `.env.development.local` está ignorado, pero `appsettings.json` **sí** está versionado.

**Riesgo.** Quien tenga acceso al repositorio (empleados, colaboradores, forks, filtración) conoce la clave de firma: puede **forjar JWT válidos** y acceder a toda la aplicación sin credenciales. La contraseña de BD permite acceso directo si la red lo permite.

**Impacto en usuarios.** Compromiso total e indetectable de la confidencialidad e integridad de los datos.

**Recurso.** `appsettings.json`, `docker-compose.yml`, `.env.prod.example`, historial de Git.

**Recomendación.** Rotar **inmediatamente** la clave JWT y la contraseña de BD (asumiendo compromiso). Eliminar secretos del repositorio y del historial. Cargar configuración solo por variables de entorno o un gestor de secretos (AWS Secrets Manager / SSM Parameter Store). Añadir validación de arranque que **falle** si el secreto es el valor por defecto o mide menos de 32 bytes aleatorios.

**Alternativas.**
- **A. Mecanismo existente:** variables de entorno inyectadas por Docker + `.env` fuera del repo + validación en `Program.cs`.
- **B. Herramienta:** AWS Secrets Manager con IAM role en la EC2; el contenedor obtiene secretos al arrancar.
- **C. Arquitectura:** KMS + inyección en runtime; rotación automática; secretos por ambiente.

**Complejidad.** Baja (A), Media (B).

**Dependencias.** Acceso a AWS; ventana de mantenimiento para rotar (invalida sesiones).

**Criterios de aceptación.**
1. `git grep` no encuentra `Password=`, `SecretKey` con valor ni claves privadas.
2. La aplicación no arranca si `AppSettings__SecretKey` está vacío, es el valor de ejemplo o mide < 32 caracteres.
3. La clave anterior ya no firma tokens válidos.
4. Existe un procedimiento documentado de rotación.

---

### SEC-04 — Access token y datos del usuario en `localStorage`

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟠 **High** |

**Descripción.** El JWT de acceso y el objeto de usuario (nombre, email) se persisten en `localStorage` mediante Zustand `persist`. Cualquier XSS puede exfiltrarlos.

**Evidencia.**
- `frontend/src/store/authStore.ts:26-84` (`persist`, `name: 'auth-storage'`, `partialize` con `token` y `user`).
- `frontend/src/store/authStore.test.ts:68-71` — confirma persistencia en `localStorage`.
- `frontend/src/services/apiClient.ts:30-39` — el token se lee del store y se envía como Bearer.

**Riesgo.** Robo de sesión sin necesidad de credenciales; el token sigue válido hasta 15–30 min (SEC-23) y no se puede revocar (SEC-07).

**Impacto en usuarios.** Suplantación del personal; acceso a PII de clientes.

**Recurso.** Navegador del usuario, bundle JS.

**Recomendación.** Migrar el access token a una cookie `HttpOnly; Secure; SameSite=Strict` (o mantenerlo **solo en memoria** y usar el refresh cookie para renovar). Eliminar `token` del `partialize`. Nunca persistir el objeto `user` con PII innecesaria.

**Alternativas.**
- **A. Mecanismo existente:** access token en memoria (Zustand sin `persist`) + refresh HttpOnly; re-login silencioso al recargar vía `/refresh`.
- **B. Herramienta:** BFF (Backend-for-Frontend) en Next.js que guarde el token en cookie HttpOnly y proxifique las llamadas.
- **C. Arquitectura:** sustituir JWT en cliente por sesión de servidor (cookie opaca) con store en Redis.

**Complejidad.** Media.

**Dependencias.** SEC-02 (cookie `Secure`), SEC-15 (endurecer cookie), SEC-07 (revocación).

**Criterios de aceptación.**
1. `localStorage` no contiene ningún token de acceso tras login.
2. Recargar la página mantiene la sesión sin exponer el token a JS.
3. Un XSS simulado (`alert(document.cookie)`) no obtiene credenciales.

---

### SEC-05 — Sin rate limiting, bloqueo de cuenta ni protección anti-automatización

| | |
|---|---|
| **Clasificación** | Código + Configuración |
| **Severidad** | 🟠 **High** |

**Descripción.** Login, signup, refresh y logout no tienen límite de intentos, backoff, CAPTCHA ni bloqueo. No hay contador de fallos ni campo de bloqueo en `users`.

**Evidencia.**
- `AuthRoutes.cs:27-30` — endpoints sin política de límite.
- `LoginValidator.cs:10-11` — solo valida no vacío.
- `User.cs` — sin `FailedAttempts`, `LockoutEnd`, `LastLogin`.
- `AppConfiguration.cs` — sin `AddRateLimiter`; `Program.cs` sin `UseRateLimiter`.
- `krakend.json` — sin `qos/rate-limit`.

**Riesgo.** Fuerza bruta y *credential stuffing*; creación masiva de cuentas (agravado por SEC-01); agotamiento de recursos (BCrypt es costoso).

**Impacto en usuarios.** Toma de cuentas del personal; denegación de servicio; coste de cómputo.

**Recurso.** `/api/Auth/*`.

**Recomendación.** Rate limit por IP y por usuario (p. ej. 5 intentos/min, 20/hora), backoff exponencial, bloqueo temporal tras N fallos, CAPTCHA tras umbral y alertas. Limitar también `/signup` y `/refresh`. Aplicarlo en el gateway y en la API (defensa en profundidad).

**Alternativas.**
- **A. Mecanismo existente:** `Microsoft.AspNetCore.RateLimiting` (built-in .NET) + `qos/rate-limit` de KrakenD.
- **B. Herramienta:** AWS WAF con reglas de rate-based y bot control delante del ALB.
- **C. Arquitectura:** IdP externo (Auth0/Entra/Cognito) con políticas de protección integradas.

**Complejidad.** Baja (A), Media (B/C).

**Dependencias.** SEC-02 (para que el rate limit por IP sea fiable), definición de umbrales.

**Criterios de aceptación.**
1. El intento 6 de login en un minuto desde la misma IP devuelve 429 con `Retry-After`.
2. Tras 5 fallos para un usuario, la cuenta se bloquea temporalmente y se registra el evento.
3. `/signup` tiene límite por IP.
4. Existe una alerta cuando se supera el umbral de fallos.

---

### SEC-06 — Fuga de mensajes de excepción internos al cliente

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟠 **High** |

**Descripción.** El middleware global devuelve `ex.Message` en el cuerpo de los 500. Los mensajes de Npgsql incluyen nombres de tablas/columnas/constraints y a veces fragmentos de SQL. El frontend muestra ese mensaje al usuario tal cual.

**Evidencia.**
- `backend/.../Domain/Middleware/ExceptionMiddleware.cs:48-62` — `message = ex.Message`.
- `frontend/src/services/apiClient.ts:79-82` — copia `response.data.message` a `error.message`.
- `frontend/src/components/ui/DataGrid.tsx:102`, `settings/page.tsx:143-150`, `login/page.tsx:135-139` — renderizan el mensaje.

**Riesgo.** Divulgación de arquitectura interna, nombres de tablas y lógica; facilita ataques dirigidos; confusión operativa.

**Impacto en usuarios.** Riesgo indirecto; exposición de información del sistema que almacena sus datos.

**Recurso.** Todos los endpoints que puedan lanzar excepciones no controladas.

**Recomendación.** Devolver un mensaje genérico con un `correlationId`; registrar el detalle solo en el servidor. Mapear errores de BD a 400/409 cuando corresponda. El frontend debe mostrar mensajes funcionales, no técnicos.

**Alternativas.**
- **A. Existente:** `ProblemDetails` de ASP.NET Core + logging estructurado con `TraceIdentifier`.
- **B. Herramienta:** middleware propio + Serilog enriquecido + Sentry/CloudWatch.
- **C. Arquitectura:** API Gateway que normalice errores.

**Complejidad.** Baja.

**Dependencias.** SEC-11 (logging) para no perder trazabilidad.

**Criterios de aceptación.**
1. Un error de BD produce `{"message":"Error interno","correlationId":"..."}` sin detalles.
2. El `correlationId` aparece en los logs del servidor.
3. Ninguna respuesta 5xx contiene nombres de tablas, SQL ni rutas de archivo.

---

### SEC-07 — El logout no invalida el access token; no hay revocación de sesiones

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟠 **High** |

**Descripción.** Logout revoca solo el refresh token. El JWT de acceso sigue válido hasta su expiración (15-30 min) y no existe lista de revocación ni `jti`. Tampoco hay forma de cerrar todas las sesiones de un usuario ni de listar dispositivos.

**Evidencia.**
- `AuthRoutes.cs:45-55` — lee el `Authorization` pero el handler lo ignora.
- `Features/Auth/Logout/LogoutHandler.cs:15-24` — solo `RevokeRefreshTokenAsync`.
- `AuthRepository.cs:64-85` — JWT sin `jti`, sin issuer/audience.
- `RefreshToken.cs` — sin `ReplacedBy`, `RevokedAt`, IP/UA.

**Riesgo.** Un token robado sigue operativo tras el logout. No hay respuesta a un incidente de sesión.

**Impacto en usuarios.** Ventana de suplantación tras un compromiso; imposibilidad de expulsar a un atacante.

**Recurso.** `/api/Auth/logout`, validación JWT.

**Recomendación.** Implementar revocación: (a) `jti` + tabla/lista de revocación con TTL igual a la vida del token, o (b) reducir el access token a 5-10 min y apoyarse en refresh rotatorio, o (c) sesiones de servidor. Añadir "cerrar todas las sesiones" y registro de sesiones por usuario.

**Alternativas.**
- **A. Existente:** access token corto (5 min) + refresh rotatorio + `jti` denylist en BD/Redis.
- **B. Herramienta:** Redis con TTL para denylist; `Microsoft.IdentityModel` con validación de `jti`.
- **C. Arquitectura:** sesiones opacas de servidor (sin JWT en cliente).

**Complejidad.** Media.

**Dependencias.** SEC-04, SEC-15; Redis o tabla adicional.

**Criterios de aceptación.**
1. Tras logout, una petición con el token anterior devuelve 401 en < 5 s.
2. El usuario puede ver y cerrar sus sesiones activas.
3. Un administrador puede revocar todas las sesiones de un usuario.

---

### SEC-08 — Autorización sin roles ni mínimo privilegio (BOLA/IDOR lógico)

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟠 **High** |

**Descripción.** Todos los endpoints de negocio usan `.RequireAuthorization()` sin rol ni política. Cualquier usuario autenticado puede ejecutar operaciones de administración: crear/editar/borrar clientes, reservas, pagos, proveedores y datos de la agencia. No hay verificación de pertenencia porque el sistema es de un solo tenant, pero tampoco hay separación entre "consulta", "operación" y "administración". El `GET` por `{id}` no valida nada adicional (IDOR no aplica entre tenants, pero sí entre niveles de privilegio).

**Evidencia.**
- `ClientRoutes.cs:22-34`, `SaleRoutes.cs:22-34`, `PaymentRoutes.cs:25-35`, `ProviderRoutes.cs:24-34`, `AgencyInfoRoutes.cs:20-23` — todos `RequireAuthorization()` sin argumentos.
- `grep RequireRole|RequireClaim|RequirePolicy` → **sin resultados**.
- `User.cs` — sin campo de rol.
- `UserRoutes.cs:21` — solo `/me`; no hay gestión de usuarios.

**Riesgo.** Un usuario de solo consulta (o una cuenta creada por SEC-01) puede borrar información financiera o modificar datos de clientes. No hay trazabilidad de quién hizo qué.

**Impacto en usuarios.** Pérdida o alteración de datos personales y financieros; imposibilidad de atribuir responsables.

**Recurso.** Todas las rutas de negocio.

**Recomendación.** Introducir roles (`Admin`, `Operador`, `Consulta`) y políticas por endpoint; denegar por defecto; registrar autor/acción en operaciones sensibles (ver SEC-16). El borrado y la edición de datos financieros deben requerir rol elevado y confirmación.

**Alternativas.**
- **A. Existente:** `RequireAuthorization("Admin")` + claims de rol en el JWT + tabla `roles`/`user_roles`.
- **B. Herramienta:** ASP.NET Core Identity + políticas basadas en claims; o un motor de autorización (OpenFGA/Cerbos) si crece.
- **C. Arquitectura:** IdP externo con grupos/roles y tokens que incluyan `roles`.

**Complejidad.** Media.

**Dependencias.** SEC-01 (alta controlada), modelo de datos de roles, migración.

**Criterios de aceptación.**
1. Un usuario `Consulta` recibe 403 en POST/PUT/DELETE.
2. Un `Operador` no puede gestionar usuarios ni borrar pagos.
3. Existe una matriz rol→endpoint documentada y probada.
4. Los endpoints nuevos se deniegan por defecto si no declaran política.

---

### SEC-09 — Sin cambio/reset de contraseña, sin MFA y login permite cuentas inactivas

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟠 **High** |

**Descripción.** No existe endpoint ni UI para cambiar contraseña, recuperarla o revocarla. `AuthLoginAsync` **no verifica `user.Active`**, por lo que una cuenta desactivada puede iniciar sesión. No hay MFA. El enlace "¿Olvidaste tu contraseña?" es `href="#"`.

**Evidencia.**
- `backend/.../Infrastructure/Persistance/AuthRepository.cs:25-39` — no consulta `user.Active` antes de emitir tokens.
- `Features/Auth/**` — no hay `ChangePassword`, `ForgotPassword`, `ResetPassword`.
- `UserRoutes.cs:21` — solo `GET /me`.
- `frontend/src/app/login/page.tsx:171-177` — enlace muerto.
- `frontend/src/app/settings/page.tsx:180-268` — perfil solo lectura.

**Riesgo.** Credenciales comprometidas no pueden rotarse; cuentas dadas de baja siguen activas; sin segundo factor.

**Impacto en usuarios.** Acceso persistente de exempleados o atacantes; imposibilidad de remediar un compromiso.

**Recurso.** Autenticación y gestión de usuarios.

**Recomendación.** Bloquear login si `!Active`. Implementar cambio de contraseña autenticado (verificando la actual), reset por email con token de un solo uso y expiración, invalidación de todas las sesiones al cambiar contraseña, y MFA TOTP para roles administrativos.

**Alternativas.**
- **A. Existente:** endpoints propios + BCrypt + tokens de reset hasheados con expiración.
- **B. Herramienta:** ASP.NET Core Identity (password reset, lockout, 2FA) o Auth0/Entra.
- **C. Arquitectura:** SSO corporativo con MFA gestionado por el IdP.

**Complejidad.** Media (A), Alta (C).

**Dependencias.** Proveedor de email; SEC-05; SEC-07.

**Criterios de aceptación.**
1. Una cuenta con `Active=false` recibe 401 en login.
2. El usuario puede cambiar su contraseña y se invalidan sus sesiones.
3. El reset usa token de un solo uso, con expiración y sin revelar si el email existe.
4. Los roles administrativos pueden activar MFA.

---

### SEC-10 — Swagger expuesto y API publicada en el host

| | |
|---|---|
| **Clasificación** | Configuración |
| **Severidad** | 🟡 **Medium** |

**Descripción.** Swagger UI/JSON se habilita en todos los entornos sin autenticación (el `if (IsDevelopment())` está comentado). Además, `docker-compose.prod.yml` publica el puerto 8080 en el host; hoy el Security Group no lo abre, pero cualquier cambio de SG lo expone. El gateway no enruta `/swagger`, lo que limita la exposición actual.

**Evidencia.**
- `Infrastructure/Configurations/SwaggerConfiguration.cs:47-57`.
- `docker-compose.prod.yml:44-45` — `"8080:8080"`.
- `infra/ec2.yaml:41-61` — SG no incluye 8080, pero sí 80/3000/5050.

**Riesgo.** Reconocimiento de la API (endpoints, DTOs, esquemas) y, si el puerto se expone, acceso directo saltándose el gateway.

**Impacto en usuarios.** Facilita ataques dirigidos; no expone datos por sí solo.

**Recurso.** `/swagger`, puerto 8080.

**Recomendación.** Habilitar Swagger solo en Development o protegerlo con autenticación y red interna. No publicar 8080 en el host en producción (usar `expose` en lugar de `ports`). Eliminar el puerto 80 si no se usa.

**Alternativas.**
- **A. Existente:** `if (app.Environment.IsDevelopment())` + `expose: 8080`.
- **B. Herramienta:** Swagger con Basic Auth en staging; doc publicada solo en red interna.
- **C. Arquitectura:** documentación separada (OpenAPI versionado) sin UI en runtime.

**Complejidad.** Baja.

**Dependencias.** Ninguna.

**Criterios de aceptación.**
1. En producción `/swagger` devuelve 404.
2. `docker ps` no muestra 8080 publicado en el host de producción.
3. El puerto 80 del SG se elimina o se usa con TLS.

---

### SEC-11 — Ausencia de logging, monitoreo y alertas de seguridad

| | |
|---|---|
| **Clasificación** | Código + Infraestructura + Proceso |
| **Severidad** | 🟠 **High** |

**Descripción.** Serilog está configurado pero **no conectado** al host; el logging de excepciones está comentado; no hay logs de auditoría, ni métricas, ni alarmas, ni retención. La ruta `C:/logs` no existe en Linux (crearía un directorio literal `C:` dentro del contenedor).

**Evidencia.**
- `backend/agenciaViajes.Api/Program.cs:26` — `//builder.Host.UseSerilog();`.
- `Features/Configurations/Logging.cs:9-11` — sink `C:/logs/log-.txt`.
- `ExceptionMiddleware.cs:44,59` — `//logger.LogError(...)`.
- `infra/ec2.yaml` y `rds.yaml` — sin CloudWatch alarms, sin agentes, sin SNS.
- `docker-compose.prod.yml:39-43` — solo logs de Docker con rotación de 10 MB × 3.

**Riesgo.** Los incidentes pasan inadvertidos; no hay evidencia para investigar ni para cumplir obligaciones de notificación; imposibilidad de medir intentos de ataque.

**Impacto en usuarios.** Mayor tiempo de exposición ante un compromiso; notificación tardía o imposible.

**Recurso.** Toda la plataforma.

**Recomendación.** Conectar Serilog a consola (stdout) con formato JSON y recolectar en CloudWatch Logs. Registrar eventos de autenticación (éxito/fallo, IP, user-agent), accesos a PII, cambios y borrados, y errores 5xx. Definir retención, redacción de PII y alarmas (p. ej., > 20 fallos de login/min, 5xx sostenidos, acceso denegado repetido).

**Alternativas.**
- **A. Existente:** Serilog → consola → CloudWatch Logs + métricas de filtro + alarmas SNS.
- **B. Herramienta:** OpenTelemetry + Grafana/Loki/Sentry.
- **C. Arquitectura:** SIEM gestionado (Security Hub/GuardDuty + pipeline centralizado).

**Complejidad.** Media.

**Dependencias.** SEC-06 (correlationId); SEC-16 (auditoría).

**Criterios de aceptación.**
1. Los logs salen por stdout en JSON y se consultan en CloudWatch.
2. Existe una alarma que notifica ante un pico de fallos de login.
3. Los logs de auditoría permiten responder "quién vio/modificó/borró este cliente".
4. La retención está definida y no contiene contraseñas ni tokens.

---

### SEC-12 — Backups sin cifrado explícito ni pruebas de restauración

| | |
|---|---|
| **Clasificación** | Infraestructura |
| **Severidad** | 🟡 **Medium** |

**Descripción.** La plantilla RDS no declara `StorageEncrypted` ni `KmsKeyId`; no hay `DeletionProtection`; no hay procedimiento ni evidencia de restauración; los backups contienen toda la PII.

**Evidencia.**
- `infra/rds.yaml:57-82` — sin `StorageEncrypted`, `DeletionProtection: false` (L79), `MultiAZ: false`.
- `infra/rds.yaml:33-38` — retención 7 días por defecto.
- No hay scripts de backup/restore en el repositorio.

**Riesgo.** Backups legibles por cualquiera con acceso a la cuenta; pérdida de datos por borrado accidental; desconocimiento del RTO/RPO real.

**Impacto en usuarios.** Pérdida permanente de su historial; exposición masiva si se filtra un snapshot.

**Recurso.** RDS, snapshots, S3.

**Recomendación.** Activar cifrado en reposo (KMS), `DeletionProtection`, backups automáticos con retención acorde a la política, copias cifradas y acceso restringido. Documentar y **probar** una restauración trimestral.

**Alternativas.**
- **A. Existente:** `StorageEncrypted: true` + `DeletionProtection: true` + AWS Backup.
- **B. Herramienta:** AWS Backup con vault bloqueado (Vault Lock) y KMS.
- **C. Arquitectura:** réplica de lectura + PITR + export cifrado a otra cuenta/región.

**Complejidad.** Baja (A), Media (B/C).

**Dependencias.** Política de retención (DATA_INVENTORY §5); KMS.

**Criterios de aceptación.**
1. `StorageEncrypted=true` y KMS configurado.
2. `DeletionProtection=true` en producción.
3. Existe un runbook de restauración probado con fecha y resultado.
4. La retención está alineada con la política legal/fiscal validada.

---

### SEC-13 — Gestión de secretos en runtime inadecuada

| | |
|---|---|
| **Clasificación** | Infraestructura + Proceso |
| **Severidad** | 🟠 **High** |

**Descripción.** Los secretos viven en un `.env` plano en el home del usuario `ubuntu`, copiado de una plantilla, con permisos por defecto y sin rotación. Cualquier proceso/usuario con acceso a la instancia o un snapshot EBS los obtiene.

**Evidencia.**
- `infra/ec2.yaml:120-126` — clona el repo en `/home/ubuntu/agenciaViajesFull`, copia `.env.prod.example` a `.env`, chmod solo al entrypoint.
- `docker-compose.prod.yml:25-35` — secretos por `environment`.
- `.env.prod.example:1-45` — plantilla con placeholders.

**Riesgo.** Exposición de credenciales por acceso SSH, backup de EBS, malware o error humano.

**Impacto en usuarios.** Compromiso total de la BD y de la firma de tokens.

**Recurso.** EC2, `.env`, variables de entorno de contenedores.

**Recomendación.** Migrar a AWS Secrets Manager/SSM con IAM role de instancia; `chmod 600` y propietario `root` para cualquier archivo local; no inyectar secretos como variables de entorno visibles (`docker inspect`); rotación periódica y auditada.

**Alternativas.**
- **A. Existente:** SSM Parameter Store (SecureString) + entrypoint que los recupere.
- **B. Herramienta:** Secrets Manager + rotación automática de RDS.
- **C. Arquitectura:** ECS/Fargate con `secrets` nativos; o Vault.

**Complejidad.** Media.

**Dependencias.** IAM role en EC2 (no existe en la plantilla); SEC-03.

**Criterios de aceptación.**
1. No hay secretos en archivos del host ni en `docker inspect`.
2. La instancia usa un IAM role de mínimo privilegio para leer solo sus secretos.
3. Existe rotación documentada y ejecutada.

---

### SEC-14 — Sin cabeceras de seguridad ni CSP

| | |
|---|---|
| **Clasificación** | Configuración |
| **Severidad** | 🟡 **Medium** |

**Descripción.** Ni Next.js ni la API emiten `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy` o `Permissions-Policy`. `next.config.js` no define `headers()`. `layout.tsx` es un componente cliente y escribe `<head>` manualmente.

**Evidencia.**
- `frontend/next.config.js:1-8`.
- `frontend/src/app/layout.tsx:6,170-192`.
- `Program.cs` — sin middleware de headers.

**Riesgo.** Mayor impacto de XSS (que además roba el token de localStorage, SEC-04), clickjacking y fugas de referrer.

**Impacto en usuarios.** Compromiso de sesión y de datos.

**Recurso.** Frontend y API.

**Recomendación.** Definir CSP estricta (nonce/hash, `default-src 'self'`, sin `unsafe-inline`), `X-Content-Type-Options: nosniff`, `frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` mínima. Añadir `poweredByHeader: false`.

**Alternativas.**
- **A. Existente:** `headers()` en `next.config.js` + middleware en .NET.
- **B. Herramienta:** reverse proxy (Nginx) que inyecte headers; CSP reporting endpoint.
- **C. Arquitectura:** CDN/WAF con políticas gestionadas.

**Complejidad.** Baja/Media (CSP requiere ajustar fuentes e imágenes).

**Dependencias.** Autoalojar Google Fonts/imágenes (SEC-25) para una CSP sin terceros.

**Criterios de aceptación.**
1. `curl -I` muestra las cabeceras en frontend y API.
2. La CSP no permite `unsafe-inline` en scripts.
3. No hay violaciones CSP en las rutas principales.

---

### SEC-15 — Endurecimiento incompleto de cookies y refresh tokens

| | |
|---|---|
| **Clasificación** | Código + Configuración |
| **Severidad** | 🟡 **Medium** |

**Descripción.** La cookie `refresh_token` usa `SameSite=Lax`, no tiene prefijo `__Host-`, no se limita a `/api/Auth` y su `Secure` depende de configuración (por defecto `false`). El refresh token es un GUID v4 (122 bits, aceptable) hasheado con SHA-256 sin sal (correcto para tokens de alta entropía, pero conviene documentarlo). No hay detección de reuso: presentar un token revocado no invalida la familia.

**Evidencia.**
- `AuthRoutes.cs:88-96`.
- `AuthRepository.cs:168-178`.
- `RefreshHandler.cs:30-33` — token revocado → error, sin revocar descendientes.
- `docker-compose.prod.yml:33` — `COOKIE_SECURE:-false`.

**Riesgo.** Robo/replay de refresh token; sesión persistente tras un compromiso; CSRF limitado por `SameSite=Lax`.

**Impacto en usuarios.** Suplantación prolongada (hasta 30 días con "recordarme").

**Recurso.** Cookie de refresh, tabla `refresh_tokens`.

**Recomendación.** `__Host-refresh` con `Secure`, `HttpOnly`, `SameSite=Strict` y `Path=/api/Auth`; rotación con detección de reuso (si se presenta un token revocado, revocar toda la familia y alertar); acortar la vida del refresh y usar `CryptographicOperations`/RNG criptográfico; añadir `jti`/familia y `revoked_at`.

**Alternativas.**
- **A. Existente:** endurecer atributos + tabla con `family_id` + `replaced_by`.
- **B. Herramienta:** IdentityServer/Duende o Auth0 con rotación y reuse detection nativos.
- **C. Arquitectura:** cookies opacas de sesión con store en Redis.

**Complejidad.** Media.

**Dependencias.** SEC-02, SEC-07.

**Criterios de aceptación.**
1. La cookie se llama `__Host-refresh` y tiene `Secure; HttpOnly; SameSite=Strict; Path=/api/Auth`.
2. Reutilizar un refresh revocado revoca la familia y genera una alerta.
3. El token se genera con RNG criptográfico.

---

### SEC-16 — Borrado físico de pagos y ausencia de auditoría

| | |
|---|---|
| **Clasificación** | Código + Proceso |
| **Severidad** | 🟠 **High** |

**Descripción.** Los pagos se eliminan con `Remove()` (irreversible), a diferencia de clientes/proveedores/reservas que usan baja lógica. No existe registro de auditoría (quién, cuándo, qué cambió) en ninguna entidad; `Sale` y `Payment` solo tienen timestamps sin autor.

**Evidencia.**
- `Infrastructure/Persistance/PaymentRepository.cs:115-126` — `_context.Payments.Remove(payment)`.
- `ClientRepository.cs:76-88`, `SaleRepository.cs:131-144`, `ProviderRepository.cs:75-87` — baja lógica.
- `Sale.cs:40-42`, `Payment.cs:25-27` — sin `created_by`/`modified_by`.
- No hay tabla `audit_log` (búsqueda sin resultados).

**Riesgo.** Destrucción de evidencia contable/financiera; imposibilidad de detectar fraude o responder a una investigación; incumplimiento de obligaciones de conservación.

**Impacto en usuarios.** Pérdida de historial de pagos; disputas sin evidencia.

**Recurso.** `payments`, `sales`, `clients`, `users`.

**Recomendación.** Prohibir el borrado físico de pagos: usar baja lógica (`voided_at`, `void_reason`) o asientos de reversión. Implementar auditoría append-only (tabla `audit_log` o event store) con actor, acción, entidad, antes/después y correlación. Restringir el borrado a `Admin` y exigir motivo.

**Alternativas.**
- **A. Existente:** soft delete + tabla `audit_log` + triggers/EF interceptor.
- **B. Herramienta:** auditoría de EF Core (Audit.NET) + almacenamiento WORM.
- **C. Arquitectura:** event sourcing para el dominio financiero.

**Complejidad.** Media.

**Dependencias.** SEC-08 (roles), SEC-11 (logging), revisión fiscal.

**Criterios de aceptación.**
1. Ningún endpoint ejecuta `DELETE` físico sobre `payments`.
2. Toda modificación/borrado queda en `audit_log` con actor y timestamp.
3. Se puede reconstruir el estado de un pago en una fecha dada.
4. El borrado requiere rol y motivo.

---

### SEC-17 — Enumeración de usuarios y mensajes de autenticación inconsistentes

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟡 **Medium** |

**Descripción.** El login devuelve 204 en fallo (opaco), pero el signup devuelve `"El nombre de usuario 'X' ya está registrado"`, lo que permite enumerar usuarios. La UI de login/recuperación tampoco unifica mensajes.

**Evidencia.**
- `AuthRoutes.cs:36-39` — 204.
- `SignUpHandler.cs:23-26` — mensaje con el userName.
- `LoginHandler.cs:26` — mensaje genérico (correcto).

**Riesgo.** Descubrimiento de cuentas válidas para fuerza bruta dirigida.

**Impacto en usuarios.** Mayor probabilidad de toma de cuenta.

**Recurso.** `/api/Auth/signup`, `/api/Auth/login`.

**Recomendación.** Respuesta genérica en signup ("Si los datos son válidos, recibirás instrucciones"), 401 uniforme en login y tiempos de respuesta homogéneos. Con SEC-01, el signup deja de ser público y el riesgo desaparece.

**Alternativas.**
- **A. Existente:** mensajes genéricos + rate limit.
- **B. Herramienta:** CAPTCHA.
- **C. Arquitectura:** alta por invitación (elimina la enumeración).

**Complejidad.** Baja.

**Dependencias.** SEC-01.

**Criterios de aceptación.**
1. El signup no revela si un usuario/email existe.
2. Login devuelve siempre el mismo código y mensaje ante credenciales inválidas.

---

### SEC-18 — Dependencias sin análisis de vulnerabilidades (SCA/SBOM)

| | |
|---|---|
| **Clasificación** | Proceso + Código |
| **Severidad** | 🟡 **Medium** |

**Descripción.** El CI compila y ejecuta pruebas, pero no analiza dependencias, no genera SBOM y no bloquea versiones vulnerables. Hay dependencias declaradas sin uso (`next-auth`) y librerías de renderizado PDF en cliente (`html2pdf.js`) que amplían superficie.

**Evidencia.**
- `.github/workflows/ci.yml:20-110` — solo build/test/lint.
- `frontend/package.json:24` — `next-auth` sin importaciones.
- `frontend/package.json:22` — `html2pdf.js`.
- `backend/agenciaViajes.Application.csproj:17-34` — versiones fijadas (positivo), sin `dotnet list package --vulnerable` en CI.

**Riesgo.** Introducir dependencias con CVE conocidos; suministro comprometido.

**Impacto en usuarios.** Compromiso del frontend/back (XSS, RCE) según el CVE.

**Recurso.** `package.json`, `.csproj`, pipeline CI.

**Recomendación.** Añadir `npm audit --audit-level=high`, `dotnet list package --vulnerable` y generación de SBOM (CycloneDX) al CI; Dependabot/Renovate; eliminar dependencias muertas; fijar versiones y verificar integridad.

**Alternativas.**
- **A. Existente:** Dependabot + `npm audit` + `dotnet list package --vulnerable`.
- **B. Herramienta:** Snyk/Trivy/Grype en CI + escaneo de imagen Docker.
- **C. Arquitectura:** registro privado con políticas de admisión.

**Complejidad.** Baja.

**Dependencias.** Acceso a CI.

**Criterios de aceptación.**
1. El CI falla ante vulnerabilidades High/Critical.
2. Se publica un SBOM por release.
3. No hay dependencias sin uso en `package.json`.

---

### SEC-19 — Hardening de contenedores y red incompleto

| | |
|---|---|
| **Clasificación** | Infraestructura |
| **Severidad** | 🟢 **Low** |

**Descripción.** Se usan usuarios no-root y `no-new-privileges` (positivo), pero faltan `read_only`, `cap_drop`, límites de CPU en producción, redes internas separadas y el puerto 5433 de PostgreSQL está publicado en el host en desarrollo.

**Evidencia.**
- `docker-compose.yml:10-12` — `5433:5432`.
- `docker-compose.yml:23-24`, `docker-compose.prod.yml:49-50` — `no-new-privileges` (bien).
- `backend/Dockerfile:42-48`, `frontend/Dockerfile:57-66` — usuario no-root (bien).
- Sin `read_only`, `cap_drop`, `tmpfs`.

**Riesgo.** Movimiento lateral si un contenedor se compromete; exposición de BD en desarrollo.

**Impacto en usuarios.** Bajo directo; amplifica otros hallazgos.

**Recurso.** Contenedores, red Docker.

**Recomendación.** `read_only: true` + `tmpfs` para temporales, `cap_drop: [ALL]`, límites de CPU, red `internal` para BD/API y solo el gateway expuesto. No publicar 5433 salvo en un compose de desarrollo local explícito.

**Alternativas.**
- **A. Existente:** opciones de Compose.
- **B. Herramienta:** Docker Bench for Security / Trivy config scan.
- **C. Arquitectura:** ECS/Fargate con task roles y redes privadas.

**Complejidad.** Baja.

**Dependencias.** SEC-02.

**Criterios de aceptación.**
1. BD y API no tienen puertos publicados al host en producción.
2. Contenedores corren con `read_only` y `cap_drop: ALL`.
3. Un escaneo de configuración no reporta High.

---

### SEC-20 — Modelo interno expuesto en tipos del frontend

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟢 **Low** |

**Descripción.** El tipo `User` del frontend incluye `passwordHash`, `refreshToken` y `refreshTokenExpiryTime`, aunque hoy no se usan. Es un riesgo de fuga accidental si alguien reutiliza el tipo para una respuesta.

**Evidencia.**
- `frontend/src/types/user.ts:6-17`.

**Riesgo.** Exposición de hashes/tokens si se serializa el objeto completo.

**Impacto en usuarios.** Compromiso de credenciales si se materializa.

**Recurso.** Tipos TypeScript.

**Recomendación.** Eliminar esos campos del tipo; usar DTOs de respuesta explícitos (`UserMeResponse`) y un lint que impida importar entidades de dominio en el cliente.

**Alternativas.**
- **A. Existente:** limpiar el tipo.
- **B. Herramienta:** generación de tipos desde OpenAPI.
- **C. Arquitectura:** BFF con DTOs.

**Complejidad.** Baja.

**Dependencias.** Ninguna.

**Criterios de aceptación.**
1. `grep passwordHash frontend/src` no devuelve resultados.
2. Los tipos del cliente solo contienen campos que la API devuelve.

---

### SEC-21 — Validación insuficiente en campos libres y numéricos

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟡 **Medium** |

**Descripción.** Varios campos con límite en BD no se validan antes de persistir: `Sale.Status` (50), `Sale.Description` (1000), `Payment.Notes` (500), porcentajes de proveedor (`numeric(5,2)`) y `Payment.TransactionFee` en update. Un valor excesivo provoca un error de BD que se filtra (SEC-06).

**Evidencia.**
- `SaleConfiguration.cs:52-55,94-98` vs `CreateSaleValidator.cs:9-43` (sin `Status`/`Description`).
- `PaymentConfiguration.cs:62-65` vs `CreatePaymentValidator.cs`.
- `ProviderConfiguration.cs:48,53` vs `CreateProviderValidator.cs` (sin reglas para porcentajes).
- `UpdatePaymentValidator.cs` omite `TransactionFee`.

**Riesgo.** Errores 500, inconsistencia de datos, posible abuso de recursos.

**Impacto en usuarios.** Fallos operativos; datos corruptos.

**Recurso.** Validadores y DTOs.

**Recomendación.** Alinear validadores con los límites de BD; validar rangos y precisión; rechazar texto con control chars; pruebas de contrato para cada DTO.

**Alternativas.**
- **A. Existente:** FluentValidation + reglas compartidas.
- **B. Herramienta:** generación de validadores desde el modelo.
- **C. Arquitectura:** validación en dominio (value objects).

**Complejidad.** Baja.

**Dependencias.** SEC-06.

**Criterios de aceptación.**
1. Todo campo con límite en BD tiene regla equivalente.
2. Un payload sobredimensionado devuelve 400, no 500.
3. Cobertura de pruebas para límites superior/inferior.

---

### SEC-22 — Sin límite de tamaño de request ni protección anti-abuso general

| | |
|---|---|
| **Clasificación** | Configuración |
| **Severidad** | 🟡 **Medium** |

**Descripción.** No se configura `MaxRequestBodySize`, no hay timeouts de aplicación ni límites de concurrencia. KrakenD tiene `timeout: 3000ms` (positivo) pero no rate limit. Un payload grande o muchas conexiones pueden agotar la instancia `t3.micro`.

**Evidencia.**
- `Program.cs` — sin `Kestrel` limits.
- `deploy/KrakenD/krakend.json:4` — timeout, sin `qos`.
- `infra/ec2.yaml:69` — `t3.micro` (1 GB RAM) con swap.

**Riesgo.** DoS por agotamiento de recursos; coste.

**Impacto en usuarios.** Indisponibilidad del servicio.

**Recurso.** API, gateway, EC2.

**Recomendación.** Limitar body (p. ej. 100 KB), timeouts, concurrencia y rate limit por ruta; alarmas de CPU/memoria; WAF si se expone a Internet.

**Alternativas.**
- **A. Existente:** Kestrel limits + KrakenD `qos/rate-limit`.
- **B. Herramienta:** AWS WAF/Shield.
- **C. Arquitectura:** autoescalado/ALB.

**Complejidad.** Baja.

**Dependencias.** SEC-05.

**Criterios de aceptación.**
1. Un body > límite devuelve 413.
2. Existe límite de concurrencia y rate por ruta.
3. Alarmas de CPU/memoria configuradas.

---

### SEC-23 — JWT sin issuer/audience/`jti` y ventana de acceso larga

| | |
|---|---|
| **Clasificación** | Código + Configuración |
| **Severidad** | 🟢 **Low** |

**Descripción.** El token no incluye `iss`, `aud`, `jti` ni rol; la validación desactiva issuer/audience. La expiración es 15 min en dev y 30 min en prod. El secreto es simétrico (HS256) compartido por todos los servicios.

**Evidencia.**
- `AuthRepository.cs:66-84`.
- `AppConfiguration.cs:70-77`.
- `.env.prod.example:20`.

**Riesgo.** Dificulta la revocación y la separación de servicios; un token de un entorno no puede distinguirse formalmente.

**Impacto en usuarios.** Bajo; amplifica SEC-07.

**Recurso.** Emisión/validación de JWT.

**Recomendación.** Añadir `iss`, `aud`, `jti`, `sub`, `iat`, `roles`; validarlos; reducir a 5-10 min; evaluar firma asimétrica (RS256/ES256) con rotación de claves (JWKS).

**Alternativas.**
- **A. Existente:** claims + validación estricta.
- **B. Herramienta:** IdentityServer/Duende/Auth0.
- **C. Arquitectura:** mTLS entre gateway y API + tokens de corta vida.

**Complejidad.** Media.

**Dependencias.** SEC-07, SEC-08.

**Criterios de aceptación.**
1. El token contiene y valida `iss`, `aud`, `jti`, `sub`.
2. La expiración es ≤ 10 min.
3. Existe rotación de claves o plan documentado.

---

### SEC-24 — Sin verificación de email

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟡 **Medium** |

**Descripción.** El signup acepta cualquier email sin verificarlo, y el email es único. Un atacante puede "reservar" el email de un empleado antes de que se registre.

**Evidencia.**
- `SignUpHandler.cs:29-43` — sin token de verificación.
- `UserConfiguration.cs:66-68` — índice único de email.
- `User.cs` — sin `EmailVerified`.

**Riesgo.** Suplantación de identidad y denegación de alta legítima.

**Impacto en usuarios.** Cuentas a nombre de terceros; confusión operativa.

**Recurso.** `/api/Auth/signup`, `users`.

**Recomendación.** Verificación por email con token de un solo uso; `Active=false` hasta verificar; canal de soporte para disputas.

**Alternativas.**
- **A. Existente:** tabla de tokens + email transaccional.
- **B. Herramienta:** proveedor de identidad con verificación nativa.
- **C. Arquitectura:** alta por invitación (elimina el problema).

**Complejidad.** Media.

**Dependencias.** SEC-01, proveedor de email.

**Criterios de aceptación.**
1. Un usuario no verificado no puede iniciar sesión.
2. El token de verificación expira y es de un solo uso.
3. Se registra la verificación.

---

### SEC-25 — Peticiones a terceros sin aviso ni control (fuentes e imágenes)

| | |
|---|---|
| **Clasificación** | Código + Configuración |
| **Severidad** | 🟢 **Low** (privacidad) |

**Descripción.** El layout carga Google Fonts y las páginas públicas cargan imágenes de Unsplash y de `lh3.googleusercontent.com`. Cada visita transmite IP, user-agent y referrer a esos terceros, antes de cualquier consentimiento.

**Evidencia.**
- `frontend/src/app/layout.tsx:176-191`.
- `frontend/src/app/login/page.tsx:289`.
- `frontend/src/app/signup/page.tsx:82`.

**Riesgo.** Transferencia de datos a terceros no documentada; dependencia de disponibilidad.

**Impacto en usuarios.** Perfilado/registro de IP por terceros; funcionalidad rota si el CDN falla.

**Recurso.** Layout, páginas públicas.

**Recomendación.** Autoalojar fuentes e imágenes en `/public`; eliminar preconnect a Google; documentar cualquier tercero restante en el aviso de privacidad.

**Alternativas.**
- **A. Existente:** descargar las fuentes variable y servirlas localmente.
- **B. Herramienta:** `next/font/local` + optimización de imágenes.
- **C. Arquitectura:** CDN propio.

**Complejidad.** Baja.

**Dependencias.** SEC-14 (CSP).

**Criterios de aceptación.**
1. La carga de `/`, `/login` y `/signup` no genera peticiones a dominios de terceros.
2. La CSP no necesita `font-src`/`img-src` externos.

---

## 5. Base de datos

| Control | Estado | Evidencia |
|---|---|---|
| Credenciales | ❌ En repo y en `.env` plano | SEC-03, SEC-13 |
| Cifrado en tránsito | ⚠️ `SSL Mode=Require; Trust Server Certificate=true` (cifra pero no valida certificado) | `docker-compose.prod.yml:27` |
| Cifrado en reposo | ⚠️ No declarado | `infra/rds.yaml:57-82` |
| Acceso desde red pública | ✅ RDS `PubliclyAccessible: false` | `infra/rds.yaml:73` |
| Security Group | ✅ Solo desde SG del EC2 | `infra/rds.yaml:47-52` |
| Separación de ambientes | ⚠️ Misma plantilla; dev publica 5433 | `docker-compose.yml:10-12` |
| Usuarios/roles de BD | ❌ Un solo usuario `postgres` (superusuario) | `infra/rds.yaml:17-20` |
| Backups | ⚠️ 7 días, sin cifrado explícito ni pruebas | SEC-12 |
| Datos personales | ✅ Inventariados | `DATA_INVENTORY.md` |
| PII en logs | ⚠️ No hay logs; al activarlos podría filtrarse | SEC-11 |

**Recomendación adicional:** crear un usuario de aplicación con privilegios mínimos (sin DDL) y un usuario de migraciones separado; rotar la contraseña maestra; habilitar `rds.force_ssl`.

---

## 6. Infraestructura

| Área | Hallazgo | Referencia |
|---|---|---|
| Security Groups | 3000/5050 abiertos a `0.0.0.0/0` sin TLS; 80 abierto sin servicio | `infra/ec2.yaml:48-61` |
| SSH | CIDR parametrizable; por defecto `127.0.0.1/32` (bien), pero la guía sugiere `0.0.0.0/0` "solo para pruebas" | `infra/ec2.yaml:22-25`, `DEPLOY.md:30` |
| IAM | No se define rol de instancia; secretos en disco | `infra/ec2.yaml` |
| Secrets | `.env` plano | SEC-13 |
| HTTPS | ❌ | SEC-02 |
| Docker | Usuario no-root, `no-new-privileges`; faltan `read_only`/`cap_drop` | SEC-19 |
| Variables de entorno | Secretos visibles en `docker inspect` | SEC-13 |
| Logs/monitoreo | Sin CloudWatch/alarmas | SEC-11 |
| Backups EBS | `DeleteOnTermination: true`, sin snapshots | `infra/ec2.yaml:74-81` |
| WAF/Shield | ❌ | SEC-22 |

---

## 7. Seguridad de desarrollo

| Control | Estado |
|---|---|
| Validación de entrada | ⚠️ Parcial (SEC-21) |
| Inyección SQL | ✅ EF Core parametriza; único SQL crudo es `nextval` con literal fijo (`PaymentRepository.cs:143`) |
| XSS | ⚠️ React escapa por defecto y no hay `dangerouslySetInnerHTML`; pero token en `localStorage` + sin CSP (SEC-04, SEC-14) |
| CSRF | ⚠️ `SameSite=Lax` mitiga; no hay token anti-CSRF (SEC-15) |
| Secretos en repo | ❌ (SEC-03) |
| Errores internos | ❌ (SEC-06) |
| Dependencias | ❌ Sin SCA (SEC-18) |
| Archivos subidos | ✅ No existen endpoints de subida |
| Rate limiting | ❌ (SEC-05) |
| Auditoría | ❌ (SEC-16) |
| Pruebas de seguridad | ❌ No hay SAST/DAST en CI |

**Positivo:** contraseñas con BCrypt (`SignUpHandler.cs:35`), política de contraseñas sólida en alta, refresh token hasheado, paginación acotada a 100, CORS con orígenes explícitos y credenciales, contenedores no-root, sin datos de tarjeta, sin seeds con PII.

---

## 8. Prioridad de remediación (resumen)

| # | Hallazgo | Severidad | Esfuerzo | Impacto de cierre |
|---|---|---|---|---|
| 1 | SEC-01 registro público + SEC-08 roles | Critical/High | M | Elimina la vía de acceso no autorizado |
| 2 | SEC-02 TLS | Critical | M | Protege credenciales y PII en tránsito |
| 3 | SEC-03 secretos | Critical | B | Elimina forja de tokens y acceso a BD |
| 4 | SEC-13 gestión de secretos | High | M | Reduce exposición operativa |
| 5 | SEC-09 cambio/reset/MFA + inactivos | High | M | Permite remediar cuentas comprometidas |
| 6 | SEC-05 rate limiting | High | B | Frena fuerza bruta |
| 7 | SEC-07 revocación de sesión | High | M | Limita ventana de robo de token |
| 8 | SEC-16 auditoría y no borrado físico | High | M | Integridad y evidencia |
| 9 | SEC-11 logging/monitoreo | High | M | Detección y respuesta |
| 10 | SEC-04 token en memoria/cookie | High | M | Reduce impacto de XSS |
| 11 | SEC-06 errores | High | B | Elimina filtración |
| 12 | SEC-10/12/14/15/17/18/21/22/24 | Medium | B-M | Endurecimiento |

El plan detallado, con fases y criterios de aceptación, está en `PRIVACY_SECURITY_ROADMAP.md`.

---

## 9. Limitaciones de esta auditoría

- No se ejecutó análisis dinámico ni pruebas de penetración.
- No se verificó el estado real de la infraestructura desplegada (solo plantillas).
- No se auditaron dependencias contra bases de CVE.
- No se revisó el historial completo de Git en busca de secretos antiguos (recomendado: `gitleaks`/`trufflehog`).
- Los hallazgos de configuración de AWS deben confirmarse en la cuenta real.
