# Auditoría inicial de calidad frontend

Fecha: 2026-12-09

## 1. Resumen ejecutivo

El frontend real es una aplicación Next.js 16 con App Router, React 19 y TypeScript 6. Usa MUI 9, PrimeReact en modo sin estilos, Zustand 5, Axios, React Hook Form, Zod 4, Vitest y React Testing Library. La configuración principal está en `frontend/`; el `frontend/frontend/package.json` anidado solo contiene dependencias y no define otra aplicación.

La estructura tiene rutas en `frontend/src/app/`, componentes reutilizables en `frontend/src/components/`, hooks, servicios, tipos y utilidades. El estado funcional revisado es razonable: los cuatro datos independientes del dashboard se solicitan con `Promise.all`, las tablas usan paginación y existen estados de carga, error y vacío. No encontré un motivo para migrar librerías ni introducir una capa adicional.

Hay problemas concretos que conviene priorizar: la fecha inicial de un pago puede usar el día UTC en vez del día local; las etiquetas del componente compartido de campos no se asocian a sus controles; varios controles interactivos no son accesibles por teclado; y los colores de texto de marca no alcanzan contraste WCAG AA sobre blanco. También hay discrepancias en las instrucciones de agentes existentes y oportunidades menores de rendimiento y UX.

No se encontraron hallazgos CRITICAL en esta auditoría estática.

## 2. Herramientas instaladas

| Herramienta | Versión o referencia | Ubicación | Integración y compatibilidad |
|---|---|---|---|
| Ponytail | Repositorio oficial `DietrichGebert/ponytail`; el skill no declara versión. Archivo oficial descargado desde `main` (SHA-256 del archivo ZIP: `DF6B2876D7ED55B618C0B1E1924B888BE88C8555C028DA0D73770F307CF48A50`). | `.github/copilot-instructions.md` y seis skills en `.agents/skills/{ponytail,ponytail-audit,ponytail-debt,ponytail-gain,ponytail-help,ponytail-review}/SKILL.md` | Las reglas de Copilot se integraron desde el archivo oficial `.github/copilot-instructions.md` de Ponytail. Las skills siguen el formato Agent Skills y Copilot las detecta. Es integración basada en instrucciones y skills, no un plugin, hook ni conjunto de comandos para Copilot Chat. |
| Web Design Guidelines | `web-design-guidelines` v1.1.0; CLI source commit `5a37a6329fbad3666c3207392a6a7c0110e92efb`. Snapshot de reglas fijado a `vercel-labs/web-interface-guidelines` commit `434b7f91364665f2f733b310ec54809bf8f37937`. | `.agents/skills/web-design-guidelines/` | Instalado por `npx skills add`; `SKILL.md` incluye la descripción y referencia a `references/command.md`. La skill no declara `compatibility`, campo opcional del formato. |
| React Best Practices | Skill `vercel-react-best-practices` v1.0.0, de `vercel-labs/agent-skills` (SHA-256 del archivo ZIP oficial: `DB815F3581ACD0DE0915AAA85A02FCC1E9E3758CCF14B40A09F2A52E3F05CD00`). | `.agents/skills/vercel-react-best-practices/` | Copiado desde el repositorio oficial después del bloqueo del CLI. El nombre del directorio se alineó con `name` del `SKILL.md`; contiene las reglas incluidas por Vercel. No declara `compatibility`, campo opcional. |

El CLI oficial se ejecutó para Web Design Guidelines y la instaló correctamente. El intento posterior de instalar React Best Practices se detuvo con `SKILLS_GIT_CLONE_FAILED` porque el entorno no permite configurar `core.fsmonitor` sin habilitar `allowUnsafeFsMonitor`; el comando de Ponytail no llegó a ejecutarse. No se retiró esa protección: React Best Practices y Ponytail se obtuvieron de los ZIP oficiales de GitHub, se verificó su procedencia y se copiaron únicamente las carpetas de skills y el archivo de instrucciones compatible. No se ejecutó código de los archivos descargados.

`npx skills list --agent github-copilot` detecta las ocho skills desde `.agents/skills/`. El CLI marca como `untracked` las siete copiadas desde los ZIP; `skills-lock.json` registra la skill que instaló directamente. Esta diferencia de gestión queda documentada para que no se confunda detección con seguimiento por el lockfile.

### Instrucciones y agentes

- Se creó `.github/copilot-instructions.md` porque no existía. Conserva las reglas oficiales de Ponytail y añade convenciones verificadas del proyecto; no copia las skills completas.
- Se añadieron `frontend-reviewer.agent.md`, `ui-ux-reviewer.agent.md` y `react-performance-reviewer.agent.md` en `.github/agents/`. Los tres tienen solo herramientas `read` y `search`, y prohíben explícitamente editar código o ejecutar comandos.
- Se conservaron los agentes existentes. No se encontró `AGENTS.md`, `.github/instructions/` ni una instalación previa bajo `.agents/skills/`.
- No se modificaron `frontend/package.json`, los lockfiles de npm ni las dependencias de la aplicación.
- No se encontró configuración de Prettier; ESLint usa configuración flat y Vitest está configurado con Testing Library y jsdom.

## 3. Hallazgos por severidad

### CRITICAL

Ninguno.

### HIGH

#### AUD-01 — La fecha predeterminada de pago puede ser un día posterior

- **Categoría:** Formularios / fechas y registros financieros
- **Archivo:** [`AddPaymentModal.tsx:65`](../frontend/src/components/shared/AddPaymentModal.tsx#L65)
- **Descripción:** El formulario inicializa `paymentDate` con `new Date().toISOString().split('T')[0]`. `toISOString()` convierte primero a UTC. En una zona horaria detrás de UTC, durante la tarde o noche local el valor resultante ya puede corresponder al día siguiente.
- **Impacto:** Si el usuario confirma el pago sin corregir la fecha, el registro financiero puede quedar fechado en un día distinto al local.
- **Solución recomendada:** Inicializar el campo con una fecha calendario local `YYYY-MM-DD` y añadir una prueba con una zona/hora donde el día local difiera del día UTC.
- **Herramienta:** Ponytail audit y Web Design Guidelines.

#### AUD-02 — Las etiquetas de los campos no identifican sus controles

- **Categoría:** Accesibilidad / formularios
- **Archivo:** [`Input.tsx:105`](../frontend/src/components/ui/Input.tsx#L105), [`Input.tsx:140`](../frontend/src/components/ui/Input.tsx#L140), [`Input.tsx:176`](../frontend/src/components/ui/Input.tsx#L176), [`DateInput.tsx:138`](../frontend/src/components/ui/DateInput.tsx#L138)
- **Descripción:** Los labels se renderizan como elementos `<label>` hermanos del control, pero no tienen `htmlFor` y los controles no reciben un `id` relacionado. Esto afecta los modos texto, textarea y select del componente `Input`, además de `DateInput`.
- **Impacto:** Tecnologías de asistencia no pueden asociar de forma fiable el nombre visible con el campo; hacer clic en el texto tampoco enfoca necesariamente el control.
- **Solución recomendada:** Propagar un `id` estable al control y asociar el label con `htmlFor`; para cada librería, verificar además cómo exponer el nombre accesible y relacionar los mensajes de error.
- **Herramienta:** Web Design Guidelines.

#### AUD-03 — El texto de marca no cumple el contraste WCAG AA en fondos blancos

- **Categoría:** Accesibilidad / contraste
- **Archivos:** [`layout.tsx:16`](../frontend/src/app/layout.tsx#L16), [`layout.tsx:29`](../frontend/src/app/layout.tsx#L29), [`Button.tsx:27`](../frontend/src/components/ui/Button.tsx#L27), [`login/page.tsx:174`](../frontend/src/app/login/page.tsx#L174)
- **Descripción:** Con luminancia relativa WCAG, `#5BA9B3` sobre blanco y blanco sobre `#5BA9B3` dan aproximadamente **2.70:1**; `#8B8DA8` sobre blanco da **3.24:1**. Los dos primeros no alcanzan 4.5:1 para texto normal; el texto secundario tampoco.
- **Impacto:** Enlaces, textos secundarios y botones primarios pueden ser difíciles de leer y no cumplen el contraste AA de texto normal.
- **Solución recomendada:** Mantener la paleta de marca para superficies y decoración, pero definir combinaciones de primer plano/fondo que alcancen el contraste requerido y verificarlas en estados hover, focus y disabled.
- **Herramienta:** Web Design Guidelines; contraste comprobado con la fórmula de luminancia WCAG.

#### AUD-04 — Acciones de navegación y visibilidad de contraseña no son operables por teclado

- **Categoría:** Accesibilidad / navegación
- **Archivos:** [`Header.tsx:84`](../frontend/src/components/shared/Header.tsx#L84), [`Header.tsx:135`](../frontend/src/components/shared/Header.tsx#L135), [`login/page.tsx:192`](../frontend/src/app/login/page.tsx#L192)
- **Descripción:** La navegación del logo y el disparador del menú de perfil usan `Box` con `onClick`; el control de mostrar contraseña usa un `span` con `onClick`. Ninguno se presenta como botón/enlace nativo ni declara soporte de teclado.
- **Impacto:** Personas que navegan con Tab/Enter/Espacio no pueden activar de forma fiable estas acciones, incluyendo abrir el menú principal de usuario.
- **Solución recomendada:** Usar `Link` para navegación, un botón nativo para abrir el menú y un botón con nombre accesible para alternar la contraseña.
- **Herramienta:** Web Design Guidelines.

### MEDIUM

#### AUD-05 — El consentimiento de términos no interviene en el registro

- **Categoría:** Formularios / UX
- **Archivo:** [`signup/page.tsx:45`](../frontend/src/app/signup/page.tsx#L45), [`signup/page.tsx:312`](../frontend/src/app/signup/page.tsx#L312), [`signup/page.tsx:338`](../frontend/src/app/signup/page.tsx#L338)
- **Descripción:** `termsAccepted` solo se usa como estado del checkbox; no forma parte del esquema, no bloquea el submit y no se envía al registro.
- **Impacto:** La interfaz aparenta pedir aceptación, pero el usuario puede crear la cuenta con el checkbox desmarcado. Si la aceptación debe ser registrada, la operación no conserva esa decisión.
- **Solución recomendada:** Confirmar primero el requisito de producto. Si la aceptación es obligatoria, validarla en el formulario y enviar la evidencia que el backend requiera; si no lo es, retirar el control engañoso. No hay prueba de página para el flujo de signup.
- **Herramienta:** Web Design Guidelines y Ponytail audit.

#### AUD-06 — Los botones de acción en tablas carecen de `aria-label`

- **Categoría:** Accesibilidad
- **Archivos:** [`clientes/page.tsx:218`](../frontend/src/app/clientes/page.tsx#L218), [`proveedores/page.tsx:253`](../frontend/src/app/proveedores/page.tsx#L253), [`reservas/page.tsx:399`](../frontend/src/app/reservas/page.tsx#L399)
- **Descripción:** Los botones de icono tienen `title`, pero no un `aria-label` explícito con la acción y el registro correspondiente.
- **Impacto:** El nombre accesible puede ser ambiguo o depender del comportamiento del tooltip en lector de pantalla, especialmente en tablas con múltiples botones iguales.
- **Solución recomendada:** Añadir nombres accesibles explícitos, por ejemplo “Editar cliente …” o “Agregar pago a reserva …”, y verificar con un lector de pantalla.
- **Herramienta:** Web Design Guidelines.

#### AUD-07 — El formulario de proveedor mantiene tres columnas en pantallas estrechas

- **Categoría:** Responsive design / formularios
- **Archivo:** [`ProviderFormModal.tsx:180`](../frontend/src/components/shared/ProviderFormModal.tsx#L180), [`ProviderFormModal.tsx:207`](../frontend/src/components/shared/ProviderFormModal.tsx#L207), [`ProviderFormModal.tsx:243`](../frontend/src/components/shared/ProviderFormModal.tsx#L243)
- **Descripción:** Los grids usan columnas fijas de dos y tres campos sin breakpoint, aunque el diálogo ocupa el ancho disponible en móvil.
- **Impacto:** En viewport estrecho, campos como porcentaje, días y nombre de proveedor quedan comprimidos, empeorando lectura y entrada de datos.
- **Solución recomendada:** Cambiar a una columna en breakpoint móvil y aumentar el número de columnas progresivamente en tablet/desktop; verificar el diálogo con viewport pequeño y teclado virtual.
- **Herramienta:** Web Design Guidelines.

#### AUD-08 — La abstracción `Input` descarta atributos nativos como `autoComplete`

- **Categoría:** Formularios / mantenibilidad
- **Archivos:** [`Input.tsx:14`](../frontend/src/components/ui/Input.tsx#L14), [`Input.tsx:44`](../frontend/src/components/ui/Input.tsx#L44), [`Input.tsx:176`](../frontend/src/components/ui/Input.tsx#L176), [`login/page.tsx:153`](../frontend/src/app/login/page.tsx#L153)
- **Descripción:** `InputProps` acepta propiedades arbitrarias con `[key: string]: any`, pero `Input` no captura ni propaga el resto de propiedades al `InputText`. Por ello, propiedades top-level como `autoComplete` que login y signup pasan al componente se descartan.
- **Impacto:** El navegador y los gestores de contraseñas no reciben instrucciones `autocomplete` esperadas; la firma permisiva también oculta este tipo de error.
- **Solución recomendada:** Tipar las propiedades nativas admitidas y propagar explícitamente las necesarias al control, evitando una firma abierta `any`.
- **Herramienta:** Web Design Guidelines y Ponytail audit.

#### AUD-09 — Las instrucciones de agentes existentes describen versiones y paleta obsoletas

- **Categoría:** Arquitectura / tooling / consistencia visual
- **Archivos:** [`frontend-agent.agent.md:6`](../.github/agents/frontend-agent.agent.md#L6), [`frontend-agent.agent.md:24`](../.github/agents/frontend-agent.agent.md#L24), [`travel-frontend-agent.agent.md:23`](../.github/agents/travel-frontend-agent.agent.md#L23), [`frontend-styles-agent.agent.md:29`](../.github/agents/frontend-styles-agent.agent.md#L29), [`travel_agency_styles.md:3`](../.doc/travel_agency_styles.md#L3)
- **Descripción:** Agentes existentes indican Next.js 15/MUI 6 y recomiendan `#ec5b13`; el paquete usa Next.js 16/MUI 9 y el documento de estilos declara explícitamente obsoleta esa paleta en favor de `#5BA9B3`.
- **Impacto:** Los agentes pueden proponer APIs incorrectas o cambios que contradicen el tema actual. Las nuevas instrucciones globales ya advierten cuál es la fuente de verdad, pero los agentes previos no se modificaron.
- **Solución recomendada:** Después de autorización, actualizar las referencias de esos agentes y la documentación obsoleta para que apunten al manifest, al tema actual y a `.doc/ola-marina-plan.md`.
- **Herramienta:** Ponytail audit.

#### AUD-10 — Toda la aplicación está implementada como Client Components

- **Categoría:** Rendimiento / arquitectura Next.js
- **Archivos:** [`layout.tsx:6`](../frontend/src/app/layout.tsx#L6), [`page.tsx`](../frontend/src/app/page.tsx#L1), y las demás páginas bajo `frontend/src/app/`
- **Descripción:** El layout raíz tiene `'use client'` para alojar el tema y los providers, y las nueve páginas de ruta también declaran `'use client'`. No se encontraron páginas Server Component en el App Router.
- **Impacto:** Se limita el uso de renderizado y obtención de datos en servidor, y se amplía la superficie de código que necesita hidratación. No se midió el tamaño del bundle ni el impacto real en producción.
- **Solución recomendada:** Evaluar separar los providers de MUI/PrimeReact en un componente cliente y mantener el layout como Server Component. Convertir rutas solo cuando el flujo y la autenticación lo permitan; no migrar por regla automática.
- **Herramienta:** React Best Practices.

#### AUD-11 — El saldo posterior al pago se guarda como estado derivado

- **Categoría:** Rendimiento / estado React
- **Archivo:** [`AddPaymentModal.tsx:52`](../frontend/src/components/shared/AddPaymentModal.tsx#L52), [`AddPaymentModal.tsx:78`](../frontend/src/components/shared/AddPaymentModal.tsx#L78)
- **Descripción:** `remainingBalance` se calcula exclusivamente desde `totalAmount`, `totalPaid` y `amount`, pero se guarda en estado y se actualiza con un efecto.
- **Impacto:** Cada cambio del monto provoca un render adicional y puede mostrar el saldo anterior hasta que se ejecute el efecto.
- **Solución recomendada:** Derivar el saldo durante el render a partir de esos valores. La prueba existente cubre el cálculo funcional, pero no la actualización sin estado duplicado.
- **Herramienta:** React Best Practices (`rerender-derived-state-no-effect`) y Ponytail audit.

### LOW

#### AUD-12 — Enlaces y botones aparentes no tienen destino o acción

- **Categoría:** UX / navegación
- **Archivos:** [`login/page.tsx:172`](../frontend/src/app/login/page.tsx#L172), [`signup/page.tsx:327`](../frontend/src/app/signup/page.tsx#L327), [`Footer.tsx:59`](../frontend/src/components/shared/Footer.tsx#L59), [`signup/page.tsx:375`](../frontend/src/app/signup/page.tsx#L375)
- **Descripción:** “¿Olvidaste tu contraseña?”, términos, privacidad y enlaces del footer usan `href="#"`; los botones visuales de acceso social no tienen manejadores.
- **Impacto:** Activarlos no completa la acción anunciada y puede mover el foco o la página al inicio.
- **Solución recomendada:** Conectar destinos/acciones reales o presentar temporalmente el contenido como texto no interactivo.
- **Herramienta:** Web Design Guidelines.

#### AUD-13 — La imagen principal de login evita la optimización de Next.js

- **Categoría:** Rendimiento / imágenes
- **Archivo:** [`login/page.tsx:288`](../frontend/src/app/login/page.tsx#L288)
- **Descripción:** La imagen remota de 1920 px se renderiza con `component="img"` y se descarga directamente desde Unsplash; no usa `next/image`. El CSS define el tamaño visual, pero no existe optimización de formato/tamaño por viewport.
- **Impacto:** En desktop puede aumentar bytes y tiempo de carga de la imagen principal. No se midió LCP ni el tamaño de respuesta.
- **Solución recomendada:** Medir primero en red lenta y, si el costo es relevante, usar la optimización de imágenes de Next.js con dominio permitido y tamaños responsivos.
- **Herramienta:** React Best Practices y Web Design Guidelines.

#### AUD-14 — Navegar a crear una reserva fuerza una carga completa

- **Categoría:** Rendimiento / navegación
- **Archivo:** [`reservas/page.tsx:148`](../frontend/src/app/reservas/page.tsx#L148)
- **Descripción:** La navegación interna usa `window.location.href` en lugar del router de Next.js. ESLint advierte sobre esta asignación.
- **Impacto:** Descarta la navegación cliente y vuelve a cargar el documento; la intención comentada es limpiar query params, que puede lograrse navegando al destino limpio con el router.
- **Solución recomendada:** Evaluar `router.replace('/reservas/nueva')` y conservar la prueba que verifica que no se hereden parámetros de búsqueda.
- **Herramienta:** React Best Practices y ESLint Next.js.

## 4. Priorización

Orden sugerido por impacto y esfuerzo aproximado; no implica autorización para implementar.

| Orden | ID | Impacto | Esfuerzo | Motivo |
|---:|---|---|---|---|
| 1 | AUD-01 | Alto | Bajo | Evita fechas incorrectas en registros financieros. |
| 2 | AUD-02 | Alto | Medio | Corrige la asociación de nombres de los campos en formularios comunes. |
| 3 | AUD-03 | Alto | Medio | Afecta texto y botones en varias pantallas. |
| 4 | AUD-04 | Alto | Bajo | Recupera navegación por teclado en controles principales. |
| 5 | AUD-05 | Medio-alto, sujeto a requisito | Bajo/medio | Define si el registro debe exigir y conservar consentimiento. |
| 6 | AUD-06 | Medio | Bajo | Clarifica las acciones accesibles en tablas. |
| 7 | AUD-07 | Medio | Bajo | Mejora la entrada de datos en móvil. |
| 8 | AUD-08 | Medio | Medio | Restaura atributos de formularios y elimina el passthrough permisivo. |
| 9 | AUD-09 | Medio | Bajo | Evita que agentes sigan instrucciones contradichas por el proyecto. |
| 10 | AUD-10 | Medio, potencial | Medio/alto | Permite medir y reducir trabajo cliente donde el flujo lo permita. |
| 11 | AUD-11 | Bajo/medio | Bajo | Reduce estado duplicado y un render por cambio. |
| 12 | AUD-12 | Bajo | Depende de producto | Evita controles que prometen acciones inexistentes. |
| 13 | AUD-13 | Bajo, sin medición | Medio | Optimizar solo si la imagen afecta métricas observadas. |
| 14 | AUD-14 | Bajo | Bajo | Evita recarga completa manteniendo la URL limpia. |

## 5. Plan de mejora

### Quick wins

1. Corregir el valor inicial local de fecha de pago y cubrir el cruce de día UTC/local en una prueba.
2. Asociar labels, controles y mensajes de error; dar nombres accesibles a acciones de icono.
3. Sustituir interacciones `onClick` sobre elementos no semánticos por enlaces o botones nativos.
4. Hacer responsivo el grid del modal de proveedores.
5. Actualizar los agentes existentes que aún remiten a versiones/paletas obsoletas.

### Mejoras de arquitectura

1. Acotar las propiedades de los componentes `Input`/`Button` a tipos nativos o explícitos y asegurar que las props se propaguen al control.
2. Revisar la composición del layout y providers para separar la infraestructura cliente de la estructura de servidor sin cambiar el flujo actual.
3. Mantener la lógica de datos en los servicios/hooks existentes; el patrón actual ya paraleliza consultas independientes del dashboard.

### Mejoras de rendimiento

1. Medir bundle, LCP y costo de imágenes antes de introducir `dynamic()` o cambios de carga.
2. Derivar el saldo del pago durante render en lugar de sincronizarlo con estado/efecto.
3. Usar navegación cliente para rutas internas cuando preserve el comportamiento de query params.
4. Evaluar Server Components por ruta, no marcar como problema aislado cada `useEffect`, `useMemo` o `useCallback`.

### Mejoras de UX y accesibilidad

1. Acordar colores de texto y controles que alcancen WCAG AA manteniendo la identidad visual.
2. Validar requisitos de consentimiento y enlazar términos/privacidad a documentos reales antes de hacer obligatorio el checkbox.
3. Probar teclado, lector de pantalla y tamaños móviles en login, signup, tablas y diálogos.
4. Añadir pruebas de página para los flujos de autenticación y para atributos accesibles de los componentes compartidos.

## 6. Conclusiones

El frontend tiene una base funcional con separación reconocible de rutas, componentes, hooks, servicios y tipos. Los tests existentes cubren lógica de servicios, hooks, formularios compartidos y la lista de reservas; la suite ejecutada pasó. El dashboard también evita waterfalls entre sus cuatro consultas independientes.

Las oportunidades más importantes no justifican una migración ni una reescritura. Son correcciones acotadas en una fecha financiera local, semántica y contraste accesibles, responsive design, propagación de atributos de formulario y sincronización de instrucciones de agentes. La revisión de Server Components y optimización de imágenes debe guiarse por mediciones, no por una regla automática.

## 7. Validaciones y alcance

- `npx skills list --agent github-copilot`: detectó las ocho skills en `.agents/skills/`.
- `SKILL.md`: presente para las ocho; los nombres de carpeta coinciden con `name` del frontmatter.
- `.github/copilot-instructions.md`: contiene reglas oficiales de Ponytail y estándares locales; no se encontró contenido previo que fusionar.
- `.github/agents/`: se verificaron los tres agentes nuevos con solo herramientas `read` y `search`; se conservaron los agentes preexistentes.
- Paquetes: sin cambios en `frontend/package.json` ni `frontend/package-lock.json`.
- `npm test` local: **29 archivos y 205 tests aprobados**. jsdom imprimió un aviso de navegación no implementada en una prueba del interceptor; no falló la suite.
- `npm run lint` local: **0 errores y 2 advertencias**: React Compiler omite la memoización alrededor de `watch()` de React Hook Form en `reservas/nueva/page.tsx:113`; Next.js advierte sobre `window.location.href` en `reservas/page.tsx:148`.
- `npx tsc --noEmit --incremental false`: aprobado.
- El README del frontend declara Docker como validación autoritativa; estas tres ejecuciones locales son diagnósticas. No se ejecutaron pruebas dentro de Docker, build de producción, pruebas de navegador/axe, mediciones de bundle/LCP ni auditoría del backend.
- La revisión estática cubrió las nueve páginas App Router, el layout, componentes compartidos de formulario/tablas, hooks y servicios principales, configuración y pruebas relevantes; no fue una lectura línea por línea de todos los archivos del frontend.

No se implementó ninguna mejora de los hallazgos.
