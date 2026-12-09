# PRIVACY_AUDIT.md — Auditoría de Privacidad y Protección de Datos

> **Módulo 2 — Privacy, Data Protection & Application Security Audit**
> Documento de análisis. **No se modificó código, configuración ni infraestructura.**
> Fecha: 2026-12-03 · Jurisdicción analizada: **México**
>
> ⚠️ **Este documento no es asesoría jurídica.** Separa hallazgos técnicos de conclusiones legales. Las obligaciones, plazos y autoridades deben ser confirmados por un especialista legal (ver §9).

---

## 1. Resumen ejecutivo

La aplicación **no cuenta con aviso de privacidad, términos de uso ni política de cookies**, pese a tratar datos personales de clientes (nombre, teléfono, email, dirección, fecha de nacimiento) y de su propio personal.

El único intento de consentimiento —la casilla de `/signup`— **no está conectada a nada**: no se valida, no se envía al backend y los enlaces a "Términos" y "Privacidad" apuntan a `#`. No existe evidencia de cuándo, cómo ni qué versión aceptó cada usuario.

Tampoco existen mecanismos para ejercer derechos ARCO, revocar el consentimiento o eliminar una cuenta, ni una política de conservación: los clientes "eliminados" siguen en la base de datos indefinidamente y los pagos pueden borrarse físicamente.

**Riesgo de privacidad global: Alto.** La causa raíz es la ausencia de un **marco de gobernanza de datos** (aviso, registro de tratamientos, retención, derechos y encargados), agravada por fallos técnicos de acceso descritos en `SECURITY_AUDIT.md`.

---

## 2. Contexto del tratamiento

| Pregunta | Respuesta observada | Evidencia |
|---|---|---|
| ¿Quién es el responsable? | Ibarra Travel (agencia de viajes) | Branding en `Footer.tsx:46-51`, `AgencyInfo` |
| ¿Organización pública o privada? | Privada | Modelo de negocio |
| ¿Dónde opera? | México (MXN, SECTUR, estados, CP) | `AgencyInfo.cs:7-13`, `settings/page.tsx` |
| ¿Dónde están los titulares? | Principalmente México (clientes de la agencia) | Naturaleza del negocio |
| ¿Quiénes son los titulares? | **Clientes/viajeros** (no son usuarios de la app) y **personal** (usuarios de la app) | `Client.cs`, `User.cs` |
| ¿Datos sensibles? | No declarados, pero **posibles** en campos libres (`description`, `notes`) | `Sale.cs:13`, `Payment.cs:23` |
| ¿Servicios externos? | AWS (EC2/RDS), Google Fonts, Unsplash, Google CDN | `infra/`, `layout.tsx`, `login/page.tsx`, `signup/page.tsx` |
| ¿Transferencias internacionales? | AWS `us-east-1`; Google (fonts/CDN) | `infra/DEPLOY.md:10` |
| ¿Menores? | Posible: viajeros menores de edad con fecha de nacimiento | `Client.BirthDate` |

> **Punto clave de rol:** la agencia captura datos de personas que **no son sus usuarios** (los viajeros). El personal de la agencia introduce esos datos. Esto significa que el ejercicio de derechos no puede depender de un login del titular: debe existir un **canal de atención** operado por la agencia.

---

## 3. Aviso de privacidad

### 3.1 Estado por requisito

| Requisito | Estado | Evidencia / nota |
|---|---|---|
| ¿Existe un aviso de privacidad? | ❌ **No existe** | No hay rutas `/privacidad`, `/aviso`, `/legal` (`frontend/src/app/`) |
| ¿Dónde se presenta? | ❌ En ningún lugar | Enlaces `href="#"` en `signup/page.tsx:327,331` y `Footer.tsx:56-70` |
| ¿Disponible **antes** de recopilar? | ❌ No | El signup recopila nombre, email y contraseña sin aviso previo |
| ¿Versión simplificada e integral? | ❌ No existe ninguna | — |
| ¿Identifica al responsable? | ❌ No | Solo el nombre comercial en el footer |
| ¿Explica los datos recopilados? | ❌ No | — |
| ¿Distingue datos sensibles? | ❌ No | No hay clasificación; los campos libres podrían capturarlos |
| ¿Especifica finalidades? | ❌ No | No hay finalidades documentadas ni primarias/secundarias |
| ¿Informa opciones para limitar uso/divulgación? | ❌ No | — |
| ¿Explica cómo ejercer derechos ARCO? | ❌ No | No hay canal, formato ni plazo |
| ¿Establece cómo se informarán cambios? | ❌ No | No hay versionado |
| ¿Menciona transferencias/encargados? | ❌ No | AWS y Google no se mencionan |
| ¿Menciona cookies? | ❌ No | Se usa `av_session` y `refresh_token` sin política |
| ¿Medio para revocar consentimiento? | ❌ No | — |

### 3.2 Consecuencia

La ausencia del aviso no es solo un defecto de UX: impide que el titular conozca quién trata sus datos, para qué, con quién se comparten y cómo defenderlos. Bajo la LFPDPPP vigente en México, el aviso de privacidad es una obligación autónoma del responsable, **independiente de que exista o no consentimiento** (ver §9).

### 3.3 Información que debe proporcionar el responsable (checklist para el negocio)

El responsable debe definir y entregar al equipo técnico/legal:

**Identidad y contacto**
- [ ] Razón social completa y RFC del responsable.
- [ ] Domicilio fiscal y domicilio para atención de derechos.
- [ ] Correo y teléfono de privacidad (buzón dedicado, no el genérico de ventas).
- [ ] Nombre y cargo del responsable de privacidad / oficial de datos (si se designa).

**Tratamientos**
- [ ] Lista definitiva de finalidades **primarias** (operar la reserva, cobrar, facturar, comunicar cambios del viaje).
- [ ] Lista de finalidades **secundarias** (felicitación de cumpleaños, marketing, encuestas, promociones) y si se requiere consentimiento u oposición.
- [ ] Datos estrictamente necesarios por finalidad (ver `DATA_INVENTORY.md`).
- [ ] Base legal de cada tratamiento (contractual, legal, consentimiento).
- [ ] Tratamiento de datos de **menores** y de **terceros viajeros**.
- [ ] Uso de campos libres (`description`, `notes`) y prohibición de datos sensibles.

**Compartición**
- [ ] Proveedores de viaje (aerolíneas, hoteles, tour operadores) y qué datos reciben.
- [ ] Encargados tecnológicos (AWS, proveedor de email, hosting).
- [ ] Transferencias nacionales/internacionales y su base legal.
- [ ] Contratos/acuerdos de encargo y cláusulas de confidencialidad.

**Derechos y cambios**
- [ ] Procedimiento ARCO, formato de solicitud, verificación de identidad y plazos.
- [ ] Medio para revocar el consentimiento.
- [ ] Política de retención por tipo de dato (con validación fiscal/contable).
- [ ] Mecanismo de notificación de cambios al aviso y versionado.
- [ ] Política de cookies y tecnologías de rastreo.

**Seguridad e incidentes**
- [ ] Medidas de seguridad declarables (cifrado, control de acceso, respaldos).
- [ ] Procedimiento de notificación de incidentes y contacto.

---

## 4. Consentimiento y preferencias

### 4.1 Estado actual

| Aspecto | Estado | Evidencia |
|---|---|---|
| Casilla de consentimiento en signup | ⚠️ **Existe pero es inerte** | `signup/page.tsx:45,309-335` |
| ¿Se valida antes de enviar? | ❌ No | `onSubmit` (`signup/page.tsx:55-63`) no consulta `termsAccepted` |
| ¿Está en el esquema Zod? | ❌ No | `signupSchema` (`validationSchemas.ts:23-52`) no incluye el campo |
| ¿Se envía al backend? | ❌ No | `SignUpRequest` (`types/user.ts:48-55`) no tiene campo de consentimiento |
| ¿Se registra versión/fecha/IP? | ❌ No | No existe tabla ni campo |
| ¿Valores premarcados? | ✅ No (inicia en `false`) | `useState(false)` |
| ¿Consentimiento para finalidades secundarias? | ❌ No existe | No hay marketing ni preferencias |
| ¿Preferencias de comunicación? | ❌ No | No hay centro de preferencias |
| ¿Revocación? | ❌ No | No hay mecanismo |
| ¿Diferenciación consentimiento vs. términos? | ❌ No | Se mezclan en una sola frase |
| ¿Consentimiento separado por finalidad? | ❌ No | — |

### 4.2 Análisis

- La casilla actual **no cumple ninguna función**: no bloquea el registro, no deja rastro y no se puede probar. Es peor que no tenerla, porque genera una apariencia de cumplimiento.
- Los enlaces a Términos y Privacidad son `href="#"`, por lo que el usuario **no puede leer aquello que supuestamente acepta**.
- No toda actividad requiere consentimiento expreso: la ejecución de un contrato de viaje y las obligaciones fiscales pueden amparar tratamientos sin consentimiento. Pero **el aviso de privacidad sigue siendo obligatorio** y las finalidades secundarias sí requieren mecanismos de oposición/limitación.
- El consentimiento debe ser **informado, expreso e inequívoco** para datos sensibles o finalidades secundarias; para las primarias puede bastar la relación contractual, según la calificación legal.
- **Caso concreto de este sistema:** el contacto para operar la reserva es finalidad primaria; la **felicitación de cumpleaños** es finalidad secundaria. Hoy no hay aviso que la declare ni forma de oponerse, así que el dato se trata sin base acreditada. No es un problema de "tener el dato", es un problema de **no poder demostrar que el titular lo autorizó**.
- **Los datos básicos no equivalen a bajo riesgo:** el valor del conjunto (identidad + contacto + domicilio + fecha de nacimiento + historial de viajes + montos) permite perfilar a una persona. La protección depende de la **agregación** y del **acceso**, no del número de campos.

### 4.3 Recomendación

1. Publicar aviso de privacidad integral y simplificado, versionados y accesibles antes del registro.
2. Separar en el signup: (a) aceptación de términos de uso, (b) reconocimiento del aviso de privacidad, (c) consentimiento opcional para finalidades secundarias.
3. Persistir `consent_version`, `consent_timestamp`, `consent_ip`, `user_id` y el texto exacto aceptado.
4. Bloquear el envío si falta la aceptación obligatoria, tanto en frontend como en backend.
5. Implementar centro de preferencias y revocación.

---

## 5. Minimización de datos

El detalle está en `DATA_INVENTORY.md`. Síntesis:

| Categoría | Evaluación |
|---|---|
| Datos necesarios y justificados | Nombre, apellido, teléfono, email (contacto **operativo**), datos de reserva y pago |
| Dato con finalidad **secundaria** | `birthDate`: la felicitación de cumpleaños no es necesaria para el viaje; requiere consentimiento u oposición y solo se necesitan día y mes (el año revela edad innecesariamente) |
| Dato pendiente de justificar | `address`: no se usa en ningún flujo implementado; documentar finalidad real o eliminar |
| Datos de alto riesgo en texto libre | `Sale.Description`, `Payment.Notes` (pueden contener salud, discapacidad, religión, etc.) |
| Datos técnicos innecesarios | `users.refresh_token`, `users.refresh_token_expiry_time` (legado) |
| Datos de terceros | `providers.provider_contact_name`, `email`, `phone` |
| Datos que **no** se recopilan (positivo) | Tarjetas, CURP/RFC, identificación oficial, geolocalización, biometría |

**Recomendación:** aplicar el principio de "solo lo necesario": justificar cada campo o eliminarlo; añadir advertencias en campos libres; separar los datos sensibles si el negocio realmente los necesita (p. ej., requerimientos alimenticios o médicos), con consentimiento expreso y acceso restringido.

---

## 6. Retención y eliminación

| Situación | Comportamiento actual | Riesgo |
|---|---|---|
| Cliente "eliminado" | Baja lógica (`Active=false`); datos intactos para siempre | Conservación indefinida sin justificación |
| Reserva "eliminada" | Baja lógica (`Active=false`) | Igual |
| Proveedor "eliminado" | Baja lógica | Igual |
| Pago "eliminado" | **Borrado físico** (`Remove`) | Destrucción de evidencia contable |
| Usuario | No se puede eliminar | Sin derecho de cancelación |
| Refresh tokens | Purga solo de expirados al hacer login | Tokens revocados se acumulan |
| Backups | 7 días (RDS) | PII persiste tras un borrado lógico |

**Recomendación:** definir una **política de retención** aprobada por negocio/legal/fiscal, con:
- Plazo por categoría (operativo, fiscal, laboral).
- Transición de "baja lógica" a anonimización o borrado seguro al vencer el plazo.
- Excepción documentada para registros contables (no se borran; se bloquean).
- Procedimiento para backups (ventana de persistencia conocida y documentada).
- Job automatizado de purga con evidencia.

> ⚠️ **No se fijan plazos legales en este documento.** Deben validarse con asesoría fiscal/legal en México (obligaciones contables, fiscales y laborales).

---

## 7. Transferencias y encargados

| Tercero | Datos | ¿Documentado? | Acción |
|---|---|---|---|
| AWS (EC2/RDS, `us-east-1`) | Toda la BD y backups | ❌ | Acuerdo de encargo, verificación de región, cifrado, retención |
| Google Fonts | IP, UA, referrer | ❌ | Autoalojar fuentes (SEC-25) |
| Unsplash | IP, referrer | ❌ | Autoalojar imagen |
| Google CDN (`lh3`) | IP, referrer | ❌ | Autoalojar imagen |
| Proveedores de viaje | Datos de viajeros | ❌ | Documentar base legal y aviso |
| GitHub | Código (verificar ausencia de datos) | N/A | Revisar historial |

**No se detectaron** integraciones de email, pago, analítica o CRM en el código, lo que simplifica el mapa de transferencias.

---

## 8. Hallazgos de privacidad

> Formato: Descripción · Evidencia · Riesgo · Impacto · Recurso · Recomendación · Alternativas · Complejidad · Dependencias · Criterios de aceptación.

---

### PRIV-01 — No existe aviso de privacidad

| | |
|---|---|
| **Clasificación** | Proceso administrativo + Revisión legal |
| **Severidad** | 🟠 **High** |

**Descripción.** No hay aviso de privacidad en ninguna forma (simplificado, integral, por capas) ni antes ni durante la recopilación.

**Evidencia.** `frontend/src/app/` sin rutas legales; `signup/page.tsx:327,331` y `Footer.tsx:59` con `href="#"`; no hay documento en `.doc/`.

**Riesgo.** Los titulares desconocen el tratamiento; imposibilidad de acreditar información previa; exposición a sanciones y reclamaciones.

**Impacto en usuarios.** Pérdida de control sobre sus datos; desconocimiento de canales de defensa.

**Recurso.** Sitio web, app, formularios de alta de clientes.

**Recomendación.** Redactar y publicar aviso integral + simplificado con los elementos del §3.3, versionados, enlazados desde login, signup, footer y el alta de clientes. Mantener evidencia de la versión vigente por fecha.

**Alternativas.**
- **A. Existente:** páginas estáticas `/privacidad` y `/terminos` con contenido aprobado por legal.
- **B. Herramienta:** gestor de avisos/consentimientos (CMP) con versionado y registro.
- **C. Arquitectura:** portal de confianza con aviso, preferencias y solicitudes ARCO integrado.

**Complejidad.** Baja (técnica) / Media (legal).

**Dependencias.** Definiciones del negocio (§3.3); revisión legal.

**Criterios de aceptación.**
1. Existen `/privacidad` y `/terminos` accesibles sin login.
2. Todos los enlaces legales resuelven a contenido real.
3. El aviso identifica responsable, datos, finalidades, transferencias, ARCO y cambios.
4. Hay versión, fecha y registro de publicación.

---

### PRIV-02 — Consentimiento inerte y enlaces muertos en el registro

| | |
|---|---|
| **Clasificación** | Código + Proceso |
| **Severidad** | 🟠 **High** |

**Descripción.** La casilla "Acepto los Términos y la Política de Privacidad" no se valida, no se envía y no se registra; los enlaces no llevan a ningún documento.

**Evidencia.** `signup/page.tsx:45,55-63,309-335`; `validationSchemas.ts:23-52`; `types/user.ts:48-55`; `SignUpHandler.cs:19-58`.

**Riesgo.** Alta de cuentas sin consentimiento ni aceptación; imposibilidad de probar la aceptación; apariencia engañosa de cumplimiento.

**Impacto en usuarios.** No otorgan un consentimiento informado real.

**Recurso.** `/signup`, `POST /api/Auth/signup`.

**Recomendación.** Integrar la aceptación en el esquema Zod, bloquear el submit, enviar `termsVersion`/`privacyVersion` al backend y persistirlos con timestamp e IP. Separar términos de privacidad y consentimientos opcionales.

**Alternativas.**
- **A. Existente:** campos adicionales en `SignUpRequest` + tabla `user_consents`.
- **B. Herramienta:** CMP con API de registro de consentimiento.
- **C. Arquitectura:** servicio de consentimiento centralizado para todos los canales.

**Complejidad.** Baja/Media.

**Dependencias.** PRIV-01 (texto y versiones).

**Criterios de aceptación.**
1. No se puede registrar un usuario sin marcar la casilla.
2. El backend rechaza el alta sin versiones válidas.
3. Se almacena versión, fecha, IP y texto aceptado.
4. Los enlaces abren el aviso correspondiente.

---

### PRIV-03 — Sin evidencia ni versionado de consentimientos

| | |
|---|---|
| **Clasificación** | Código + Proceso |
| **Severidad** | 🟠 **High** |

**Descripción.** No existe almacenamiento de decisiones del usuario, versiones de aviso ni fecha de aceptación. Tampoco hay historial de cambios del aviso.

**Evidencia.** `User.cs` sin campos de consentimiento; no hay tabla `consents`; `grep consentimiento` sin resultados en backend.

**Riesgo.** Imposibilidad de demostrar consentimiento ante una reclamación o auditoría.

**Impacto en usuarios.** Sus decisiones no son trazables ni revocables.

**Recurso.** Base de datos, autenticación.

**Recomendación.** Crear `consent_records` (usuario/titular, finalidad, versión, timestamp, canal, IP, evidencia) y un registro de versiones del aviso. Incluir revocaciones como eventos inmutables.

**Alternativas.**
- **A. Existente:** tabla append-only + endpoints de consulta/revocación.
- **B. Herramienta:** CMP con registro exportable.
- **C. Arquitectura:** event store de consentimientos.

**Complejidad.** Media.

**Dependencias.** PRIV-01, PRIV-02.

**Criterios de aceptación.**
1. Cada consentimiento/revocación genera un registro inmutable.
2. Se puede reconstruir qué versión aceptó un usuario y cuándo.
3. Existe reporte exportable para auditoría.

---

### PRIV-04 — Finalidad secundaria sin consentimiento y campos libres con riesgo de datos sensibles

| | |
|---|---|
| **Clasificación** | Código + Proceso |
| **Severidad** | 🟡 **Medium** |

**Descripción.** El sistema recopila datos **básicos de contacto**, lo cual es proporcionado para operar el viaje. El problema no es el tipo de dato, sino dos cosas:

1. **`birthDate` tiene una finalidad secundaria** (felicitación de cumpleaños). No es necesaria para prestar el servicio, no está declarada en ningún aviso, no existe mecanismo para consentirla u oponerse y, además, se almacena la fecha completa cuando para felicitar solo se necesitan **día y mes** (el año revela la edad sin necesidad).
2. **`address` se captura sin uso implementado**: podría justificarse para entrega de documentación o facturación, pero hoy no se usa en ningún flujo.

Adicionalmente, `Sale.Description` (1000) y `Payment.Notes` (500) son texto libre sin advertencia ni control, donde el personal puede introducir datos de salud, discapacidad, religión o similares (sensibles).

**Evidencia.** `Client.cs:8,11`; `ClientFormModal.tsx:159-202`; `Sale.cs:13`; `Payment.cs:23`; validadores sin reglas de contenido; inexistencia de aviso y de registro de consentimiento (PRIV-01/02/03).

**Riesgo.** Tratamiento de una finalidad secundaria sin base legal acreditada y recopilación de datos que no se usan; posible captura de categorías especiales sin medidas reforzadas.

**Impacto en usuarios.** El titular no sabe que su fecha de nacimiento se usará para felicitaciones ni puede oponerse; exposición de información íntima si se filtran los campos libres.

**Recurso.** Formularios de cliente, reserva y pago; aviso de privacidad.

**Recomendación.** (a) Declarar la felicitación como finalidad **secundaria** en el aviso y ofrecer consentimiento u oposición explícitos; (b) almacenar solo **día y mes** si no se necesita la edad; (c) documentar la finalidad de `address` o eliminarla; (d) añadir advertencia en campos libres ("no incluya datos de salud") y validación de patrones.

**Alternativas.**
- **A. Existente:** declarar la finalidad en el aviso + casilla de oposición + guardar día/mes.
- **B. Herramienta:** centro de preferencias con finalidades separadas + DLP que detecte patrones sensibles.
- **C. Arquitectura:** separar los datos de contacto comercial (cumpleaños, promociones) del registro operativo del viaje, con acceso y retención distintos.

**Complejidad.** Baja/Media.

**Dependencias.** PRIV-01 (aviso), PRIV-03 (registro de consentimiento), revisión legal sobre finalidades secundarias.

**Criterios de aceptación.**
1. El aviso declara la felicitación como finalidad secundaria y cómo oponerse.
2. Existe un registro de quién aceptó u se opuso a esa finalidad.
3. Se almacena solo **día y mes** (decidido en D11), sin año.
4. Cada campo tiene finalidad documentada o se elimina.
5. Los campos libres muestran advertencia y rechazan patrones prohibidos.
6. Existe inventario actualizado de datos sensibles (si aplica).

---

### PRIV-05 — Retención indefinida y ausencia de purga

| | |
|---|---|
| **Clasificación** | Proceso + Código |
| **Severidad** | 🟠 **High** |

**Descripción.** No hay política de retención ni job de purga. Las bajas son lógicas y los datos permanecen indefinidamente; los pagos pueden borrarse físicamente, lo que impide conservar lo que legalmente debe conservarse.

**Evidencia.** `ClientRepository.cs:76-88`, `SaleRepository.cs:131-144`, `ProviderRepository.cs:75-87`; `PaymentRepository.cs:115-126`; ausencia de `deleted_at`/`HasQueryFilter`.

**Riesgo.** Conservación excesiva (riesgo de fuga) y destrucción indebida (riesgo contable), simultáneamente.

**Impacto en usuarios.** Sus datos persisten sin necesidad o desaparecen cuando debían conservarse.

**Recurso.** Todas las tablas con PII, backups.

**Recomendación.** Aprobar política de retención; implementar anonimización/purga programada; bloquear (no borrar) registros con obligación legal; documentar la ventana de backups.

**Alternativas.**
- **A. Existente:** job programado + `deleted_at` + reglas por tabla.
- **B. Herramienta:** orquestador (Lambda/cron) con reporte de purgas.
- **C. Arquitectura:** tiering/archivado cifrado con destrucción programada.

**Complejidad.** Media.

**Dependencias.** Validación legal/fiscal; PRIV-01.

**Criterios de aceptación.**
1. Existe política aprobada con plazos por categoría.
2. Un job purga/anonimiza al vencer y deja evidencia.
3. Los registros con obligación legal se bloquean, no se borran.
4. La ventana de backups está documentada.

---

### PRIV-06 — Sin mecanismos para derechos ARCO, revocación ni eliminación de cuenta

| | |
|---|---|
| **Clasificación** | Código + Proceso |
| **Severidad** | 🟠 **High** |

**Descripción.** No hay endpoints, formularios ni procedimiento documentado para acceso, rectificación, cancelación, oposición, revocación o eliminación de cuenta. El usuario solo puede ver sus datos; el cliente ni siquiera tiene acceso.

**Evidencia.** `UserRoutes.cs:21` (solo `/me`); `settings/page.tsx:180-268` (solo lectura); no hay `DELETE /User`; `grep ARCO|derechos` sin resultados.

**Riesgo.** Imposibilidad de atender derechos; reclamaciones; pérdida de confianza.

**Impacto en usuarios.** No pueden controlar sus datos.

**Recurso.** API, UI, proceso de atención.

**Recomendación.** Implementar el flujo descrito en `USER_DATA_RIGHTS.md`: canal único, verificación de identidad, registro de solicitudes, plazos, respuestas y evidencia. Para clientes (no usuarios), un procedimiento administrativo con formato y buzón dedicado.

**Alternativas.**
- **A. Existente:** formulario + bandeja + endpoints administrativos.
- **B. Herramienta:** módulo de privacidad/DSAR.
- **C. Arquitectura:** portal de titular con autenticación ligera.

**Complejidad.** Media/Alta.

**Dependencias.** PRIV-01, PRIV-03, SEC-08.

**Criterios de aceptación.**
1. Existe un canal publicado para solicitudes.
2. Toda solicitud se registra con folio, fecha y estado.
3. Se ejecuta y evidencia el acceso/rectificación/cancelación/oposición.
4. Existe un procedimiento para titulares que no son usuarios de la app.

---

### PRIV-07 — Transferencias a terceros no documentadas

| | |
|---|---|
| **Clasificación** | Proceso + Revisión legal |
| **Severidad** | 🟡 **Medium** |

**Descripción.** Se usan AWS, Google Fonts y CDNs de imágenes sin aviso, sin acuerdo de encargo verificable y sin análisis de transferencia internacional.

**Evidencia.** `infra/ec2.yaml`, `infra/rds.yaml`, `layout.tsx:176-191`, `login/page.tsx:289`, `signup/page.tsx:82`.

**Riesgo.** Transferencias sin base legal documentada; desconocimiento de dónde residen los datos.

**Impacto en usuarios.** Sus datos pueden salir del país sin información.

**Recurso.** Infraestructura y frontend.

**Recomendación.** Inventariar encargados, firmar acuerdos, documentar región y retención, y declararlo en el aviso. Autoalojar fuentes/imágenes para eliminar transferencias innecesarias.

**Alternativas.**
- **A. Existente:** autoalojar activos + acuerdos con AWS.
- **B. Herramienta:** proveedor de email/hosting con DPA y región México/EE. UU.
- **C. Arquitectura:** residencia de datos en región específica.

**Complejidad.** Baja/Media.

**Dependencias.** PRIV-01.

**Criterios de aceptación.**
1. Inventario de encargados con contrato y región.
2. El aviso declara transferencias.
3. No hay peticiones a Google/Unsplash desde la app.

---

### PRIV-08 — Sin registro de actividades de tratamiento ni evaluación de impacto

| | |
|---|---|
| **Clasificación** | Proceso administrativo |
| **Severidad** | 🟡 **Medium** |

**Descripción.** No existe un registro de actividades de tratamiento (RAT), ni análisis de riesgo, ni evaluación de impacto para tratamientos de alto riesgo (datos financieros, posibles datos sensibles, menores).

**Evidencia.** Solo existe documentación técnica (`.doc/`); no hay documento de privacidad.

**Riesgo.** Decisiones sin trazabilidad; imposibilidad de demostrar diligencia.

**Impacto en usuarios.** Tratamientos no evaluados pueden vulnerar sus derechos.

**Recurso.** Gobernanza.

**Recomendación.** Crear un RAT vivo a partir de `DATA_INVENTORY.md` y una evaluación de impacto para los flujos de reserva/pago y datos sensibles.

**Alternativas.**
- **A. Existente:** plantilla en Markdown/hoja de cálculo versionada.
- **B. Herramienta:** plataforma de privacidad (OneTrust, etc.).
- **C. Arquitectura:** integrar el RAT al ciclo de desarrollo (privacy by design).

**Complejidad.** Baja/Media.

**Dependencias.** PRIV-01, PRIV-05.

**Criterios de aceptación.**
1. Existe RAT con dueño y fecha de revisión.
2. Los tratamientos de alto riesgo tienen evaluación de impacto.
3. El RAT se actualiza al crear nuevas features.

---

### PRIV-09 — Datos de contacto de proveedores sin base legal documentada

| | |
|---|---|
| **Clasificación** | Revisión legal + Proceso |
| **Severidad** | 🟡 **Medium** |

**Descripción.** Se almacenan nombre, email y teléfono de personas de contacto de proveedores (terceros). **La finalidad de contacto comercial es legítima y proporcionada**; lo que falta es informar al contacto y dejar documentada la base legal (relación comercial).

**Evidencia.** `Provider.cs:8-10`; `ProviderFormModal.tsx:208-233`.

**Riesgo.** Tratamiento de datos de terceros sin información ni base legal documentada.

**Impacto en usuarios.** Contactos comerciales sin control sobre sus datos.

**Recurso.** `providers`.

**Recomendación.** Determinar la base legal (relación comercial), informar al contacto y limitar el uso a la operación. Si se usa para marketing, requerir consentimiento.

**Alternativas.**
- **A. Existente:** cláusula informativa en el contrato con el proveedor.
- **B. Herramienta:** aviso específico para contactos B2B.
- **C. Arquitectura:** minimizar a un buzón genérico del proveedor.

**Complejidad.** Baja.

**Dependencias.** PRIV-01.

**Criterios de aceptación.**
1. Base legal documentada por categoría de contacto.
2. Existe información disponible para el contacto.
3. El uso se limita a la operación.

---

### PRIV-10 — PII visible sin restricción ni enmascaramiento

| | |
|---|---|
| **Clasificación** | Código |
| **Severidad** | 🟠 **High** |

**Descripción.** Cualquier usuario autenticado ve todos los datos de todos los clientes, sin enmascaramiento ni necesidad de saber. El autocompletado de reservas muestra el email del cliente; las tablas muestran teléfono, dirección y fecha de nacimiento.

**Evidencia.** `clientes/page.tsx:182-187`; `reservas/nueva/page.tsx:439`; `DashboardCards.tsx:137`; ausencia de roles (SEC-08).

**Riesgo.** Acceso excesivo e innecesario a PII; facilitado por SEC-01.

**Impacto en usuarios.** Exposición innecesaria de datos de clientes.

**Recurso.** UI y API.

**Recomendación.** Aplicar mínimo privilegio (roles), enmascarar por defecto (email/teléfono parciales) y revelar solo con acción explícita y registrada. Limitar el autocompletado a lo necesario.

**Alternativas.**
- **A. Existente:** roles + componentes de enmascaramiento.
- **B. Herramienta:** field-level security / políticas de datos.
- **C. Arquitectura:** separar vistas operativas de vistas administrativas.

**Complejidad.** Media.

**Dependencias.** SEC-08, SEC-11.

**Criterios de aceptación.**
1. El rol `Consulta` no ve datos completos de contacto.
2. El revelado de PII se registra en auditoría.
3. No hay PII completa en listados por defecto.

---

### PRIV-11 — Sin política de datos en logs

| | |
|---|---|
| **Clasificación** | Proceso + Código |
| **Severidad** | 🟡 **Medium** |

**Descripción.** Al no haber logging activo, hoy no se filtran datos; pero al activarlo (SEC-11) sin reglas se corre el riesgo de registrar cuerpos de request, errores con datos de cliente o tokens.

**Evidencia.** `Logging.cs:9-11`; `ExceptionMiddleware.cs:44,59`; `Program.cs:26`.

**Riesgo.** PII en logs sin control, retención ni acceso restringido.

**Impacto en usuarios.** Exposición secundaria de sus datos en sistemas de logging.

**Recurso.** Pipeline de logs.

**Recomendación.** Redactar PII y secretos; no loggear cuerpos completos ni cabeceras `Authorization`/`Cookie`; definir retención y acceso; usar identificadores internos en lugar de datos personales.

**Alternativas.**
- **A. Existente:** Serilog con enrichers y destructuring policies.
- **B. Herramienta:** DLP en logs.
- **C. Arquitectura:** logging centralizado con acceso por rol y retención automática.

**Complejidad.** Baja.

**Dependencias.** SEC-11.

**Criterios de aceptación.**
1. Los logs no contienen emails, teléfonos, tokens ni contraseñas.
2. Existe prueba automatizada de redacción.
3. La retención y el acceso están definidos.

---

## 9. Legislación aplicable y cuestiones para validación legal

### 9.1 Marco identificado

| Elemento | Determinación |
|---|---|
| País | **México** |
| Tipo de organización | Privada (agencia de viajes) |
| Norma principal | **Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP)** vigente, con la reforma publicada en 2025, y su normativa secundaria |
| Materia | Datos personales en posesión de particulares |
| Autoridad | La competente según la reforma de 2025 (verificar; el INAI fue sustituido en el arreglo institucional) |
| Otras normas potencialmente aplicables | Código Fiscal de la Federación / reglas del SAT (conservación de registros), legislación laboral (datos del personal), Código de Comercio (conservación de correspondencia), normativa de protección al consumidor (relación con viajeros) |
| Normas **no** aplicables automáticamente | GDPR (UE), CCPA/CPRA (California) — solo si se ofrecen bienes/servicios a titulares en esas jurisdicciones o se monitorea su comportamiento |

> ⚠️ **No se afirma incumplimiento legal.** Este documento identifica **ausencias técnicas y de proceso**. La calificación jurídica, los plazos y las sanciones corresponden a un especialista legal.

### 9.2 Principios y obligaciones que el diseño debe soportar

Sin citar numeración específica (que debe verificarse por la reforma), el marco mexicano exige:

1. **Licitud y finalidad:** tratamiento conforme a la ley, con finalidades determinadas y documentadas.
2. **Consentimiento:** informado y, cuando se requiera, expreso (especialmente datos sensibles y finalidades secundarias), con excepciones legales.
3. **Información (aviso de privacidad):** simplificado e integral, previo a la recopilación, con contenido mínimo y mecanismo de cambios.
4. **Calidad y minimización:** datos exactos, pertinentes, correctos y no excesivos.
5. **Conservación limitada:** por el tiempo necesario para la finalidad y los plazos legales.
6. **Seguridad:** medidas administrativas, técnicas y físicas proporcionales al riesgo.
7. **Confidencialidad:** deber de secreto de quienes tratan datos.
8. **Derechos ARCO y revocación:** medios gratuitos, sencillos y accesibles.
9. **Transferencias:** base legal, información al titular y, cuando aplique, consentimiento.
10. **Relación con encargados:** instrucciones documentadas y supervisión.
11. **Notificación de incidentes:** obligaciones ante afectaciones, con plazos y autoridad que deben confirmarse.

### 9.3 Cuestiones que requieren validación por especialista legal

1. ¿La agencia es **responsable** o **encargada** de los datos de los viajeros frente a los proveedores? ¿Cambia según el tipo de servicio?
2. ¿Qué **plazos de conservación** aplican a reservas, pagos y facturación (fiscal/contable) y a datos laborales?
3. ¿Qué **plazo** rige para atender solicitudes ARCO y para notificar incidentes tras la reforma de 2025?
4. ¿Qué **autoridad** es competente y qué **medios** de contacto oficiales deben publicarse?
5. ¿Se requiere consentimiento **expreso** para algún tratamiento actual (datos sensibles en texto libre, menores, marketing)?
6. ¿Cómo se informa a los **viajeros que no son clientes directos** (datos proporcionados por un tercero)?
7. ¿Qué obligaciones aplican al tratamiento de **menores de edad** (viajeros)?
8. ¿Las transferencias a **AWS en EE. UU.** y a **Google** requieren consentimiento o cláusulas específicas?
9. ¿El uso de **cookies** (`av_session`, `refresh_token`) requiere aviso/consentimiento? ¿Aplica la normativa de cookies?
10. ¿Existe obligación de **designar responsable de privacidad** o de registrarse ante la autoridad?
11. ¿Qué **medidas de seguridad** son exigibles y cómo se acreditan?
12. ¿Qué **contenido mínimo** debe tener el aviso conforme a la normativa vigente y su formato (simplificado/integral)?

### 9.4 Separación técnica vs. legal

| Hallazgo | Naturaleza técnica | Posible implicación legal (a validar) |
|---|---|---|
| No existe aviso de privacidad | Falta de contenido/página | Obligación de informar |
| Consentimiento inerte | Bug de implementación | Consentimiento no acreditado |
| Sin registro de consentimiento | Falta de modelo de datos | Imposibilidad de demostrar |
| Sin ARCO | Falta de endpoints/proceso | Vulneración de derechos |
| Retención indefinida | Falta de política/job | Conservación excesiva |
| Borrado físico de pagos | Decisión de diseño | Posible afectación de conservación fiscal |
| PII visible para todos | Falta de roles | Acceso excesivo |

---

## 10. Conclusiones

1. **La privacidad no está diseñada ni por defecto ni desde el diseño**: no hay aviso, consentimiento real, retención, derechos ni gobernanza.
2. El único control visible (casilla de signup) es **cosmético** y puede agravar el riesgo al simular cumplimiento.
3. El **modelo de acceso** (cualquier autenticado ve todo) es el mayor riesgo de privacidad, porque convierte un fallo de autenticación en una fuga masiva de PII.
4. Los datos son básicos, pero `birthDate` responde a una finalidad secundaria sin consentimiento y `address` no tiene uso implementado; además hay **campos libres** que pueden capturar categorías sensibles sin control.
5. La corrección requiere un **plan conjunto** técnico + administrativo + legal, priorizado en `PRIVACY_SECURITY_ROADMAP.md`.

**Siguiente paso:** aprobar el plan y las definiciones del §3.3 antes de implementar cambios.
