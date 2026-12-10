# PRIVACY_SECURITY_ROADMAP.md — Hoja de Ruta de Privacidad y Seguridad

> **Módulo 2 — Privacy, Data Protection & Application Security Audit**
> Documento de **planificación**. **No se implementó ningún cambio** en código, configuración, infraestructura ni base de datos.
> Fecha: 2026-12-03 · Jurisdicción de referencia: **México (LFPDPPP vigente)**
>
> ⚠️ Este roadmap requiere **aprobación expresa** antes de ejecutar cualquier cambio. Los plazos legales y las decisiones de negocio deben validarse con asesoría legal (ver `PRIVACY_AUDIT.md §9.3`).

---

## 1. Resumen

| Dimensión | Estado | Tendencia |
|---|---|---|
| Aviso de privacidad y consentimiento | ❌ Inexistente / inerte | Alto riesgo |
| Control de acceso | ❌ Autenticado = autorizado | Riesgo crítico |
| Protección de datos en tránsito | ❌ HTTP plano en producción | Riesgo crítico |
| Gestión de secretos | ❌ Secretos en repo y `.env` | Riesgo crítico |
| Derechos de los titulares | ❌ Sin mecanismos | Alto riesgo |
| Conservación y eliminación | ❌ Indefinida / borrado físico | Alto riesgo |
| Detección y respuesta | ❌ Sin logs ni plan operativo | Alto riesgo |
| Gobernanza | ❌ Sin roles, RAT ni proceso | Alto riesgo |

**Mensaje central:** el sistema **no debe operar en producción con datos personales reales** hasta completar la **Fase 0 y Fase 1**. El resto puede ejecutarse de forma incremental.

---

## 2. Principios de priorización

1. **Cerrar el acceso no autorizado primero** (registro público + ausencia de roles).
2. **Proteger el tránsito y los secretos** (sin esto, todo lo demás es evitable).
3. **Construir evidencia** (logs y auditoría) antes de prometer cumplimiento.
4. **Cumplir lo informativo** (aviso y consentimiento) en paralelo, porque no depende de infraestructura.
5. **Diseñar los derechos y la retención** con base legal validada.
6. **Automatizar** solo después de estabilizar procesos.

---

## 3. Fases

### Fase 0 — Contención inmediata (0–2 semanas)

**Objetivo:** eliminar las vías de compromiso total.

| # | Acción | Hallazgo | Esfuerzo | Dependencias |
|---|---|---|---|---|
| 0.1 | Cerrar `/api/Auth/signup` público (exigir rol `Admin` o invitación) | SEC-01 | B | — |
| 0.2 | Rotar la clave JWT y la contraseña de BD; asumir compromiso | SEC-03 | B | Ventana de mantenimiento |
| 0.3 | Quitar secretos de `appsettings.json` y `.env` versionados; cargar por entorno | SEC-03, SEC-13 | B | — |
| 0.4 | Añadir validación de arranque que falle con secreto por defecto o < 32 caracteres | SEC-03 | B | 0.3 |
| 0.5 | Deshabilitar Swagger fuera de Development y no publicar 8080 | SEC-10 | B | — |
| 0.6 | Validar `Active` en el login | SEC-09 | B | — |
| 0.7 | Rate limiting básico en `/api/Auth/*` (API + gateway) | SEC-05 | B | — |
| 0.8 | Dejar de devolver `ex.Message` en 500; añadir `correlationId` | SEC-06 | B | — |
| 0.9 | Retirar usuarios/cuentas creadas por el signup público no aprobadas | SEC-01 | B | 0.1 |
| 0.10 | Revisar el historial de Git con `gitleaks`/`trufflehog` y purgar secretos | SEC-03 | M | 0.2 |

**Criterios de salida de Fase 0**
- No hay ruta pública que cree usuarios.
- La clave anterior ya no firma tokens.
- `git grep` no encuentra secretos.
- `/swagger` devuelve 404 en producción.
- Un usuario inactivo no puede iniciar sesión.
- El login está limitado por IP y por usuario.

> **Nota:** rotar el secreto JWT invalida todas las sesiones. Coordinar con el equipo.

---

### Fase 1 — Acceso y transporte (2–6 semanas)

**Objetivo:** que solo las personas correctas accedan, y por un canal cifrado.

| # | Acción | Hallazgo | Esfuerzo | Dependencias |
|---|---|---|---|---|
| 1.1 | Terminar TLS en reverse proxy (Nginx/Caddy o ALB) para frontend y gateway | SEC-02 | M | Dominio/DNS |
| 1.2 | Redirigir 80→443, activar HSTS, `COOKIE_SECURE=true` | SEC-02 | B | 1.1 |
| 1.3 | Actualizar `NEXT_PUBLIC_API_URL`, CORS y redirects a `https://` | SEC-02 | B | 1.1 |
| 1.4 | Modelo de roles (`Admin`, `Operador`, `Consulta`) + claims en JWT | SEC-08 | M | 0.1 |
| 1.5 | Políticas por endpoint; denegar por defecto | SEC-08 | M | 1.4 |
| 1.6 | Endurecer cookie: `__Host-refresh`, `Secure`, `SameSite=Strict`, `Path=/api/Auth` | SEC-15 | M | 1.1 |
| 1.7 | Añadir `jti` + lista de revocación (BD/Redis) y "cerrar todas las sesiones" | SEC-07 | M | 1.4 |
| 1.8 | Mover el access token a memoria/cookie HttpOnly; limpiar `localStorage` | SEC-04 | M | 1.6, 1.7 |
| 1.9 | Cabeceras de seguridad y CSP en frontend y API | SEC-14 | B/M | Autoalojar activos (2.5) |
| 1.10 | Migrar secretos a AWS Secrets Manager/SSM con IAM role | SEC-13 | M | 0.3 |

**Criterios de salida de Fase 1**
- `http://` redirige a `https://`; HSTS presente; cookie `Secure`.
- Matriz rol→endpoint documentada y probada (403 donde corresponde).
- Logout invalida el access token en < 5 s.
- `localStorage` no contiene tokens.
- Cabeceras de seguridad presentes; CSP sin `unsafe-inline` en scripts.
- Secretos fuera del host y de `docker inspect`.

---

### Fase 2 — Privacidad informativa y consentimiento (2–6 semanas, en paralelo)

**Objetivo:** cumplir la obligación de informar y registrar decisiones.

| # | Acción | Hallazgo | Esfuerzo | Dependencias |
|---|---|---|---|---|
| 2.1 | Redactar y publicar aviso de privacidad integral y simplificado, versionados | PRIV-01 | M (legal) | Definiciones de negocio |
| 2.2 | Publicar términos de uso y política de cookies | PRIV-01 | M (legal) | 2.1 |
| 2.3 | Enlazar aviso/términos desde login, signup, footer y alta de clientes | PRIV-01 | B | 2.1 |
| 2.4 | Integrar consentimiento en el esquema Zod, bloquear submit y enviar versiones | PRIV-02 | B | 2.1 |
| 2.5 | Autoalojar Google Fonts y las imágenes de Unsplash/Google CDN | SEC-25, PRIV-07 | B | — |
| 2.6 | Crear `consent_records` (finalidad, versión, timestamp, IP, canal) | PRIV-03 | M | 2.4 |
| 2.7 | Centro de preferencias y mecanismo de revocación; **consentimiento/oposición específico para la felicitación de cumpleaños** | PRIV-03, PRIV-04 | M | 2.6 |
| 2.8 | Redactar y aprobar el RAT a partir de `DATA_INVENTORY.md` | PRIV-08 | B/M | Definiciones |
| 2.9 | Documentar encargados y transferencias (AWS, email futuro) | PRIV-07 | M (legal) | 2.1 |
| 2.10 | Añadir advertencias y validación en campos libres (`description`, `notes`) | PRIV-04 | B | — |

**Criterios de salida de Fase 2**
- `/privacidad`, `/terminos` y `/cookies` publicados y enlazados.
- No se puede registrar sin aceptación; el backend la valida.
- Cada consentimiento/revocación queda registrado de forma inmutable.
- Ninguna página pública llama a dominios de terceros.
- Existe RAT con dueño y fecha de revisión.

---

### Fase 3 — Derechos, retención y datos (6–12 semanas)

**Objetivo:** poder atender derechos y dejar de conservar de más.

| # | Acción | Hallazgo | Esfuerzo | Dependencias |
|---|---|---|---|---|
| 3.1 | Implementar canal de solicitudes (buzón + `/derechos` + sección en la app) | PRIV-06 | M | 2.1 |
| 3.2 | Tabla `data_requests` con folio, estado y evidencia | PRIV-06 | M | 3.1 |
| 3.3 | Exportación de datos del titular (JSON/CSV) | USER_DATA_RIGHTS §4 | M | 1.4 |
| 3.4 | Rectificación autoservicio para personal; flujo asistido para clientes | PRIV-06 | M | 1.4 |
| 3.5 | `deleted_at` + anonimización real (no solo `Active=false`) | PRIV-05 | M | 1.4 |
| 3.6 | Cambiar borrado físico de pagos por baja lógica/bloqueo con motivo | SEC-16, PRIV-05 | M | 3.5 |
| 3.7 | Job de purga/anonimización con evidencia y reporte | PRIV-05 | M | 3.5 |
| 3.8 | Eliminación de cuenta con revocación de sesiones y auditoría | USER_DATA_RIGHTS §5 | M | 1.7, 3.5 |
| 3.9 | Enmascarar PII por defecto y revelar con registro de auditoría | PRIV-10 | M | 1.4 |
| 3.10 | Definir y aprobar la política de retención (validación fiscal/legal) | PRIV-05 | M (legal) | — |

**Criterios de salida de Fase 3**
- Toda solicitud tiene folio, estado y evidencia.
- Se puede exportar la información de un titular.
- La cancelación anonimiza o bloquea con justificación.
- No hay `DELETE` físico sobre `payments`.
- Existe job de purga con reporte.
- La PII se muestra enmascarada por defecto.

---

### Fase 4 — Detección, respuesta y madurez (8–16 semanas)

**Objetivo:** detectar, investigar y responder con evidencia.

| # | Acción | Hallazgo | Esfuerzo | Dependencias |
|---|---|---|---|---|
| 4.1 | Serilog a stdout JSON + CloudWatch Logs con retención y redacción | SEC-11, PRIV-11 | M | — |
| 4.2 | Eventos de autenticación y de acceso a PII | SEC-11 | M | 4.1 |
| 4.3 | Alarmas (fallos de login, 5xx, CPU/memoria, RDS) | SEC-11 | M | 4.1 |
| 4.4 | Auditoría append-only con actor, acción, antes/después | SEC-16 | M | 1.4, 4.1 |
| 4.5 | Designar roles y publicar el plan de incidentes | INCIDENT_RESPONSE_PLAN | B (proceso) | — |
| 4.6 | Runbooks: rotación, revocación, restauración, aislamiento | SEC-07, SEC-12 | M | 4.5 |
| 4.7 | Cifrado RDS (KMS) + `DeletionProtection` + probar restauración | SEC-12 | B/M | — |
| 4.8 | SCA/SBOM y Dependabot en CI; eliminar dependencias muertas | SEC-18 | B | — |
| 4.9 | Hardening de contenedores (`read_only`, `cap_drop`, redes internas) | SEC-19 | B | 1.1 |
| 4.10 | Límites de body/timeout y WAF si aplica | SEC-22 | B/M | 1.1 |
| 4.11 | Simulación de incidente y lecciones aprendidas | — | B | 4.5, 4.6 |

**Criterios de salida de Fase 4**
- Logs centralizados y consultables; sin PII.
- Alarmas probadas y con destinatario.
- Auditoría responde "quién vio/modificó/borró".
- Runbooks probados al menos una vez.
- RDS cifrado y restauración validada.
- CI bloquea vulnerabilidades High/Critical.

---

## 4. Vista consolidada (Gantt lógico)

```
Semana        0   2   4   6   8  10  12  14  16
Fase 0        ████
Fase 1            ████████████
Fase 2            ████████████
Fase 3                        ████████████████
Fase 4                                    ████████████
```

> Las fases 1 y 2 pueden ejecutarse en paralelo (infraestructura vs. contenido legal). La fase 3 depende de roles y aviso. La fase 4 depende de logging y de la designación de responsables.

---

## 5. Matriz de riesgos → controles

| Riesgo | Control que lo reduce | Fase |
|---|---|---|
| Cualquiera crea cuenta y ve todo | Cerrar signup + roles | 0, 1 |
| Robo de credenciales en tránsito | TLS + HSTS + cookie Secure | 1 |
| Forja de tokens | Rotar secreto + gestor de secretos + validación de arranque | 0, 1 |
| Robo de sesión por XSS | Token en memoria/cookie + CSP | 1 |
| Sesión activa tras logout | `jti` + revocación | 1 |
| Fuerza bruta | Rate limiting + bloqueo | 0 |
| Fuga de errores internos | ProblemDetails + correlationId | 0 |
| Sin aviso ni consentimiento | Aviso + `consent_records` | 2 |
| PII en terceros | Autoalojar activos | 2 |
| Imposibilidad de atender derechos | Canal + `data_requests` + exportación | 3 |
| Conservación excesiva | `deleted_at` + purga + retención | 3 |
| Destrucción de evidencia contable | No borrado físico + auditoría | 3 |
| Incidente no detectado | Logs + alarmas + plan | 4 |
| Pérdida de datos | Cifrado + backups + restauración probada | 4 |

---

## 6. Alternativas por bloque

| Bloque | **A. Mecanismos existentes** | **B. Nueva herramienta** | **C. Arquitectura** | Recomendación |
|---|---|---|---|---|
| Acceso | Roles + políticas ASP.NET | Identity/OpenFGA | SSO corporativo | **A** ahora, **C** si crece |
| Transporte | Nginx/Caddy + Certbot | ALB + ACM | CloudFront/ECS | **A** o **B** |
| Secretos | Env vars + validación | Secrets Manager | ECS secrets/Vault | **B** |
| Consentimiento | Tabla + endpoints | CMP | Servicio central | **A** → **B** |
| Derechos | Buzón + proceso | Plataforma DSAR | Portal del titular | **A** → **B** |
| Retención | Job + `deleted_at` | Orquestador + archivado | Tiering cifrado | **A** |
| Detección | Serilog + CloudWatch | OTel + Grafana | SIEM | **A** → **B** |
| Auditoría | `audit_log` | Audit.NET/WORM | Event sourcing | **A** |

**Criterio de decisión:** elegir **A** cuando el control ya existe en la plataforma; **B** cuando A no cubre la obligación con evidencia; **C** solo si el volumen, la regulación o la expansión lo justifican.

---

## 7. Estimación de esfuerzo (relativa)

| Fase | Esfuerzo | Perfil principal | Riesgo si se retrasa |
|---|---|---|---|
| 0 | Bajo | Backend + infra | **Crítico** |
| 1 | Medio | Backend + infra + frontend | **Crítico/Alto** |
| 2 | Medio | Legal + frontend + backend | Alto |
| 3 | Medio-Alto | Backend + frontend + legal | Alto |
| 4 | Medio | Infra + backend | Alto |

> B = bajo (días), M = medio (1–3 semanas), A = alto (> 3 semanas), por bloque.

---

## 8. Decisiones de negocio/legal

Estas decisiones **bloqueaban** partes del roadmap. **Todas fueron respondidas el 2026-12-03** (ver §8.1).

| # | Decisión | Bloquea |
|---|---|---|
| D1 | ¿Quién puede crear usuarios y cómo? | Fase 0.1, 1.4 |
| D2 | ¿Se ofrecerán finalidades secundarias (felicitación de cumpleaños, promociones)? | Fase 2.1, 2.7 |
| D3 | ¿Qué plazos de conservación aplican? | Fase 3.7, 3.10 |
| D4 | ¿Se designa responsable de privacidad? | Fase 4.5 |
| D5 | ¿Qué autoridad y plazos de notificación rigen? | Fase 4.5 |
| D6 | ¿Se atenderán titulares de otras jurisdicciones? | Fase 2.1, 3.1 |
| D7 | ¿Dominio propio y proveedor de TLS? | Fase 1.1 |
| D8 | ¿Se contrata proveedor de email transaccional? | Fase 2.6, 3.1 |
| D9 | ¿Se migra a servicios gestionados (ALB/ECS)? | Fase 1, 4 |
| D10 | ¿Existe póliza de ciberriesgo? | Fase 4.5 |
| D11 | ¿Se usará la fecha de nacimiento para emitir boletos (requisito de aerolínea)? | Fase 2.1, 2.7 |

### 8.1 Decisiones resueltas

| # | Decisión | Respuesta | Fecha | Impacto |
|---|---|---|---|---|
| D1 | ¿Quién puede crear usuarios y cómo? | **Solo un Admin desde la app.** Se elimina el signup público; el Admin crea cuentas y asigna rol. | 2026-12-03 | Cierra SEC-01 en Fase 0.1; habilita el modelo de roles (1.4). Requiere una pantalla interna de gestión de usuarios que **no existe hoy**. |
| D2 | ¿Se ofrecerán finalidades secundarias? | **Solo felicitación de cumpleaños.** Sin promociones ni encuestas. Casilla opcional (opt-in) y revocable. | 2026-12-03 | PRIV-04 queda acotado a una sola finalidad secundaria; simplifica el centro de preferencias (2.7) y el aviso. |
| D3 | ¿Qué plazos de conservación aplican? | **Indefinido por ahora**, hasta que exista política formal validada por fiscal/legal. | 2026-12-03 | **No cierra PRIV-05.** Bloquea 3.7 y 3.10. El aviso no debe prometer plazos. Se mantiene la recomendación de minimizar (día/mes) y de no borrar pagos físicamente. |
| D4 | ¿Se designa responsable de privacidad? | **El dueño o gerente asume** la función, sin designación formal separada. | 2026-12-03 | Desbloquea 4.5 con reservas: conviene un buzón dedicado y un suplente documentado. Concentra responsabilidad en una sola persona. |
| D5 | ¿Qué autoridad y plazos de notificación rigen? | **Se define ahora con una consulta legal** y se deja escrito en el plan de incidentes. | 2026-12-03 | Desbloquea 4.5 una vez completada la consulta. Mientras tanto, el plan opera con el principio de "notificar si hay riesgo". |
| D6 | ¿Se atenderán titulares de otras jurisdicciones? | **Solo México.** No se añaden GDPR ni CCPA. | 2026-12-03 | El aviso y el procedimiento ARCO quedan acotados a LFPDPPP; se simplifica la Fase 2 y 3. |
| D7 | ¿Dominio propio y proveedor de TLS? | **Sin dominio por ahora.** | 2026-12-03 | **Bloquea SEC-02 (1.1–1.3).** Mitigación interina obligatoria: no exponer la app a Internet (red privada o Security Group restringido a la IP de oficina). También condiciona D8 (correo) y las cookies `Secure`. |
| D8 | ¿Se contrata proveedor de email transaccional? | **SMTP de Gmail/Google Workspace** con contraseña de aplicación. | 2026-12-03 | Desbloquea invitaciones (D1), recuperación de contraseña y felicitación. Requiere guardar la contraseña de aplicación en el gestor de secretos y respetar ~500 correos/día. Sin dominio, no hay buena entregabilidad masiva. |
| D9 | ¿Se migra a servicios gestionados (ALB/ECS)? | **No: se mantiene EC2 + Docker Compose**, endurecida. | 2026-12-03 | La Fase 1 y 4 se ejecutan sobre la instancia actual: cerrar puertos, secretos en SSM/Secrets Manager, backups y monitoreo. No hay rediseño de arquitectura. |
| D10 | ¿Existe póliza de ciberriesgo? | **No hay póliza.** | 2026-12-03 | El plan de incidentes no incluye obligaciones con aseguradora; los costos de un incidente los asume la agencia. Se puede reevaluar más adelante. |
| D11 | ¿Se usará la fecha de nacimiento para emitir boletos? | **No: solo felicitación.** Se guarda **día y mes**, sin año. | 2026-12-03 | Cierra la minimización de `birthDate`: el año se elimina. La finalidad secundaria queda única y acotada. Requiere migración de datos y ajuste del formulario. |

> Consecuencia técnica de D1: hay que crear endpoints de administración de usuarios (`GET/POST/PUT /api/User`, asignación de rol) y una pantalla en `/settings` o `/usuarios`. Además, el **primer Admin** debe crearse por un mecanismo controlado (script o seed), no por `/signup`.

---

## 9. Qué NO incluye este roadmap

- No implementa cambios (requiere aprobación).
- No sustituye asesoría legal.
- No fija plazos legales.
- No incluye pruebas de penetración ni análisis dinámico.
- No garantiza cumplimiento por sí solo: el cumplimiento depende de proceso, evidencia y validación legal.

---

## 10. Próximos pasos

Estado al 2026-12-03: **D1–D11 respondidas** (ver §8.1).

1. ~~Revisar los seis documentos y confirmar el alcance.~~ Hecho.
2. ~~Responder las decisiones D1–D10.~~ Hecho (más D11).
3. **Aprobar la Fase 0** y autorizar la rotación de secretos.
4. **Designar** formalmente al responsable de privacidad (D4: dueño/gerente) y habilitar el buzón.
5. **Validar con legal**: plazos ARCO (D3), autoridad y plazos de incidentes (D5).
6. **Comprar dominio** (D7) para desbloquear TLS, o aplicar la mitigación interina de no exponer la app a Internet.
7. **Replanificar** con fechas reales una vez aprobado.

### 10.1 Bloqueos que quedan abiertos

| Bloqueo | Origen | Impacto | Desbloqueo |
|---|---|---|---|
| Sin dominio | D7 | No se puede cerrar TLS ni cookies `Secure` | Comprar dominio (~10–15 USD/año) o mantener la app fuera de Internet |
| Sin plazos de conservación | D3 | PRIV-05 y Fase 3.7/3.10 abiertos | Política aprobada por fiscal/legal |
| Sin autoridad/plazos de incidentes | D5 | Fase 4.5 incompleta | Consulta legal |
| Sin política de retención declarada | D3 | El aviso no puede prometer plazos | Igual que D3 |

> **No se ejecutará ningún cambio hasta recibir aprobación expresa.**
