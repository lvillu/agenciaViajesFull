# DATA_INVENTORY.md — Inventario de Datos Personales

> **Módulo 2 — Privacy, Data Protection & Application Security Audit**
> Documento de análisis. **No se modificó código, configuración ni infraestructura.**
> Fecha de auditoría: 2026-12-03
> Repositorio: `agenciaViajesFull` (backend .NET 10 + Next.js 16 + PostgreSQL 16 + KrakenD)

---

## 1. Contexto del tratamiento

| Elemento | Valor observado | Evidencia |
|---|---|---|
| Responsable aparente | **Ibarra Travel** (agencia de viajes) | `frontend/src/components/shared/Footer.tsx:46-51`, `AgencyInfo` |
| Giro | Agencia de viajes / gestión de reservas y cobranza | `backend/.../Domain/Entities/Sale.cs`, `Payment.cs` |
| País de operación | **México** (MXN, `SecturReg`, `Estado`, `C.P.`, textos en español) | `AgencyInfo.cs:7-13`, `settings/page.tsx:360-402` |
| Usuarios de la aplicación | Personal interno de la agencia (no clientes finales) | `/signup`, `useAuth`, `User` |
| Titulares de los datos | **Clientes/viajeros** de la agencia y **contactos de proveedores** | `Client.cs`, `Provider.cs` |
| Datos sensibles declarados | Ninguno declarado explícitamente | No existe clasificación ni campo de categoría especial |
| Encargados / proveedores externos | AWS (EC2, RDS), Google Fonts, Unsplash, Google user-content CDN | `infra/ec2.yaml`, `infra/rds.yaml`, `layout.tsx:176-191`, `login/page.tsx:289`, `signup/page.tsx:82` |
| Transferencias internacionales | AWS (región `us-east-1` según guía), Google (fonts/imágenes) | `infra/DEPLOY.md:10` |
| Base de datos | PostgreSQL 16, esquema `snake_case` | `AppDbContext.cs`, `Migrations/` |

> **Nota de rol:** la agencia es probablemente **responsable** de los datos de sus clientes y **responsable** de los datos de su personal. Si comparte datos de viajeros con aerolíneas/hoteles, esos terceros podrían ser **encargados** o **responsables** según el caso. Esta calificación debe validarla un especialista legal (ver `PRIVACY_AUDIT.md §9`).

---

## 2. Inventario por entidad y campo

### 2.1 `clients` — Clientes / viajeros

Origen del dato: formulario `ClientFormModal.tsx` (alta/edición manual por el personal) y creación rápida desde la reserva (`reservas/nueva/page.tsx:255-268`).
Endpoint: `POST/PUT /api/Client` → `ClientRoutes.cs:32-33`.

| Dato | Campo / columna | Ubicación | Finalidad observada | ¿Obligatorio? | Personal / sensible | ¿Justificación documentada? | ¿Se comparte? | ¿Conservar? | Recomendación |
|---|---|---|---|---|---|---|---|---|---|
| Nombre | `name` / `name` | Form `ClientFormModal.tsx:140`; `Client.cs:6`; `clients.name` | Identificar al viajero en la reserva | Sí | Personal (identificativo) | No | No actualmente | Sí | Mantener. Documentar finalidad y base legal. |
| Apellido | `lastName` / `last_name` | `ClientFormModal.tsx:148`; `Client.cs:7` | Identificar al viajero | Sí | Personal (identificativo) | No | No | Sí | Mantener. |
| Dirección | `address` / `address` | `ClientFormModal.tsx:159`; `Client.cs:8`; máx. 500 | **Finalidad declarada: contacto / entrega de documentación.** No se usa en ningún flujo implementado (no hay facturación, envíos ni logística) | No | Personal (domicilio) | No | No | Sí, si se usa | **Documentar** la finalidad (entrega de documentos, facturación) y volverla opcional; si no se usa, **eliminar**. |
| Teléfono | `phone` / `phone` | `ClientFormModal.tsx:169`; `Client.cs:9`; máx. 20 | Contacto **operativo** del viajero (cambios de vuelo, coordinación) — finalidad primaria | Sí | Personal (contacto) | No | No | Sí | Mantener; documentar que el uso comercial requiere consentimiento aparte. |
| Email | `email` / `email` | `ClientFormModal.tsx:178`; `Client.cs:10`; máx. 255 | Contacto operativo / envío de comprobantes — finalidad primaria | No | Personal (contacto) | No | No | Sí | Mantener; separar contacto operativo de comunicaciones comerciales (requieren consentimiento adicional). |
| Fecha de nacimiento | `birthDate` / `birth_date` | `ClientFormModal.tsx:189`; `Client.cs:11` | **Finalidad declarada: felicitación de cumpleaños — finalidad SECUNDARIA**, no necesaria para prestar el servicio de viaje. No implementada aún | No | Personal (revela edad; **no** es dato sensible bajo LFPDPPP) | No | No | **Condicionada** | **Decidido (D11):** guardar solo **día y mes**, eliminar el año. Requiere consentimiento u oposición y declararse en el aviso. |
| Estatus | `active` | `Client.cs:12` | Baja lógica | N/A | No personal | N/A | No | Sí | Mantener, pero añadir `deleted_at` y política de purga. |

**Observaciones:**
- El borrado de cliente es **lógico** (`Active = false`, `ClientRepository.cs:76-88`). El registro y todos sus datos personales permanecen indefinidamente.
- El listado muestra email, teléfono, dirección y fecha de nacimiento **sin enmascarar** (`clientes/page.tsx:182-187`).
- La búsqueda indexa nombre, apellido, email, teléfono y dirección (`ClientRepository.cs:33-42`). Es una funcionalidad legítima, pero amplía la superficie de exposición.
- **Los datos son básicos, pero el conjunto no es de bajo riesgo.** Nombre + teléfono + email + domicilio + fecha de nacimiento + historial de viajes + montos forman un perfil completo de una persona. La protección debe dimensionarse por el **conjunto** y por quién puede acceder a él, no por campo individual.
- **Finalidades primarias vs. secundarias.** El contacto para operar el viaje (cambios de vuelo, comprobantes, cobranza) es una finalidad primaria. La felicitación de cumpleaños y cualquier promoción son **secundarias**: requieren mecanismo de consentimiento u oposición y deben declararse por separado en el aviso.

---

### 2.2 `users` — Usuarios de la aplicación (personal)

Origen: formulario de registro público `/signup` y creación directa en BD.
Endpoint: `POST /api/Auth/signup` → `AuthRoutes.cs:29`.

| Dato | Campo / columna | Ubicación | Finalidad | ¿Obligatorio? | Personal / sensible | ¿Justificación documentada? | ¿Se comparte? | ¿Conservar? | Recomendación |
|---|---|---|---|---|---|---|---|---|---|
| Nombre | `name` | `User.cs:7`; `users.name` | Identificación del empleado | Sí | Personal | No | No | Sí | Mantener. |
| Apellido | `lastName` | `User.cs:8` | Identificación | Sí | Personal | No | No | Sí | Mantener. |
| Usuario | `userName` | `User.cs:9`; índice único | Autenticación | Sí | Personal (identificador) | Parcial (auth) | No | Sí | Mantener. |
| Email | `email` | `User.cs:10`; índice único | Autenticación / contacto | Sí | Personal | Parcial (auth) | No | Sí | Mantener. **No se verifica** (ver hallazgo SEC-24). |
| Contraseña (hash) | `passwordHash` | `User.cs:12`; BCrypt | Autenticación | Sí | Secreto de autenticación (no es dato personal por sí mismo) | Sí | No | Sí | Mantener; nunca exponer en DTOs. |
| Refresh token (legado) | `RefreshToken`, `RefreshTokenExpiryTime` | `User.cs:14-15` | **Sin uso**: la sesión real usa `refresh_tokens` | No | Secreto | No | No | **No** | **Eliminar columnas legadas** (minimización y reducción de superficie). |
| Avatar | `userIconUrl` | `User.cs:17` | Personalización | No | Personal (imagen) | No | No | Sí | Mantener; validar URLs y consentimiento de imagen. |
| Estatus | `active` | `User.cs:18` | Baja lógica | N/A | No personal | N/A | No | Sí | Mantener. |
| Rol / permisos | — | **No existe** | — | — | — | — | — | **Falta** | Añadir modelo de roles (ver `SECURITY_AUDIT.md SEC-08`). |
| Fecha de alta | — | **No existe** | — | — | — | — | — | **Falta** | Añadir `created_at` para trazabilidad y retención. |

---

### 2.3 `refresh_tokens` — Sesiones

| Dato | Campo | Ubicación | Finalidad | Personal | Conservar | Recomendación |
|---|---|---|---|---|---|---|
| Usuario asociado | `user_id` | `RefreshToken.cs` | Vincular sesión a usuario | Indirecto | Sí | Mantener. |
| Hash del token | `token_hash` (SHA-256) | `RefreshToken.cs:13` | Validar sesión sin almacenar el token | Secreto | Sí | Mantener. |
| Fecha de creación / expiración | `created_at`, `expires_at` | `RefreshToken.cs` | Control de vigencia | No | Sí | Mantener. |
| Revocado | `is_revoked` | `RefreshToken.cs` | Invalidar sesión | No | Sí | Mantener, pero **purgar** tokens expirados/revocados con un job. |

**Observación:** solo se limpian tokens expirados al iniciar sesión (`AuthRepository.cs:41-45`). No hay purga programada ni retención definida.

---

### 2.4 `providers` — Proveedores y contactos

| Dato | Campo | Ubicación | Finalidad | ¿Obligatorio? | Personal | ¿Se comparte? | Recomendación |
|---|---|---|---|---|---|---|---|
| Nombre comercial | `name` | `Provider.cs:6` | Identificar proveedor | Sí | Puede ser empresa (no personal) | No | Mantener. |
| Acrónimo | `acronym` | `Provider.cs:7` | Referencia interna | Sí | No | No | Mantener. |
| Email | `email` | `Provider.cs:8` | Contacto comercial | Sí | Personal (contacto de tercero) | No | Informar al contacto o documentar base legal. |
| Teléfono | `phone` | `Provider.cs:9` | Contacto comercial | Sí | Personal | No | Igual que arriba. |
| Nombre del contacto | `providerContactName` | `Provider.cs:10` | Contacto operativo | Sí | Personal (tercero) | No | Igual que arriba. |
| % anticipo / días de pago / % utilidad | `depositPercentage`, `finalPaymentDaysBefore`, `profitPercentage` | `Provider.cs:11-13` | Configuración comercial | No | No personal (dato de negocio) | No | Mantener. |

> Los datos del contacto del proveedor son datos personales de un tercero (persona física). La agencia debe valorar si existe base legal y si debe informarle. **Requiere revisión legal.**

---

### 2.5 `sales` — Reservas

| Dato | Campo | Ubicación | Finalidad | Personal / sensible | Observaciones |
|---|---|---|---|---|---|
| Cliente | `client_id` | `Sale.cs:7` | Vincular reserva al viajero | Personal (indirecto) | FK con `DeleteBehavior.Restrict` (`SaleConfiguration.cs:30-33`). |
| Proveedor | `provider_id` | `Sale.cs:9` | Proveedor del servicio | Indirecto | Opcional. |
| Número de reserva | `reservationNumber` | `Sale.cs:11` | Referencia del proveedor | Personal (identificador de viaje) | Puede contener datos del viajero. |
| Descripción | `description` (texto libre, máx. 1000) | `Sale.cs:13` | Detalle del viaje | **Riesgo de dato sensible** | Campo libre donde el personal puede escribir alergias, condiciones médicas, discapacidad, etc. **Sin control ni advertencia.** Ver `PRIVACY_AUDIT.md PRIV-04`. |
| Monto total / anticipo / comisión | `totalAmount`, `requiredDeposit`, `commissionableAmount`, `profitPercentage` | `Sale.cs:15-28` | Cobranza y comisión | Personal (patrimonial/financiero) | No es "sensible" bajo LFPDPPP, pero sí dato financiero. |
| Fechas de viaje / pago | `travelDate`, `returnDate`, `finalPaymentDueDate` | `Sale.cs:30-34` | Operación y cobranza | Personal (hábitos/ubicación temporal) | Minimizar precisión si no se requiere. |
| Estatus | `status` | `Sale.cs:36` | Operación | No | — |
| Auditoría | `createdAt`, `modifiedAt`, `active` | `Sale.cs:38-42` | Trazabilidad básica | No | No registra **quién** creó/modificó. |

---

### 2.6 `payments` — Pagos

| Dato | Campo | Ubicación | Finalidad | Personal / sensible | Observaciones |
|---|---|---|---|---|---|
| Reserva | `sale_id` | `Payment.cs:7` | Vincular pago | Indirecto | — |
| Folio | `folioNumber` | `Payment.cs:9` | Comprobante interno | No | Secuencia PostgreSQL. |
| Tipo de pago | `paymentType` | `Payment.cs:11` | Clasificar (anticipo/abono/liquidación) | No | — |
| Fecha / monto / tipo de cambio / comisión | `paymentDate`, `amount`, `exchangeRate`, `amountMXN`, `transactionFee` | `Payment.cs:13-21` | Cobranza y contabilidad | Personal (financiero) | **No se almacenan datos de tarjeta**: positivo. |
| Notas | `notes` (texto libre) | `Payment.cs:23` | Observaciones | **Riesgo de dato personal/sensible** | Campo libre sin control. |
| Auditoría | `createdAt`, `modifiedAt` | `Payment.cs:25-27` | Trazabilidad básica | No | **El borrado es físico** (`PaymentRepository.cs:115-126`) y **no hay log de auditoría**. |

---

### 2.7 `agency_info` — Datos de la agencia

| Dato | Campo | Personal | Observación |
|---|---|---|---|
| Nombre, dirección, ciudad, estado, CP | `Name`, `Address`, `City`, `State`, `ZipCode` | Datos de negocio; el teléfono/email pueden ser de una persona | Se publican en comprobantes PDF. |
| Teléfono, email | `Phone`, `Email` | Posible dato personal de contacto | Documentar finalidad. |
| Registro SECTUR | `SecturReg` | Dato de negocio | — |
| Redes sociales / logo | `Facebook`, `Instagram`, `LogoUrl` | Datos de negocio | Validar URLs. |

---

## 3. Flujo de datos (dónde se recogen, dónde se usan, a dónde van)

```
Personal de la agencia
  │  (login: username + password)
  ▼
Frontend Next.js (:3000)
  │  HTTPS? ❌ (HTTP en plantilla de producción)
  ▼
KrakenD Gateway (:5050)
  │  Authorization: Bearer <JWT>
  ▼
API .NET (:8080)
  │
  ├─► PostgreSQL (RDS en AWS us-east-1)  ← clientes, reservas, pagos, usuarios
  │
  └─► Sin integraciones externas de negocio
      (no hay email, SMS, pasarela de pago, analytics ni CRM)

Navegador del usuario
  ├─► Google Fonts (IP, User-Agent)           layout.tsx:176-191
  ├─► Unsplash (IP, referrer)                 login/page.tsx:289
  └─► lh3.googleusercontent.com (IP, referrer) signup/page.tsx:82
```

**No se detectaron** integraciones con pasarelas de pago, servicios de email, analítica, CRM ni APIs de terceros desde el backend (`grep HttpClient|SendGrid|Stripe|Twilio|Firebase` → sin resultados).

---

## 4. Transferencias y encargados

| Tercero | Datos expuestos | Medio | Base contractual documentada | Evaluación |
|---|---|---|---|---|
| **AWS** (EC2 + RDS) | Todos los datos de la BD y backups | Infraestructura | No verificada en el repositorio | Encargado del tratamiento. Requiere acuerdo de encargo y verificación de región/retención. |
| **Google Fonts** | IP, User-Agent, referrer del navegador | HTTP a `fonts.googleapis.com` / `fonts.gstatic.com` | No | Transferencia a tercero en cada carga, incluso antes de login. Se puede **autoalojar** la fuente. |
| **Unsplash** | IP, referrer (página de login) | Imagen remota | No | Solo página pública de login. Autoalojar la imagen. |
| **Google user-content CDN** | IP, referrer (página de signup) | Imagen remota | No | Solo página pública de signup. Autoalojar la imagen. |
| **GitHub** | Código fuente (sin datos de producción) | Repositorio | N/A | Verificar que no se hayan subido secretos o dumps. |
| Proveedores de viaje (aerolíneas, hoteles) | Datos de viajeros | **Fuera de la aplicación** (proceso manual) | No documentada | Debe documentarse la base legal y el aviso. |

---

## 5. Matriz de conservación (propuesta, sujeta a validación legal/fiscal)

| Categoría | Estado actual | Retención propuesta | Fundamento |
|---|---|---|---|
| Cliente activo | Indefinida | Mientras exista relación contractual + plazo legal aplicable | Operación |
| Cliente dado de baja (soft delete) | **Indefinida** | Conservar datos mínimos por plazo fiscal/contractual; luego **anonimizar o eliminar** | Minimización |
| Reservas y pagos | Indefinida; pagos se pueden **borrar físicamente** | Conservar por el plazo contable/fiscal aplicable (**validar con contador/abogado**) | Obligaciones fiscales/contables |
| Usuarios (personal) | Indefinida; sin `created_at` | Mientras dure la relación laboral + plazo aplicable | Operación / laboral |
| Refresh tokens | Hasta expiración; purga solo al login | Purgar expirados/revocados con job diario | Seguridad |
| Logs de aplicación | **No existen** (Serilog no conectado) | Definir retención y redacción de PII | Seguridad / auditoría |
| Backups RDS | 7 días (parámetro por defecto) | Definir según RPO/RTO y obligaciones; cifrar y probar restauración | Continuidad |

> ⚠️ **No se fija ningún plazo legal en este documento.** Los plazos de conservación fiscal/contable y de atención de derechos deben ser confirmados por asesoría legal y fiscal en México.

---

## 6. Datos que NO deberían recopilarse (o requieren justificación)

| Dato | Motivo | Acción propuesta |
|---|---|---|
| `birthDate` (año) | **Decidido (D11):** la finalidad declarada (felicitación) solo requiere día y mes; el año revela edad sin necesidad | Eliminar el año (migración) y registrar consentimiento u oposición para la felicitación (PRIV-04). |
| `address` | No se usa en ningún flujo implementado | Documentar finalidad real (entrega de documentos, facturación) y hacerla opcional, o eliminar. |
| `description` / `notes` libres | Pueden capturar datos sensibles sin control | Añadir advertencia, guía de captura y, si aplica, campo separado con consentimiento. |
| `RefreshToken` / `RefreshTokenExpiryTime` en `users` | Columnas legadas sin uso | Eliminar. |
| `passwordHash` en el tipo TypeScript `User` | El frontend no debe conocer el modelo completo | Eliminar del tipo; usar DTOs. |

---

## 7. Inventario de datos por endpoint (resumen)

| Endpoint | Método | Datos personales devueltos/recibidos | Auth | Observación |
|---|---|---|---|---|
| `/api/Auth/signup` | POST | Nombre, apellido, email, usuario, contraseña | **Pública** | Crea cuentas sin aprobación (SEC-01). |
| `/api/Auth/login` | POST | Usuario, contraseña → JWT + refresh | Pública | Sin rate limit (SEC-05). |
| `/api/Auth/refresh` | POST | Refresh token (cookie) | Cookie | Sin detección de reuso (SEC-15). |
| `/api/Auth/logout` | POST | Refresh token | Pública | No revoca el access token (SEC-07). |
| `/api/User/me` | GET | Nombre, email, usuario, avatar | Autenticado | Correcto (solo el propio usuario). |
| `/api/Client` | GET | Lista completa de clientes (PII) | Autenticado | Sin roles (SEC-08). |
| `/api/Client/{id}` | GET/PUT/DELETE | PII del cliente | Autenticado | Sin verificación de pertenencia (single-tenant). |
| `/api/Provider` | GET/POST/PUT/DELETE | Contacto del proveedor | Autenticado | Sin roles. |
| `/api/Sale` | GET/POST/PUT/DELETE | Reservas + clientes | Autenticado | Sin roles. |
| `/api/Payment` | GET/POST/PUT/DELETE | Pagos + cliente | Autenticado | Borrado físico (SEC-16). |
| `/api/Dashboard/*` | GET | Agregados + nombres de clientes | Autenticado | Expone PII en tablas de detalle. |
| `/api/AgencyInfo` | GET/PUT | Datos de la agencia | Autenticado | Sin roles. |
| `/health` | GET | — | Pública | Correcto. |
| `/swagger` | GET | Documentación de la API | **Pública en el API** | No enrutado por KrakenD, pero alcanzable si el puerto 8080 se expone (SEC-10). |

---

## 8. Conclusiones del inventario

1. **No existe un registro formal de actividades de tratamiento** ni una clasificación de datos.
2. Los datos son **básicos**, pero su agregación forma un perfil completo. `birthDate` responde a una **finalidad secundaria** (felicitación) que aún no está declarada ni consentida, y `address` no tiene uso implementado.
3. La **conservación es indefinida** y el borrado de clientes es solo lógico; los pagos se pueden borrar físicamente sin auditoría.
4. **No hay transferencias documentadas** a AWS ni a Google, ni acuerdos de encargo verificables en el repositorio.
5. El inventario debe convertirse en un **registro vivo** (versión, dueño, fecha de revisión) y revisarse en cada nueva feature que capture datos.
