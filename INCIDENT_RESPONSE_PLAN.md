# INCIDENT_RESPONSE_PLAN.md — Plan de Respuesta a Incidentes de Seguridad y Privacidad

> **Módulo 2 — Privacy, Data Protection & Application Security Audit**
> Documento de análisis y planificación. **No se modificó código ni infraestructura.**
> Fecha: 2026-12-03 · Jurisdicción de referencia: **México (LFPDPPP vigente)**
>
> ⚠️ Los **plazos de notificación a titulares y autoridad**, los **medios oficiales** y el **contenido mínimo** de la notificación **deben ser confirmados por asesoría legal**. Este plan no los inventa ni los fija.

---

## 1. Situación actual

| Capacidad de respuesta | Estado | Evidencia |
|---|---|---|
| Detección de incidentes | ❌ Sin logging, sin alertas, sin monitoreo | `Program.cs:26`, `Logging.cs:9-11`, `ExceptionMiddleware.cs:44,59` |
| Registro de eventos de seguridad | ❌ No existe | Sin `audit_log`, sin eventos de auth |
| Inventario de datos afectables | ⚠️ Existe ahora (`DATA_INVENTORY.md`), pero no era formal | — |
| Procedimiento documentado | ❌ No existe | — |
| Roles y responsables | ❌ No definidos | Sin rol de seguridad/privacidad |
| Contacto de seguridad | ❌ No publicado | — |
| Capacidad de revocar sesiones | ❌ No (el access token sobrevive al logout) | `LogoutHandler.cs:15-24` |
| Capacidad de rotar secretos | ⚠️ Técnicamente posible, sin procedimiento | `appsettings.json:14` |
| Backups y restauración | ⚠️ Existen backups RDS, sin pruebas documentadas | `infra/rds.yaml:33-38` |
| Comunicación a titulares | ❌ No existe plantilla ni canal | — |

**Conclusión:** hoy la organización **no podría detectar, contener, investigar ni notificar** un incidente con evidencia. El plan siguiente define qué construir y cómo operar.

---

## 2. Definiciones

| Término | Definición operativa |
|---|---|
| **Evento** | Hecho observable en sistemas (login fallido, error 5xx, cambio de configuración). |
| **Incidente** | Evento que compromete o amenaza la confidencialidad, integridad o disponibilidad de datos personales o del servicio. |
| **Brecha de datos personales** | Incidente que afecta datos personales (acceso, alteración, pérdida o destrucción no autorizada). |
| **Severidad** | Clasificación del impacto potencial (ver §4). |
| **Titular** | Persona física cuyos datos se tratan (clientes, personal, contactos). |

---

## 3. Roles y responsabilidades

| Rol | Responsabilidad | Designación |
|---|---|---|
| **Coordinador de incidentes** | Dirige la respuesta, decide escalamiento y comunicación | A designar por dirección |
| **Responsable de privacidad** | Evalúa impacto en datos personales y coordina notificaciones | A designar |
| **Responsable técnico** | Contención, erradicación y recuperación | Equipo de desarrollo/infra |
| **Responsable de comunicación** | Mensajes a titulares, clientes y prensa | A designar |
| **Responsable legal** | Evalúa obligaciones regulatorias y contractuales | Asesoría externa |
| **Soporte / atención** | Recibe reportes y da primera respuesta | Equipo de atención |

> Mientras no existan designaciones formales, **el plan no es operable**. La designación es el primer paso.

---

## 4. Clasificación de severidad

| Severidad | Criterio | Ejemplos en este sistema |
|---|---|---|
| **S1 — Crítico** | Compromiso confirmado de credenciales o datos masivos; servicio caído | Fuga de la BD, robo de la clave JWT, acceso no autorizado por `/signup` |
| **S2 — Alto** | Acceso no autorizado limitado o riesgo inminente | Cuenta comprometida, exposición de secretos en repo público |
| **S3 — Medio** | Incidente contenido sin evidencia de exfiltración | Error que revela rutas internas, malware bloqueado |
| **S4 — Bajo** | Evento sin impacto en datos | Intento de escaneo, fallo de servicio sin datos |

**Factores de ajuste:** volumen de titulares afectados, categoría de datos, posibilidad de identificación, duración de la exposición, obligaciones contractuales.

---

## 5. Ciclo de respuesta

```
Preparación → Detección → Análisis → Contención → Erradicación → Recuperación → Notificación → Lecciones aprendidas
```

### 5.1 Preparación

- Designar roles y suplentes.
- Mantener el inventario de datos (`DATA_INVENTORY.md`) y el mapa de sistemas.
- Publicar un canal de reporte (`seguridad@…`) y un procedimiento interno.
- Tener runbooks: rotación de secretos, revocación de sesiones, restauración de BD, despliegue de emergencia.
- Probar el plan al menos una vez al año (simulación de mesa).

### 5.2 Detección

**Fuentes necesarias (hoy inexistentes):**
- Logs de autenticación (éxito/fallo, IP, user-agent).
- Alertas de picos de 401/403/5xx y de intentos de login.
- Alertas de infraestructura (CPU, disco, conexiones, errores RDS).
- Alertas de AWS (GuardDuty, CloudTrail, Security Hub).
- Reportes de usuarios, clientes o proveedores.
- Revisión de dependencias y avisos de CVE.

**Umbrales de ejemplo a calibrar:** > 20 fallos de login/minuto por IP; > 5 fallos por usuario en 10 min; aumento súbito de 5xx; acceso desde país inesperado; uso de un token revocado.

### 5.3 Análisis

Preguntas mínimas:
1. ¿Qué sistemas y datos están afectados?
2. ¿Cuántos titulares y de qué categoría?
3. ¿Hay exfiltración confirmada o solo exposición?
4. ¿Sigue activo el acceso del atacante?
5. ¿Qué evidencia se conserva (logs, imágenes, memoria)?
6. ¿Qué obligaciones contractuales o legales se activan?

**Regla de evidencia:** preservar antes de remediar (copiar logs/snapshots) y documentar cada acción con hora y responsable.

### 5.4 Contención

| Escenario | Acción inmediata |
|---|---|
| Credenciales comprometidas | Forzar cambio de contraseña, revocar refresh tokens, invalidar sesiones |
| Clave JWT comprometida | Rotar `SecretKey`, invalidar todos los tokens, redesplegar |
| BD comprometida | Aislar la instancia (Security Group), rotar credenciales, snapshot forense |
| Cuenta de usuario maliciosa | Desactivar (`Active=false`) **y** bloquear login (hoy no se valida `Active`, SEC-09) |
| Servicio comprometido | Retirar de rotación, reconstruir desde imagen limpia |
| Fuga por `/signup` | Cerrar el registro público, revisar usuarios creados, revocar cuentas no aprobadas |

⚠️ **Limitación actual:** el access token **no se puede revocar** (SEC-07) y el login **no bloquea cuentas inactivas** (SEC-09). Sin corregir esto, la contención es parcial.

### 5.5 Erradicación y recuperación

- Corregir la causa raíz (parche, configuración, permisos).
- Verificar que no queden accesos persistentes (usuarios, claves, tokens, tareas).
- Restaurar desde backup verificado si hubo destrucción.
- Validar integridad de los datos restaurados.
- Monitorear de cerca durante un periodo definido.

### 5.6 Notificación

| Destinatario | Cuándo | Contenido |
|---|---|---|
| Dirección / legal | Inmediato en S1/S2 | Naturaleza, alcance, acciones, riesgos |
| Titulares afectados | Según evaluación legal | Qué ocurrió, qué datos, qué hacer, contacto |
| Autoridad competente | Según obligación legal (validar) | Informe con hechos, medidas y afectados |
| Clientes/proveedores | Según contrato | Impacto y acciones |
| Aseguradora (cyber) | Según póliza | Notificación formal |

**Regla:** la decisión de notificar y los plazos los determina **legal**, con base en la evaluación de riesgo. Este documento **no fija plazos**.

**Plantilla mínima de comunicación al titular:**
1. Fecha y descripción del incidente en lenguaje claro.
2. Categorías de datos afectados.
3. Posibles consecuencias.
4. Medidas adoptadas por la organización.
5. Recomendaciones para el titular (cambiar contraseña, vigilar cargos, etc.).
6. Canal de contacto y folio.
7. Sin tecnicismos innecesarios; sin ocultar información.

### 5.7 Lecciones aprendidas

- Reunión posterior con acta: causa raíz, eficacia de la respuesta, tiempos.
- Acciones correctivas con responsable y fecha.
- Actualización de controles, alertas y del propio plan.
- Registro del incidente en el historial (sin PII innecesaria).

---

## 6. Runbooks mínimos requeridos

| Runbook | Contenido | Estado |
|---|---|---|
| Rotación de la clave JWT | Generar nueva, desplegar, invalidar sesiones, verificar | ❌ No existe |
| Rotación de credenciales de BD | Crear usuario, actualizar secreto, probar, retirar el anterior | ❌ No existe |
| Revocación masiva de sesiones | Invalidar refresh tokens + access tokens | ⚠️ Parcial (solo refresh) |
| Restauración de BD | Snapshot, restauración, validación, conmutación | ❌ No probado |
| Despliegue de emergencia | Build, prueba, despliegue, rollback | ⚠️ Existe despliegue, sin rollback documentado |
| Aislamiento de red | Modificar Security Groups, verificar conectividad | ❌ No documentado |
| Preservación forense | Snapshot, copia de logs, cadena de custodia | ❌ No existe |

---

## 7. Detección: qué implementar primero

| Prioridad | Control | Motivo |
|---|---|---|
| 1 | Logging estructurado a stdout + CloudWatch | Sin logs no hay detección ni investigación |
| 2 | Eventos de autenticación (éxito/fallo/IP/UA) | Detecta fuerza bruta y accesos anómalos |
| 3 | Alertas de 5xx y de picos de 401/403 | Detecta ataques y fallos |
| 4 | Auditoría de cambios en PII y pagos | Detecta alteración interna |
| 5 | Alertas de infraestructura (CPU, disco, RDS) | Detecta DoS y agotamiento |
| 6 | GuardDuty/CloudTrail/Security Hub | Detecta compromiso de cuenta AWS |
| 7 | Canal de reporte externo | Detecta lo que los controles no ven |

> Corresponde a **SEC-11** y **SEC-16** del `SECURITY_AUDIT.md`.

---

## 8. Alternativas de implementación

| Capacidad | **A. Mecanismos existentes** | **B. Herramienta dedicada** | **C. Arquitectura** |
|---|---|---|---|
| Logs | Serilog → stdout → CloudWatch Logs | OpenTelemetry + Loki/Grafana | SIEM gestionado |
| Alertas | Métricas de filtro + SNS | PagerDuty/Opsgenie | SOC 24/7 |
| Auditoría | Tabla `audit_log` + EF interceptor | Audit.NET + almacenamiento WORM | Event sourcing |
| Revocación de sesiones | `jti` denylist en BD/Redis | IdP con revocación nativa | Sesiones opacas de servidor |
| Preservación forense | Snapshots EBS/RDS + copia de logs | Herramienta forense cloud | Retención inmutable |
| Notificación | Correo manual con plantilla | Plataforma de notificación masiva | Portal de transparencia |

**Comparación**

| Criterio | A | B | C |
|---|---|---|---|
| Costo | Bajo | Medio | Alto |
| Complejidad | Baja/Media | Media | Alta |
| Mantenimiento | Medio | Medio | Alto |
| Seguridad | Aceptable | Alta | Muy alta |
| Beneficio | Cubre lo esencial | Detección proactiva | Respuesta profesional |

**Recomendación:** **A** para arrancar (bajo costo, alto impacto), **B** al estabilizar, **C** solo si el volumen o las obligaciones lo exigen.

---

## 9. Criterios de aceptación del plan

1. Roles designados y documentados, con suplentes.
2. Canal de reporte publicado y probado.
3. Logs centralizados con retención definida y sin PII.
4. Alertas activas para autenticación, 5xx y infraestructura.
5. Runbooks de rotación, revocación y restauración escritos y probados.
6. Capacidad de **revocar todas las sesiones** de un usuario.
7. Capacidad de **bloquear el login** de cuentas inactivas.
8. Plantillas de comunicación aprobadas por legal.
9. Simulación anual realizada con acta.
10. Registro histórico de incidentes.

---

## 10. Riesgos de no implementar el plan

| Riesgo | Impacto |
|---|---|
| Incidente no detectado durante semanas | Mayor volumen de datos y titulares afectados |
| Imposibilidad de contener (no se revocan sesiones) | El atacante mantiene acceso |
| Sin evidencia | No se puede investigar ni demostrar diligencia |
| Notificación tardía o inexistente | Exposición legal y reputacional |
| Sin runbooks | Respuesta improvisada y errores |
| Sin roles | Nadie asume la coordinación |

---

## 11. Preguntas abiertas para legal y dirección

1. ¿Qué **plazos** de notificación aplican a titulares y autoridad tras la reforma de 2025?
2. ¿Qué **autoridad** es competente y por qué medio se notifica?
3. ¿Existe **póliza de ciberriesgo** y qué obligaciones impone?
4. ¿Qué **contratos** con clientes/proveedores exigen notificación y en qué plazo?
5. ¿Quién es el **coordinador** y el **responsable de privacidad**?
6. ¿Qué **nivel de servicio** se compromete en la respuesta?
7. ¿Se contratará **monitoreo** externo o SOC?
