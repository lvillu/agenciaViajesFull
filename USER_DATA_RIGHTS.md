# USER_DATA_RIGHTS.md — Derechos de los Titulares (ARCO, Revocación y Eliminación de Cuenta)

> **Módulo 2 — Privacy, Data Protection & Application Security Audit**
> Documento de análisis y diseño de proceso. **No se implementó ningún cambio.**
> Fecha: 2026-12-03 · Jurisdicción de referencia: **México (LFPDPPP vigente)**
>
> ⚠️ Este documento describe **cómo debería funcionar** el ejercicio de derechos. **No es asesoría jurídica** y no fija plazos legales: los plazos, formatos y autoridad competente deben validarse con un especialista legal (ver `PRIVACY_AUDIT.md §9.3`).

---

## 1. Situación actual

Hoy **no existe ningún mecanismo** para que un titular ejerza sus derechos.

| Capacidad | Estado | Evidencia |
|---|---|---|
| Consultar mis datos (acceso) | ⚠️ Parcial y solo para usuarios del sistema (`GET /api/User/me`) | `UserRoutes.cs:21` |
| Rectificar mis datos | ❌ No existe (perfil es solo lectura) | `settings/page.tsx:180-268` |
| Cancelar / eliminar mis datos | ❌ No existe | No hay `DELETE /api/User` |
| Oponerme a un tratamiento | ❌ No existe | No hay preferencias |
| Revocar el consentimiento | ❌ No existe | No hay registro de consentimiento |
| Eliminar mi cuenta | ❌ No existe | No hay endpoint ni UI |
| Descargar mis datos (portabilidad) | ❌ No existe (solo un PDF de comprobante de pago) | `PaymentReceiptModal.tsx:91-107` |
| Canal de contacto de privacidad | ❌ No existe | Footer y signup con `href="#"` |
| Registro/trazabilidad de solicitudes | ❌ No existe | Sin tabla ni bandeja |

**Consecuencia práctica:** un **cliente/viajero** (que ni siquiera es usuario de la app) no tiene ninguna vía para saber qué datos tiene la agencia sobre él, corregirlos o pedir su eliminación. Un **empleado** solo puede ver su nombre/email/usuario, y no puede corregirlos ni darse de baja.

> **Distinción clave:** la mayoría de los titulares son **clientes de la agencia**, no usuarios de la aplicación. Por eso el mecanismo **no puede depender de un login**: debe existir un canal administrativo (correo/formatos) operado por personal autorizado, además de las funciones dentro de la app para el personal.

---

## 2. Marco de referencia (a validar legalmente)

| Derecho | Qué significa para este sistema |
|---|---|
| **Acceso** | Entregar al titular la información que la agencia tiene sobre él, finalidades y transferencias. |
| **Rectificación** | Corregir datos inexactos o incompletos (nombre, teléfono, email, dirección, fecha de nacimiento). |
| **Cancelación** | Eliminar o anonimizar los datos cuando ya no sean necesarios, con las excepciones legales aplicables (p. ej., conservación fiscal/contable). |
| **Oposición** | Impedir el uso de los datos para finalidades no esenciales (p. ej., marketing). |
| **Revocación del consentimiento** | Retirar un consentimiento otorgado, sin efecto retroactivo sobre tratamientos ya realizados lícitamente. |
| **Limitación del uso/divulgación** | Restringir la difusión o el uso secundario. |
| **Portabilidad** (si aplica) | Entregar los datos en un formato estructurado y legible. |

> Los plazos de respuesta, el formato de solicitud, los requisitos de verificación de identidad y las excepciones **deben confirmarse con asesoría legal** con base en la LFPDPPP vigente y su normativa.

---

## 3. Diseño propuesto del proceso

### 3.1 Canales de recepción

| Canal | Dirigido a | Implementación |
|---|---|---|
| **Buzón de privacidad** (`privacidad@…`) | Clientes/viajeros y personal | Buzón dedicado, no el correo comercial; respuesta con folio |
| **Formulario web público** (`/derechos`) | Cualquier titular | Formulario sin login + confirmación por correo |
| **Dentro de la app** (autenticado) | Personal | Sección "Mi cuenta y privacidad" en `/settings` |
| **Presencial/telefónico** | Clientes de la agencia | Registro por el personal en la bandeja interna |

### 3.2 Flujo operativo (independiente del canal)

```
1. Recepción          → se registra la solicitud con folio, fecha/hora y canal
2. Verificación       → se valida la identidad del solicitante (documento/propiedad del email)
3. Clasificación      → Acceso | Rectificación | Cancelación | Oposición | Revocación | Portabilidad
4. Localización       → se identifican tablas/registros afectados (ver §4)
5. Ejecución          → se aplica el cambio con aprobación y evidencia
6. Excepciones        → si hay obligación legal de conservar, se informa y se bloquea el uso
7. Respuesta          → se comunica el resultado al titular por el canal acordado
8. Cierre y evidencia → se archiva la solicitud, la decisión y la prueba de ejecución
9. Métricas           → volumen, tiempo de atención, motivos, rechazos
```

### 3.3 Estados de una solicitud

`Recibida → En verificación → En análisis → En ejecución → Respondida → Cerrada` (o `Rechazada` con motivo documentado).

### 3.4 Registro mínimo por solicitud

| Campo | Uso |
|---|---|
| `folio` | Identificador único y comunicable |
| `channel` | Correo, formulario, app, presencial |
| `requester_type` | Usuario del sistema / cliente / contacto de proveedor |
| `right_type` | Acceso, rectificación, cancelación, oposición, revocación, portabilidad |
| `received_at`, `due_at` | Fechas de recepción y compromiso de respuesta |
| `identity_verified_at`, `verification_method` | Evidencia de verificación |
| `status` | Estado actual |
| `resolution`, `resolved_at` | Resultado y fecha |
| `evidence_ref` | Enlace al expediente (correo, captura, export, log) |
| `handled_by` | Responsable interno |

---

## 4. Qué datos abarca cada derecho (mapa técnico)

| Entidad | Acceso | Rectificación | Cancelación | Notas |
|---|---|---|---|---|
| `clients` | `GET /api/Client/{id}` | `PUT /api/Client/{id}` | Baja lógica (`Active=false`) → **falta anonimización** | El titular no tiene login: se atiende por canal administrativo |
| `sales` | `GET /api/Sale/{id}` | `PUT /api/Sale/{id}` | Baja lógica | Conservación contable probable |
| `payments` | `GET /api/Payment/{id}` | `PUT /api/Payment/{id}` | **Borrado físico** → debe cambiar a baja lógica/bloqueo | Conservación fiscal/contable probable |
| `providers` | `GET /api/Provider/{id}` | `PUT /api/Provider/{id}` | Baja lógica | Datos de contacto de terceros |
| `users` | `GET /api/User/me` | `PUT /api/User/me` (no existe) | **No existe** | Falta cambio de contraseña y baja |
| `refresh_tokens` | — | — | Revocación | Debe revocarse al cambiar contraseña o cerrar sesiones |
| `agency_info` | `GET /api/AgencyInfo` | `PUT /api/AgencyInfo` | N/A | Datos de negocio |

**Brechas técnicas que bloquean el ejercicio de derechos:**

1. **No hay endpoint de eliminación de usuario** ni de anonimización.
2. **El borrado de clientes es solo lógico**: no satisface una cancelación real sin un paso de anonimización.
3. **Los pagos se borran físicamente**, lo que puede destruir información que debía conservarse y, a la vez, no deja rastro de la solicitud.
4. **No hay exportación de datos del titular** (solo un PDF de comprobante).
5. **No hay registro de solicitudes** ni de consentimientos, así que no se puede demostrar cumplimiento.
6. **No hay roles**: cualquier usuario autenticado podría atender o alterar solicitudes si se añadiera un módulo sin control.

---

## 5. Eliminación de cuenta (diseño propuesto)

### 5.1 Para personal (usuarios de la app)

```
Solicitud → verificación → aprobación de un administrador
  ├─ Revocar todos los refresh_tokens del usuario
  ├─ Desactivar la cuenta (Active = false) y bloquear el login
  ├─ Anonimizar datos personales no requeridos por ley
  │    (nombre → "Usuario eliminado", email → alias interno, avatar → null)
  ├─ Conservar registros con obligación legal, desvinculados del titular
  └─ Registrar la acción en auditoría
```

**Requisitos técnicos nuevos:** `DELETE /api/User/me` (o `/api/User/{id}` con rol), verificación de contraseña, invalidación de sesiones, `deleted_at`, anonimización transaccional y auditoría.

### 5.2 Para clientes/viajeros

```
Solicitud por canal administrativo → verificación de identidad
  ├─ Localizar cliente y reservas/pagos asociados
  ├─ Determinar si existe obligación de conservación (fiscal/contable)
  │    ├─ Sí → bloquear uso, conservar mínimo, informar al titular
  │    └─ No → anonimizar el registro (no solo Active=false)
  └─ Registrar la solicitud y la acción
```

> ⚠️ **Un `Active = false` no es una cancelación.** Sin anonimización, los datos personales siguen completos y accesibles en la base de datos y en los respaldos.

---

## 6. Matriz de alternativas

| Derecho / capacidad | **A. Mecanismos existentes** | **B. Nueva funcionalidad** | **C. Cambio de arquitectura** |
|---|---|---|---|
| Acceso del personal a sus datos | `GET /api/User/me` + `/settings` (lectura) | Página "Mi cuenta y privacidad" con descarga JSON | Portal de privacidad con autenticación |
| Acceso de clientes | Proceso manual por correo | Formulario `/derechos` + bandeja + exportación | Portal de titular con verificación ligera |
| Rectificación | `PUT` existentes (solo personal autorizado) | Autoservicio para el personal; flujo asistido para clientes | Módulo de calidad de datos con aprobaciones |
| Cancelación | `Active=false` (insuficiente) | Anonimización + `deleted_at` + job de purga | Archivado cifrado con destrucción programada |
| Oposición / revocación | No existe | Centro de preferencias + `consent_records` | Servicio de consentimiento multicanal |
| Eliminación de cuenta | No existe | Endpoint + UI + revocación de sesiones + auditoría | IdP externo con gestión de ciclo de vida |
| Portabilidad | PDF de comprobante | Exportación JSON/CSV por titular | API de datos del titular |
| Registro de solicitudes | No existe | Tabla `data_requests` + panel interno | Plataforma DSAR |

**Comparación**

| Criterio | A | B | C |
|---|---|---|---|
| Costo | Bajo | Medio | Alto |
| Complejidad | Baja | Media | Alta |
| Mantenimiento | Bajo pero manual | Medio | Alto |
| Seguridad | Depende del proceso | Controlada y auditada | Mayor aislamiento |
| Beneficio | Solo cumple lo mínimo | Cubre todos los derechos con evidencia | Escalable a varios canales/países |
| Riesgo de error humano | Alto | Medio | Bajo |

**Recomendación:** **B** para el corto/medio plazo (cubre derechos con trazabilidad), con **A** como puente inmediato (buzón + proceso manual documentado) y **C** solo si la operación crece o se internacionaliza.

---

## 7. Criterios de aceptación del proceso completo

1. Existe un **canal publicado** para solicitudes (correo + formulario + sección en la app) y aparece en el aviso de privacidad y en el footer.
2. Toda solicitud recibe **folio** y se registra con fecha, tipo y estado.
3. Se **verifica la identidad** antes de acceder o modificar datos.
4. Se puede **exportar** la información de un titular en formato legible.
5. La **rectificación** se refleja en la app y queda auditada.
6. La **cancelación** produce anonimización o bloqueo justificado, no solo `Active=false`.
7. La **eliminación de cuenta** revoca sesiones y anonimiza datos no requeridos por ley.
8. La **revocación** del consentimiento se registra y detiene los tratamientos secundarios.
9. Se conserva **evidencia** de cada solicitud y su resolución.
10. Existen **métricas** de volumen y tiempo de atención.
11. Los **plazos** están definidos y validados por legal.

---

## 8. Riesgos de no implementarlo

| Riesgo | Impacto |
|---|---|
| Imposibilidad de atender un derecho | Reclamación y posible sanción |
| Datos inexactos que el titular no puede corregir | Daño operativo y reputacional |
| Datos conservados indefinidamente | Mayor exposición y coste |
| Borrado físico de pagos | Pérdida de evidencia contable |
| Sin evidencia de solicitudes | Imposibilidad de demostrar diligencia |
| Sin control de acceso | Cualquiera puede alterar datos de titulares |

---

## 9. Plan de implementación sugerido

| Fase | Entregable | Dependencias |
|---|---|---|
| 0 | Buzón de privacidad + formato de solicitud + registro manual | Aprobación de negocio |
| 1 | Aviso de privacidad publicado y enlazado | `PRIVACY_AUDIT.md` PRIV-01 |
| 2 | Registro de consentimientos y preferencias | PRIV-02/03 |
| 3 | Exportación de datos del titular | SEC-08 (roles) |
| 4 | Rectificación asistida y autoservicio | Modelo de datos |
| 5 | Anonimización y job de purga | PRIV-05 |
| 6 | Eliminación de cuenta con revocación de sesiones | SEC-07, SEC-09 |
| 7 | Panel de solicitudes y métricas | Auditoría (SEC-16) |

> El detalle de fases, esfuerzo y prioridad está en `PRIVACY_SECURITY_ROADMAP.md`.

---

## 10. Preguntas abiertas para el negocio y legal

1. ¿Quién será el **responsable interno** de atender solicitudes y con qué respaldo?
2. ¿Qué **plazos** se comprometen y cómo se comunican?
3. ¿Qué **documentos** se exigirán para verificar identidad de un cliente que no es usuario?
4. ¿Qué datos deben **conservarse por obligación fiscal/contable** y por cuánto tiempo?
5. ¿Cómo se atienden solicitudes de **menores de edad** o de sus tutores?
6. ¿Se ofrecerán **finalidades secundarias** (marketing)? Si sí, ¿con qué consentimiento?
7. ¿Se requiere **portabilidad** y en qué formato?
8. ¿Qué **autoridad** y **medios** oficiales deben citarse en el aviso?
