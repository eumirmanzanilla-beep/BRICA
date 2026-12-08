# Spec 004 — Interfaz web de escritorio en React y ajustes acotados de backend

**Estado:** Aprobado
**Fecha:** 2026-12-08
**Rama base de integración:** `refactor/spec-004` (ramificada desde `main` en `f9f42bc`)
**Plan:** [plan.md](plan.md) · **Seguimiento:** `review.md` (pendiente de iniciar)

## Resultado esperado

Sustituir la interfaz de escritorio de BRICA por una SPA en **React** fiel a las 13 pantallas y al sistema de diseño de Stitch (*Technical Dossier System*), localizada a español de México (`es-MX`, MXN e IVA al `16%`), servida en el mismo origen por `brica-server` y respaldada por ajustes acotados de backend y una migración Flyway `V28`.

## 1. Lineamientos base y alcance

- **Arquitectura y entrega:** `brica-web/` (Vite + React + TypeScript `strict: true` + React Router + Tailwind CSS v4 + **TanStack Query**) compila a estáticos servidos por `brica-server` en el mismo origen (sin CORS, conservando `JSESSIONID` `HttpOnly` + `SameSite=Strict`, CSRF y HTTPS por defecto). En desarrollo local con proxy Vite y en pruebas E2E locales se ejecuta `brica-server` con `BRICA_ALLOW_HTTP=true` (nunca en producción). `brica-client` (JavaFX) permanece intacto temporalmente hasta validar el reemplazo.
- **Referencia visual y tokens (Stitch):** Los activos locales en `specs/004-react-desktop-ui/stitch/` (`tokens.css`, `design/*.html` y `prototype/`) son la fuente visual de verdad para layout, proporciones y validación Playwright. Modo plano con bordes `1px` sin sombras ni degradados, sidebar fija `220px`, filas de tabla `42px` con `tabular-nums`, mínimo `12px`, transiciones `100ms`/`150ms`, fuentes empaquetadas localmente (`Archivo`, `PT Sans`, `Source Code Pro`, `Material Symbols Outlined`), español `es-MX`, fechas `DD/MM/YYYY` (`DD/MM/YYYY · HH:mm` en historial) e importes MXN (`$485,000.00`).
  - **Tokens oficiales (`specs/004-react-desktop-ui/stitch/tokens.css` → `brica-web/src/styles/tokens.css`):**
    - *Primario y sidebar:* `primary #26292C`, `primary-hover #3A3F45`, `primary-tint #ECEEF1`, `on-primary #FFFFFF`, `sidebar-bg #26292C`, `sidebar-hover #35393E`, `on-sidebar #F5F6F8`, `on-sidebar-muted #9BA3AE`.
    - *Superficies, bordes y texto:* `surface #F5F6F8`, `surface-card #FFFFFF`, `surface-hover #F0F2F5`, `surface-selected #ECEEF1`, `border-subtle #E4E7EC`, `border-strong #CBD2D9`, `on-surface #1C2024`, `on-surface-variant #5A6572`.
    - *Acento y estados semánticos:* `accent-soft #DCE9F8`, `on-accent-soft #1E3A5F`, `accent-chart #7FB0E8`; `success #1E6B4B` / `success-tint #E8F5EE`; `warning #9A6700` / `warning-tint #FFF5DF` / `on-warning-tint #624000`; `danger #A63A3A` / `danger-tint #FCECEC` / `on-danger-tint #852224`.
    - *Radios, espaciado y tipografía:* `radius-{sm:4px, md:8px, lg:12px, full:9999px}`; `gutter-{xs:4px, sm:8px, md:12px, lg:16px, xl:24px}`, `section: 32px`, `sidebar: 220px`; `headline-lg` `24/32px 600`, `headline-md` `20/28px 600`, `title-md` `16/24px 600`, `body-md` `14/20px 400`, `body-strong` `14/20px 700`, `label-md` `13/18px 700`, `label-sm` `12/16px 400`, `mono-md` `13/18px 500`, `mono-sm` `12/16px 500`.
- **Permisos y seguridad:** Sin permisos nuevos ni flujo de propuestas/aprobaciones. Todo endpoint nuevo reutiliza los 12 permisos existentes (`V10`/`V23`) y la UI consulta `AccountAccess.permissions` (`/api/v1/auth/session`) para ocultar controles no autorizados sin sustituir la validación del servidor.
- **Fuera de alcance:** Retiro de `brica-client`; permisos nuevos o aprobaciones; pantallas de Extracción/OCR (`Spec 002`), Presupuestos y Contratos; sustituciones justificadas (`Spec 003 D-007`); gestor independiente de borradores; plantillas `.xlsx`; *Recordar contraseña* y *Mantener sesión iniciada*; empaquetado nativo (Electron/Tauri); tema oscuro y diseño móvil; CI/CD o despliegue productivo.

## 2. Decisiones vigentes y reglas de estado

| Caso | Regla a implementar |
|---|---|
| **Archivo fuente `.docx` y previsualización** | En `Paquetes`, el botón de archivo fuente descarga una copia de trabajo `.docx` (o *Guardar como* vía File System Access API en Chromium/Edge, con fallback a descarga estándar) para editar en Word y subir como nueva versión; nunca se expone ni modifica el disco del servidor (`SHA-256` inmutable). En `Previsualización` (compilado) e `Historial` (definitivo) se usa `LibreOfficeDocumentPreviewer` (PNG por página, instalando `libreoffice-writer` en `Dockerfile`). |
| **Bajas en `Configuraciones`** | Son **bajas lógicas** (`deleted_at`) en dos pasos con aviso explícito de que se conserva el historial; no existe borrado físico. |
| **Obra: número, campos, IVA y `Doc. pendiente`** | Se muestra el número de obra registrada (`id`, sin `EXP-YYYY-NNN`), los 9 campos técnicos de Stitch y un bloque dinámico *"Campos adicionales"* al final del Paso 3 cuando existan campos personalizados (`work.additionalValues`). `IVA` corresponde al **16% en MXN**: se almacena como monto numérico exacto `BigDecimal` en `Work.taxAmount`, se sugiere automáticamente al `16%` del `Monto contratado` (editable) en Paso 3, se muestra en formato MXN (`16% ($77,600.00)`) en el acordeón de `Obras` y resuelve el monto exacto en `{{IVA}}`. `Doc. pendiente` se activa cuando la obra no tiene ningún adjunto activo de tipo `CONTRACT` ni `BASE_BUDGET`. Se conserva `CANCELLED` en backend. |
| **Asistente `Registrar obra` (5 pasos) y adjuntos** | En alta nueva (`/obras/nueva`), la obra **no se crea en Paso 1** (evita registros fantasma): el avance textual se guarda en `localStorage`/`sessionStorage` y los objetos `File` del Paso 2 se mantienen en memoria hasta el Paso 5. Si el usuario recarga antes del Paso 5, se restauran los textos y se avisa que debe volver a adjuntar los archivos. Al confirmar en Paso 5 se ejecuta en orden `POST /works` → `PUT /works/{id}/information` → `POST /works/{id}/attachments` (guardando el `workId` ya creado para reintentar solo pasos fallidos sin duplicar la obra). En edición (`/obras/:id/editar`), Paso 2 opera directo sobre `/works/{id}/attachments` y el guardado envía `If-Match`. |
| **Cliente: contactos, nombre y modos** | Sin `CIF`/`NIF`. Contactos opcionales (`0+`; cada fila añadida valida nombre, teléfono y correo). La razón social admite puntos y comas (ej. `"S.A. de C.V."`). Clic en fila/nombre abre `Ficha de cliente` en modo visualización (con botón *Editar*); clic en *Editar* entra directo en edición. |
| **Paquetes, plantillas y versiones** | Relación M:N Cliente ↔ Paquete + campo `pinned` (ordenados primero). Nombres admiten espacios y acentos; vigencia binaria `Vigente / No vigente`. Alta de versión `.docx` en **un solo paso** (el servidor valida marcadores con `brica_docx.py` sin clasificar obligatoriedad por campo). Se permite dar de baja lógica el último paquete o versión mostrando estado vacío guiado. |
| **Ciclo de vida de borrador en `Generación` y `Previsualización`** | 1) Al abrir `/obras/:id/generacion`, se carga el último borrador activo (`DRAFT`/`ERROR`) de la obra si existe; si no, muestra selección y conflictos con `POST /works/{id}/document-selection/resolve` sin persistir aún. 2) El borrador en servidor (`POST /works/{id}/generations` con `creationKey`) se crea al pulsar *Guardar borrador*, *Previsualizar* o *Confirmar*. 3) Si ya hay borrador activo y el usuario cambia de paquete o de plantillas, el anterior se descarta (`DELETE` con `If-Match`) y se crea uno nuevo con nueva `creationKey`. 4) `/obras/:id/previsualizacion` acepta `?generationId=...` y ante recarga sin parámetro resuelve el borrador activo de la obra (o redirige a `/obras/:id/generacion`). 5) Se mantiene `D-004b` (cualquier faltante/inválido bloquea confirmar); al volver de *Completar en registro*, si `GET .../review` indica cambios, se ejecuta `PUT .../review` (`refreshSource: true`) automáticamente mostrando aviso. |
| **Catálogo documental** | 5 tipos (`Texto`, `Fecha`, `Importe (MXN)`, `Número`, `Correo`), etiqueta visible editable y descripción. La UI normaliza a `{{MAYUSCULAS_GUION_BAJO}}` y envía la clave limpia sin llaves (`[A-Z0-9_]{1,50}`). Los campos predefinidos (`WORK`/`CLIENT`) no pueden eliminarse. |
| **Estado servidor, paginación y concurrencia** | TanStack Query centraliza caché e invalidación entre vistas (sin race conditions en `StrictMode`). Listados usan paginación real + filtro en servidor (`?q=`, `?clientId=`) para operar correctamente con >50 registros. Concurrencia optimista con `ETag`/`If-Match` (`412`/`428`) conservando captura; *in-flight lock* en mutaciones. Límites alineados a `10 MiB` (adjuntos y plantillas `.docx`) y `20` archivos / `50 MiB` (`.zip`). |

## 3. Comportamiento por pantalla (13 vistas)

1. **Inicio de sesión (`/login`):** Usuario y contraseña obligatorios con *Mostrar / Ocultar contraseña*; ejecuta `GET /api/v1/auth/csrf` → `POST /api/v1/auth/login` (`x-www-form-urlencoded`) → rotación CSRF; redirige a `/inicio` o destino previo. En `401` limpia sesión y vuelve a `/login`.
2. **Inicio (`/inicio`):** Cabecera con CTA *Registrar obra* y 4 tarjetas numeradas hacia `/clientes`, `/paquetes`, `/obras/nueva` y `/historial`.
3. **Obras (`/obras`):** Buscador (nombre, cliente, número de obra), filtro por cliente y *Limpiar filtros*; filas `42px` con insignia `Doc. pendiente` y acordeón solo lectura de los 9 campos técnicos (IVA como `16% ($...)` y adicionales capturados); acciones *Editar* (`/obras/:id/editar`) y *Exportar* (`/obras/:id/generacion`); paginación, contador y estado vacío.
4. **Clientes (`/clientes`):** Buscador (nombre o representante legal), contador, *Registrar cliente*, acordeón con *Obras registradas* y *Medios de contacto*; clic en fila/nombre abre ficha en visualización; botones *Editar* y *Paquetes*; paginación.
5. **Ficha de cliente (`/clientes/nuevo`, `/clientes/:id`):** Alternancia entre modo visualización (candado + *Editar*) y edición; datos generales (`Nombre*`, `Representante legal*`), listado solo lectura de obras, contactos dinámicos opcionales (`0+`), enlace/desenlace M:N de paquetes y guardado con `If-Match`.
6. **Paquetes (`/paquetes`):** Maestro-detalle. Izquierda: contador, alta/edición inline, fijado (`push_pin`) al inicio, baja lógica y acordeón de plantillas (`Vigente / No vigente`). Derecha: barra de *Clientes enlazados* (chips M:N), selector de versiones (`+`, renombrar, baja lógica hasta estado vacío), formulario inline de nueva versión `.docx` en 1 paso y panel con metadatos, marcadores `{{CLAVE}}` detectados y botón para descargar copia local / *Guardar como* del `.docx` fuente.
7. **Registrar / Editar obra (`/obras/nueva`, `/obras/:id/editar`):** *Stepper* horizontal + acordeón vertical sincronizados en 5 pasos con resúmenes y *Cambiar*:
   - *Paso 1:* `Nombre de la obra*`, `Cliente*`.
   - *Paso 2:* Adjuntos de contrato (`.pdf`/`.docx`) y presupuesto (`.xlsx`/`.xls`/`.pdf`), máximo `10 MiB`.
   - *Paso 3:* 9 campos (`Ubicación`, `Número de contrato`, `Contratista`, `Estado`, `Monto contratado`, `IVA` al `16%` en MXN sugerido automáticamente y editable, `Fecha de inicio`, `Fecha de terminación`, `Descripción`) + bloque dinámico *"Campos adicionales"* si existen en catálogo.
   - *Paso 4:* Tarjetas radio de paquetes listos enlazados al cliente del Paso 1.
   - *Paso 5:* Guardado (`If-Match` en edición) y apertura de `/obras/:id/generacion?packageId=...`.
8. **Generación documental (`/obras/:id/generacion`):** Selección múltiple de plantillas `.docx` (con `0` bloquea *Previsualizar* y *Confirmar*), cambio de paquete antes de confirmar, carrusel *Errores detectados* (`Error X de N`) con *Completar en registro* y refresco automático al volver, panel verde sin conflictos, acciones *Cancelar*, *Previsualizar*, *Guardar borrador*, *Confirmar* y descargas (`.docx` borrador/definitivo y `.zip`).
9. **Previsualización documental (`/obras/:id/previsualizacion`):** Cabecera con número de obra y *Listo para generar*; carrusel de pestañas desplazable (deseleccionable a estado vacío); visor PNG renderizado por servidor del documento **compilado con los valores de la obra** y botón de descarga de borrador marcado.
10. **Historial (`/historial`):** Maestro-detalle estrictamente `Solo lectura` (`lock`), listado global de generaciones confirmadas + filtro/sección de obras dadas de baja lógica, selector de versiones emitidas, visor PNG en solo lectura y descarga individual (`.docx`) o múltiple (`.zip`).
11. **Catálogo documental (`/catalogo`):** Buscador por `{{CLAVE}}`, etiqueta o descripción, contador, tabla de 4 columnas, baja solo para campos adicionales (predefinidos protegidos), paginación y estado vacío.
12. **Crear / Editar campo referencial (`/catalogo/nuevo`, `/catalogo/:id/editar`):** Clave normalizada a `{{CLAVE}}`, tipo (`Texto`, `Fecha`, `Importe (MXN)`, `Número`, `Correo`), etiqueta visible y descripción, con confirmación y enlace *Ver catálogo*.
13. **Configuraciones (`/configuraciones`):** Banner descartable y dos tarjetas de baja lógica (*Obra* y *Cliente*) con resumen (sin `CIF`/`NIF`), confirmación explícita en dos pasos y estado vacío.

## 4. Ajustes acotados en `brica-server`, Flyway `V28` y contratos API exactos

> **Regla crítica de serialización Jackson:** `brica-server` tiene `fail-on-unknown-properties: true` (React debe enviar exactamente los campos declarados). En `brica-client` (JavaFX), añadir `.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false)` en `ClientsApiClient`, `WorksApiClient`, `DocumentsApiClient` y `GenerationApiClient` para que las ampliaciones de DTOs no rompan el cliente JavaFX durante la transición.

### Migración `V28__react_ui_domain_alignment.sql` (sin editar `V1`–`V27`; válida en BD vacía y desde `V27`)

- `client_contacts` (`id_contact` PK, `client_id` FK `cliente`, `name VARCHAR(150)`, `phone VARCHAR(50)`, `email VARCHAR(255)`).
- `works.updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`).
- `document_package_clients` (`package_id`, `client_id` PK) con *backfill* desde `document_packages.client_id WHERE client_id IS NOT NULL`; `document_packages.pinned` (`BOOLEAN NOT NULL DEFAULT FALSE`); ajustar checks/índices para M:N permitiendo `0` o más clientes.
- `document_templates.document_type` con default `'GENERAL'`.
- `reference_fields`: `description TEXT`, `visible_name VARCHAR(150)` y `ck_reference_fields_source` ampliado a `NUMBER` y `EMAIL` en `origin = 'ADDITIONAL'`.

### Contratos API nuevos / ampliados (reutilizando permisos existentes)

| Módulo | Operación / DTO | Contrato exacto |
|---|---|---|
| **Clientes** | `GET /api/v1/clients?page=&size=&q=` · `POST` · `PUT /{id}` (`If-Match`) | Request añade `contacts?: [{ id?, name, phone, email }]`. `ClientResponse` añade `contacts`, `workCount`, `linkedPackageIds`. `InputRules.validClientName` admite `.` y `,`. |
| **Obras** | `GET /api/v1/works?page=&size=&q=&clientId=&includeDeleted=` | `WorkResponse` añade `status`, `updatedAt`, `hasPendingDocs` (calculado sin N+1 desde `work_attachments` activos). `taxAmount` conserva monto MXN (`BigDecimal`) correspondiente al `16%`. |
| **Paquetes** | `GET/POST/PUT /api/v1/document-packages` · `PUT /{id}/pin` · `PUT /{id}/clients` | `PackageView` añade `pinned`, `linkedClientIds` (conserva `clientId` para compatibilidad). `PUT /{id}/pin` recibe `{ pinned }` (`If-Match`); `PUT /{id}/clients` recibe `{ clientIds }` (`If-Match`). |
| **Plantillas y Versiones** | `POST /api/v1/document-templates/{id}/versions/direct` | Multipart `file` (`.docx` ≤ `10 MiB`), `name`, `confirmationId` (UUID); ejecuta `brica_docx.py` en 1 paso y devuelve `VersionView` con `registeredAt` (de `DocumentFile`) y `fields[]`. `documentType` opcional (default `'GENERAL'`); selección múltiple sin colisión por `documentType`; nombres con espacios/acentos. |
| **Catálogo** | `GET /api/v1/reference-fields?page=&size=&q=` · `POST` · `PUT /{id}` | `FieldResponse` añade `description`, `systemDefined`. `POST` admite `additionalType` en `TEXT|DATE|AMOUNT|NUMBER|EMAIL` + `visibleName?` + `description?`. `PUT /{id}` recibe `{ visibleName, description? }`. `DELETE /{id}` rechaza campos `WORK`/`CLIENT` (`409`). |
| **Generación e Historial** | `GET /api/v1/generations?page=&size=&includeDeleted=` · `GET .../documents/{docId}/output-preview` | Listado global paginado devuelve `[{ id, workId, workName, workDeleted, packageId, packageName, state, confirmedAt, documents }]`. `output-preview` devuelve `{ documentId, pages: [{ pngBase64, width, height }] }` para salidas confirmadas en solo lectura. |
| **SPA e Infra** | `SecurityConfiguration`, `SpaForwardController`, `application.yml`, `Dockerfile` | `SecurityConfiguration` permite `GET` de estáticos/SPA manteniendo `/api/v1/**` protegido; `SpaForwardController` reenvía rutas SPA sin extensión a `/index.html`; `brica.documents.max-bytes: 10485760`; `Dockerfile` con etapa `node` y `libreoffice-writer`. |

## 5. Mapa de código (archivos y directorios a generar y modificar)

El cliente React (`brica-web/`) conserva la organización modular por responsabilidad y capas (`api/`, `application/`, `presentation/`) definida en `brica-client/README.md`.

```text
BRICA/
├── docs/
│   └── constitution.md                             # [MODIFICAR] Enmienda v1.1.0 (Principio II y V: React servido por brica-server)
├── specs/004-react-desktop-ui/
│   ├── spec.md                                     # [BASE] Esta especificación aprobada
│   └── stitch/                                     # [BASE] Activos de referencia Stitch (tokens.css, design/*.html, prototype/)
│
├── brica-client/                                   # [MODIFICAR MÍNIMO] Compatibilidad Jackson durante transición
│   └── src/main/java/com/brica/client/
│       └── {clients,works,documents,generation}/api/*ApiClient.java # FAIL_ON_UNKNOWN_PROPERTIES = false
│
├── brica-web/                                      # [NUEVO] Cliente web de escritorio React (reemplaza UI JavaFX)
│   ├── package.json                                # React, Vite, TS, Router, Tailwind v4, TanStack Query, fuentes locales, Vitest, Playwright
│   ├── vite.config.ts                              # Build estático y proxy /api/v1 en desarrollo
│   ├── tsconfig.json                               # TypeScript estricto (strict: true)
│   ├── index.html                                  # Documento raíz SPA (lang="es-MX")
│   ├── src/
│   │   ├── main.tsx                                # Arranque React, QueryClientProvider y carga de tokens/fuentes locales
│   │   ├── App.tsx                                 # Definición de rutas y proveedor de sesión
│   │   ├── styles/
│   │   │   └── tokens.css                          # Tokens Technical Dossier System (tomados de stitch/tokens.css)
│   │   │
│   │   ├── config/                                 # Configuración local del cliente, sin reglas de negocio
│   │   │   └── clientConfig.ts                     # Base API, límites de archivo (10 MiB), tasa IVA (0.16), página y rutas
│   │   │
│   │   ├── core/                                   # Mecanismos reutilizables por todos los módulos
│   │   │   ├── http/
│   │   │   │   ├── apiClient.ts                    # Fetch mismo origen, CSRF rotado, ETag/If-Match e interceptores 401
│   │   │   │   ├── queryClient.ts                  # Configuración TanStack Query y queryKeys centralizadas
│   │   │   │   ├── serverSession.tsx               # Contexto de sesión (AccountAccess, permisos, login/logout)
│   │   │   │   ├── serverHealthClient.ts           # Consulta /api/v1/health para estado de conexión
│   │   │   │   └── apiProblem.ts                   # Parseo tipado de ProblemDetail y traducción de errores
│   │   │   ├── navigation/
│   │   │   │   └── ProtectedRoute.tsx              # Guardia de sesión y permisos existentes en rutas privadas
│   │   │   └── ui/
│   │   │       ├── Button.tsx                      # Variantes primary, secondary, tertiary, destructive, icon, in-flight lock
│   │   │       ├── Card.tsx                        # Contenedores planos 1px (action, interactive, default)
│   │   │       ├── InputField.tsx                  # Texto, búsqueda, fecha, select, textarea con aria-invalid/role="alert"
│   │   │       ├── DataTable.tsx                   # Tabla densa 42px con acordeón expandible, paginación y estado vacío
│   │   │       ├── StatusBadge.tsx                 # Insignias semánticas (Vigente, Doc. pendiente, Confirmado, Solo lectura)
│   │   │       ├── FeedbackBanner.tsx              # Banners info, success, warning, danger descartables
│   │   │       ├── InlineConfirmBox.tsx            # Confirmación en dos pasos para bajas lógicas
│   │   │       └── DocumentPreviewCanvas.tsx       # Visor PNG por página (Previsualización e Historial)
│   │   │
│   │   ├── shell/                                  # Marco principal, navegación lateral e inicio
│   │   │   └── presentation/
│   │   │       ├── AppShell.tsx                    # Sidebar 220px, 7 rutas filtradas por permisos, salud servidor y logout
│   │   │       └── HomePage.tsx                    # Pantalla 02: Inicio (CTA Registrar obra y guía 4 pasos)
│   │   │
│   │   ├── auth/                                   # Experiencia de inicio y cierre de sesión
│   │   │   ├── api/
│   │   │   │   └── authApi.ts                      # CSRF, login form-urlencoded, session y logout
│   │   │   └── presentation/
│   │   │       └── LoginPage.tsx                   # Pantalla 01: Inicio de sesión
│   │   │
│   │   ├── clients/                                # Administración de clientes, contactos opcionales y paquetes M:N
│   │   │   ├── api/
│   │   │   │   ├── clientsApi.ts                   # CRUD clientes, contactos e If-Match
│   │   │   │   └── clientDtos.ts                   # Tipos de cliente y contacto
│   │   │   └── presentation/
│   │   │       ├── ClientsPage.tsx                 # Pantalla 04: Directorio expandible de clientes
│   │   │       └── ClientDetailPage.tsx            # Pantalla 05: Ficha (Visualización/Edición, contactos 0+, paquetes)
│   │   │
│   │   ├── works/                                  # Consulta, registro y edición guiada de obras
│   │   │   ├── api/
│   │   │   │   ├── worksApi.ts                     # CRUD obras, /information, adjuntos e If-Match
│   │   │   │   └── workDtos.ts                     # Tipos de obra, estado, adjuntos y additionalValues
│   │   │   ├── application/
│   │   │   │   └── useWorkWizardDraft.ts           # Borrador local textual + archivos en memoria + guardado atómico Paso 5
│   │   │   └── presentation/
│   │   │       ├── WorksPage.tsx                   # Pantalla 03: Listado, filtros, Doc. pendiente y acordeón 9 campos
│   │   │       └── WorkWizardPage.tsx              # Pantalla 07: Asistente 5 pasos (alta/edición + IVA 16% + Campos adicionales)
│   │   │
│   │   ├── documents/                              # Paquetes, plantillas, versiones .docx y catálogo referencial
│   │   │   ├── api/
│   │   │   │   ├── packagesApi.ts                  # Paquetes M:N, pinned, plantillas y versiones .docx 1 paso
│   │   │   │   ├── referenceFieldsApi.ts           # Catálogo de campos (5 tipos, descripción, etiqueta)
│   │   │   │   └── documentDtos.ts                 # Tipos de paquete, plantilla, versión y campo
│   │   │   └── presentation/
│   │   │       ├── PackagesPage.tsx                # Pantalla 06: Maestro-detalle, chips M:N, versiones y descarga fuente
│   │   │       ├── ReferenceCatalogPage.tsx        # Pantalla 11: Catálogo documental con búsqueda y protección sistema
│   │   │       └── ReferenceFieldFormPage.tsx      # Pantalla 12: Crear / Editar campo con normalización {{CLAVE}}
│   │   │
│   │   ├── generation/                             # Elaboración, previsualización compilada, descargas e historial
│   │   │   ├── api/
│   │   │   │   ├── generationApi.ts                # Iniciar, descartar, refrescar, previsualizar PNG, confirmar, descargar e historial
│   │   │   │   └── generationDtos.ts               # Tipos de generación, errores, páginas PNG e historial global
│   │   │   ├── application/
│   │   │   │   └── useGenerationWorkflow.ts        # Máquina de estados: borrador activo, cambio de paquete/plantillas y refresco
│   │   │   └── presentation/
│   │   │       ├── GenerationPage.tsx              # Pantalla 08: Selección, carrusel de errores, D-004b y descargas
│   │   │       ├── PreviewPage.tsx                 # Pantalla 10: Carrusel de pestañas y visor PNG compilado
│   │   │       └── HistoryPage.tsx                 # Pantalla 09: Historial solo lectura + filtro obras dadas de baja
│   │   │
│   │   ├── settings/                               # Bajas lógicas controladas
│   │   │   └── presentation/
│   │   │       └── SettingsPage.tsx                # Pantalla 13: Baja lógica en dos pasos de obras y clientes
│   │   │
│   │   └── shared/                                 # Solo utilidades compartidas entre múltiples módulos
│   │       ├── formatters.ts                       # Formato MXN ($485,000.00), IVA 16% y fechas es-MX (DD/MM/YYYY)
│   │       ├── referenceKey.ts                     # Normalización a MAYUSCULAS_GUION_BAJO / {{CLAVE}}
│   │       └── fileDownload.ts                     # Descarga estándar y File System Access API (Guardar como .docx)
│   ├── src/test/                                   # Pruebas unitarias y de componentes (Vitest + React Testing Library)
│   └── e2e/                                        # Pruebas E2E y accesibilidad (Playwright + axe-core)
│
└── brica-server/                                   # [MODIFICAR] Ajustes acotados sobre el servidor existente
    ├── Dockerfile                                  # [MODIFICAR] Etapa build Node (brica-web -> estáticos) + libreoffice-writer
    └── src/
        ├── main/
        │   ├── resources/
        │   │   ├── application.yml                 # [MODIFICAR] Elevar brica.documents.max-bytes a 10 MiB
        │   │   └── db/migration/
        │   │       └── V28__react_ui_domain_alignment.sql # [NUEVO] Contactos, works.updated_at, M:N+pinned, catálogo 5 tipos
        │   └── java/com/brica/
        │       ├── server/
        │       │   ├── web/
        │       │   │   └── SpaForwardController.java      # [NUEVO] Reenvío de rutas SPA no-API hacia /index.html
        │       │   ├── security/infrastructure/
        │       │   │   └── SecurityConfiguration.java     # [MODIFICAR] Permitir estáticos/SPA en mismo origen
        │       │   └── shared/validation/domain/
        │       │       └── InputRules.java                # [MODIFICAR] Razón social (.,) y nombres documentales con espacios/acentos
        │       ├── clients/
        │       │   ├── domain/ClientContact.java          # [NUEVO] Entidad de medio de contacto opcional
        │       │   ├── domain/Client.java                 # [MODIFICAR] Asociación de contactos
        │       │   ├── api/{ClientController,ClientResponse,RegisterClientRequest,UpdateClientRequest}.java # [MODIFICAR]
        │       │   └── application/{ListClientsService,RegisterClientService,UpdateClientService}.java      # [MODIFICAR]
        │       ├── works/
        │       │   ├── domain/Work.java                   # [MODIFICAR] updatedAt
        │       │   ├── api/{WorkController,WorkResponse}.java # [MODIFICAR] q, clientId, status, updatedAt, hasPendingDocs
        │       │   └── application/ListWorksService.java  # [MODIFICAR] Filtros y consulta sin N+1 de adjuntos activos
        │       ├── documents/
        │       │   ├── domain/{DocumentPackage,DocumentTemplate,ReferenceDataType,ReferenceField,ReferenceValue}.java # [MODIFICAR]
        │       │   ├── api/{DocumentPackageController,TemplateController,ReferenceFieldController}.java               # [MODIFICAR]
        │       │   └── application/{DocumentPackageService,DocumentSelectionService,ListReferenceFieldsService,RegisterTemplateVersionService,TemplateManagementService,UpdateReferenceFieldService}.java # [MODIFICAR]
        │       └── generation/
        │           ├── api/DocumentGenerationController.java   # [MODIFICAR] GET /api/v1/generations + output-preview
        │           └── application/GenerationService.java      # [MODIFICAR] Historial global (includeDeleted), preview emitido y refresco
        └── test/java/com/brica/                    # [NUEVO/MODIFICAR] Integración V28 (vacía y desde V27), API, SPA y permisos
```

## 6. Criterios de aceptación por hitos de avance

Cada criterio marca un hito pequeño y medible de progreso real contrastable contra Stitch y el backend.

### Hito 1 — Base de backend, seguridad y marco SPA (`01` y `02`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-01** | Migración `V28` y compatibilidad | Flyway aplica `V28` sin errores sobre BD vacía y migrada desde `V27` (conservando `client_id` previo en `document_package_clients`) y `brica-client` mantiene todas sus pruebas en verde tras el ajuste Jackson. |
| **CA-02** | Servido SPA, fallback y CSRF | `brica-server` sirve la SPA React en mismo origen sin CORS, recargar rutas profundas (`/obras/12/generacion`) responde `/index.html`, conserva `JSESSIONID` (`HttpOnly`, `SameSite=Strict`), rota CSRF en `/login` y redirige a `/login` ante sesión ausente o `401`. |
| **CA-03** | Acceso e `Inicio` (`01`–`02`) | `/login` valida campos, alterna *Mostrar / Ocultar contraseña* (sin *Recordar contraseña* ni *Mantener sesión iniciada*) y lleva a `/inicio` con el sidebar fijo de `220px` y las 4 tarjetas navegables. |
| **CA-04** | Permisos y conexión | El sidebar y los botones reflejan `AccountAccess.permissions` (`Gerencial`/`Administrativo` ven los 7 módulos; `Practicante`/`Invitado` ven solo lo permitido y el servidor rechaza con `403`); el indicador refleja `/api/v1/health` sin perder formularios si cae a *Sin conexión*. |

### Hito 2 — Clientes y Ficha de cliente (`04` y `05`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-05** | Directorio `Clientes` (`04`) | `/clientes` filtra por nombre o representante legal (con búsqueda y paginación en servidor), actualiza el contador y expande el acordeón mostrando *Obras registradas* y *Medios de contacto*. |
| **CA-06** | Modos de `Ficha` (`05`) | Clic en el nombre/fila abre `Ficha de cliente` en *Modo visualización* (bloqueado con botón *Editar*); clic en *Editar* entra directamente en *Modo edición activo*. |
| **CA-07** | Razón social, contactos y `If-Match` | `Ficha de cliente` admite puntos y comas (`"S.A. de C.V."`), guarda con `0` o `N` contactos válidos (señalando correos inválidos) y ante `412` conserva la captura ofreciendo recargar. |
| **CA-08** | Enlace M:N desde cliente | Vincular o desvincular paquetes en `Ficha de cliente` persiste sin duplicados e invalida caché reflejándose al instante en `Paquetes` y Paso 4 de `Registrar obra`. |

### Hito 3 — Obras y Asistente de 5 pasos (`03` y `07`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-09** | Listado `Obras` y `Doc. pendiente` (`03`) | `/obras` busca por nombre/cliente/número de obra, filtra por cliente (con paginación real), limpia filtros, muestra estado vacío sin coincidencias y marca `Doc. pendiente` únicamente cuando no hay contrato ni presupuesto activo. |
| **CA-10** | Acordeón de obra | Expandir una fila muestra los 9 campos técnicos en `es-MX`/MXN (`$485,000.00`, IVA `16% ($77,600.00)`, `DD/MM/YYYY`, número `id` sin `EXP-YYYY-NNN`) y campos adicionales capturados; *Editar* y *Exportar* navegan sin abrir el acordeón. |
| **CA-11** | Asistente, borrador y recarga (`07`) | `/obras/nueva` sincroniza *stepper* y acordeón en 5 pasos con resúmenes y *Cambiar*; al recargar recupera textos del borrador local, avisa si deben re-seleccionarse archivos y al cancelar no crea obras fantasma en BD. |
| **CA-12** | Adjuntos, IVA 16% y campos adicionales | Paso 2 valida contrato (`.pdf`/`.docx`) y presupuesto (`.xlsx`/`.xls`/`.pdf`) hasta `10 MiB` (quitando `Doc. pendiente` al guardarse); Paso 3 valida fechas, sugiere IVA al `16%` del monto contratado y despliega *"Campos adicionales"* solo cuando existen campos personalizados en catálogo. |
| **CA-13** | Paquetes del cliente y guardado/edición | Paso 4 muestra solo paquetes listos del cliente elegido; Paso 5 guarda (secuencia recuperable sin duplicar en alta; `If-Match` en `/obras/:id/editar`) y abre `/obras/:id/generacion?packageId=...`. |

### Hito 4 — Paquetes, Versiones `.docx` y Catálogo documental (`06`, `11` y `12`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-14** | Fijado y chips M:N (`06`) | Fijar (`push_pin`) un paquete lo mueve y persiste al inicio; la barra *Clientes enlazados* añade y quita clientes sin duplicados. |
| **CA-15** | Plantillas y vigencia | Alta/edición inline de paquetes y plantillas admite espacios y acentos y alterna `Vigente / No vigente`, excluyendo las no vigentes de nuevas generaciones. |
| **CA-16** | Versión `.docx` en 1 paso y fuente | Subir un `.docx` (≤ `10 MiB`) registra la versión en 1 paso mostrando sus marcadores `{{CLAVE}}` y fecha `registeredAt` (o rechaza marcadores inválidos sin registro parcial); el botón de archivo fuente descarga / abre *Guardar como* sin alterar su `SHA-256` en servidor. |
| **CA-17** | Baja lógica a estado vacío | Dar de baja lógica el último paquete o la última versión conserva el registro histórico y muestra el estado vacío guiado en `/paquetes`. |
| **CA-18** | Catálogo documental (`11`) | `/catalogo` busca por `{{CLAVE}}`, etiqueta o descripción (con paginación), actualiza el contador y protege los campos predefinidos (`WORK`/`CLIENT`) contra eliminación. |
| **CA-19** | Alta/edición de campo (`12`) | `/catalogo/nuevo` y `/catalogo/:id/editar` normalizan la clave a `{{MAYUSCULAS_GUION_BAJO}}` (enviando sin llaves), guardan cualquiera de los 5 tipos (`Texto`, `Fecha`, `Importe (MXN)`, `Número`, `Correo`), etiqueta y descripción, y rechazan duplicados. |

### Hito 5 — Generación, Previsualización, Historial y Configuraciones (`08`, `09`, `10` y `13`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-20** | Selección, cambio de paquete y bloqueo `D-004b` (`08`) | Con `0` plantillas seleccionadas se bloquean *Previsualizar* y *Confirmar*; cambiar paquete/plantillas con borrador previo lo reemplaza limpiamente; cualquier campo faltante o error se recorre en el carrusel (`Error X de N`) y bloquea *Confirmar generación*. |
| **CA-21** | Completar en registro y refresco | Pulsar *Completar en registro*, corregir el faltante en la obra y regresar refresca automáticamente el borrador con aviso visible y habilita *Confirmar* al desaparecer conflictos. |
| **CA-22** | Previsualización compilada y recarga (`10`) | `/obras/:id/previsualizacion` sobrevive a recargas resolviendo el borrador activo, navega pestañas en carrusel (con estado vacío al deseleccionar), renderiza las páginas PNG del documento compilado y permite descargar el borrador marcado `BORRADOR`. |
| **CA-23** | Confirmación idempotente y descargas | *Confirmar generación* bloquea dobles clics (`creationKey`), no anuncia éxito si falla el renderizado/guardado, registra emisión inmutable y entrega `.docx` individual y `.zip` íntegro (sin parciales). |
| **CA-24** | Historial y bajas lógicas (`09`) | `/historial` lista globalmente emisiones confirmadas en `Solo lectura` (sin controles de edición/borrado), incluye filtro/sección de obras dadas de baja lógica, visor PNG (`output-preview`) y descargas `.docx`/`.zip`. |
| **CA-25** | Configuraciones (`13`) | `/configuraciones` aplica baja lógica en dos pasos (con resumen sin `CIF`/`NIF`, aviso de conservación de historial y cancelación segura) a obras y clientes, ocultándolos de listados activos y mostrando estado vacío al agotarse. |

### Hito 6 — Paridad visual con Stitch, accesibilidad y Word

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-26** | Paridad *Technical Dossier System* | Las 13 pantallas cumplen los tokens y referencia local de Stitch (`specs/004-react-desktop-ui/stitch/`), fuentes locales, filas `42px` y formato `es-MX`/MXN, con `0` overflow horizontal en `1280×800` y `1280×1024`. |
| **CA-27** | Accesibilidad y teclado | Auditoría `axe-core` con `0` violaciones críticas/serias en las 13 rutas y operación completa solo con teclado (`Tab`, `Enter`, `Escape`, foco visible). |
| **CA-28** | Verificación real en Word | Un `.docx` descargado desde `Paquetes`, editado en Word y subido como nueva versión compila correctamente; borrador, definitivo y `.zip` abren en Word con todos los valores sustituidos (incluidos campos adicionales) y sin marcadores pendientes en definitivos. |

### Comprobaciones requeridas (ejecución manual; sin CI en GitHub Actions)

- **Automáticas:** `./mvnw test` y `./mvnw verify` (Testcontainers PostgreSQL 18 + `brica-client` intacto); `python3 -m unittest discover -s brica-server/src/test/python -v`; en `brica-web/` (con `BRICA_ALLOW_HTTP=true` en dev/E2E local): `tsc --noEmit`, linter, Vitest + RTL y Playwright + `axe-core`; `git diff --check`.
- **Manuales (Windows + Chromium/Edge + Word, datos sintéticos):** validación visual de las 13 vistas contra Stitch (`CA-26`), recorrido con teclado y roles `Administrativo`/`Practicante`/`Invitado` (`CA-04`, `CA-27`) y ciclo real en Word (`CA-28`).
