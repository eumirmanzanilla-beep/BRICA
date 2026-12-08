# Spec 004 — Interfaz web de escritorio en React y ajustes acotados de backend

**Estado:** Aprobado
**Fecha:** 2026-12-08
**Rama base de integración:** `refactor/spec-004` (ramificada desde `main` en `f9f42bc`)
**Plan:** [plan.md](plan.md) · **Seguimiento:** `review.md` (pendiente de iniciar)

## Resultado esperado

Sustituir la interfaz de escritorio de BRICA por una SPA en **React** fiel a las 13 pantallas y al sistema de diseño de Stitch (*Technical Dossier System*), localizada a español de México (`es-MX`, MXN e IVA al `16%`), servida en el mismo origen por `brica-server` y respaldada por ajustes acotados de backend y una migración Flyway `V28`.

## 1. Lineamientos base y alcance

- **Arquitectura y entrega:** `brica-web/` (Vite + React + TypeScript `strict: true` + React Router + Tailwind CSS v4 + **TanStack Query**) compila a estáticos servidos por `brica-server` en el mismo origen (sin CORS, conservando `JSESSIONID` `HttpOnly` + `SameSite=Strict`, CSRF y HTTPS por defecto). En desarrollo local con proxy Vite y en pruebas E2E locales se ejecuta `brica-server` con `BRICA_ALLOW_HTTP=true` (nunca en producción). `brica-client` (JavaFX) permanece intacto temporalmente hasta validar el reemplazo.
- **Referencia visual y tokens (Stitch):** Los activos locales en `specs/004-react-desktop-ui/stitch/` (`tokens.css`, `design/*.html` y `prototype/`) son la fuente visual de verdad para layout, proporciones y validación Playwright, aplicando los deltas funcionales aprobados en esta spec (localización `es-MX`/MXN/IVA `16%`, sin `CIF`/`NIF`, sin *Recordar contraseña* ni *Mantener sesión iniciada*, controles de descarga `.docx`/`.zip` y filtro de bajas en `Historial`, y bloque plegable de campos documentales opcionales). Modo plano con bordes `1px` sin sombras ni degradados, sidebar fija `220px`, filas de tabla de `42px` (`min-h-[42px]`, prevaleciendo sobre `h-11`/`h-12` del prototipo) con `tabular-nums`, mínimo `12px`, transiciones `100ms`/`150ms`, fuentes empaquetadas localmente (`Archivo`, `PT Sans`, `Source Code Pro`, `Material Symbols Outlined`), español `es-MX`, fechas `DD/MM/YYYY` (`DD/MM/YYYY · HH:mm` en historial) e importes MXN (`$485,000.00`).
  - **Tokens oficiales (`specs/004-react-desktop-ui/stitch/tokens.css` → `brica-web/src/styles/tokens.css`):**
    - *Primario y sidebar:* `primary #26292C`, `primary-hover #3A3F45`, `primary-tint #ECEEF1`, `on-primary #FFFFFF`, `sidebar-bg #26292C`, `sidebar-hover #35393E`, `on-sidebar #F5F6F8`, `on-sidebar-muted #9BA3AE`.
    - *Superficies, bordes y texto:* `surface #F5F6F8`, `surface-card #FFFFFF`, `surface-hover #F0F2F5`, `surface-selected #ECEEF1`, `border-subtle #E4E7EC`, `border-strong #CBD2D9`, `on-surface #1C2024`, `on-surface-variant #5A6572`.
    - *Acento y estados semánticos:* `accent-soft #DCE9F8`, `on-accent-soft #1E3A5F`, `accent-chart #7FB0E8`; `success #1E6B4B` / `success-tint #E8F5EE`; `warning #9A6700` / `warning-tint #FFF5DF` / `on-warning-tint #624000`; `danger #A63A3A` / `danger-tint #FCECEC` / `on-danger-tint #852224`.
    - *Radios, espaciado y tipografía:* `radius-{sm:4px, md:8px, lg:12px, full:9999px}`; `gutter-{xs:4px, sm:8px, md:12px, lg:16px, xl:24px}`, `section: 32px`, `sidebar: 220px`; `headline-lg` `24/32px 600`, `headline-md` `20/28px 600`, `title-md` `16/24px 600`, `body-md` `14/20px 400`, `body-strong` `14/20px 700`, `label-md` `13/18px 700`, `label-sm` `12/16px 400`, `mono-md` `13/18px 500`, `mono-sm` `12/16px 500`.
- **Permisos y seguridad:** Sin permisos nuevos ni flujo de propuestas/aprobaciones. Todo endpoint nuevo reutiliza los 12 permisos existentes (`V10`/`V23`) y la UI consulta `AccountAccess.permissions` (`/api/v1/auth/session`) para filtrar sidebar, rutas y controles sin sustituir la autorización del servidor:

  | Ruta / Módulo | Permiso de entrada (`ProtectedRoute` / sidebar) | Controles condicionados por permiso adicional |
  |---|---|---|
  | `/inicio` | Sesión activa | Tarjetas/CTAs muestran u ocultan acceso según el permiso de su destino (`CLIENTS_READ`, `DOCUMENT_CONFIG_ADMIN`, `WORKS_WRITE`, `GENERATION_READ`). |
  | `/clientes`, `/clientes/:id` | `CLIENTS_READ` | Alta/edición requiere `CLIENTS_WRITE` (`/clientes/nuevo`); enlace de paquetes en ficha requiere `DOCUMENT_CONFIG_ADMIN`; botón *Paquetes* en tabla requiere `DOCUMENT_CONFIG_ADMIN`. |
  | `/obras` | `WORKS_READ` | *Registrar obra* y *Editar* (`/obras/nueva`, `/obras/:id/editar`) requieren `WORKS_WRITE`; *Exportar* requiere `GENERATION_READ`. El acordeón consulta `/reference-fields` solo si posee `DOCUMENT_CONFIG_ADMIN` (sin ese permiso rotula `additionalValues` con su clave legible sin provocar `403`). |
  | `/paquetes` | `DOCUMENT_CONFIG_ADMIN` | Selector *Enlazar cliente* requiere además `CLIENTS_READ`. |
  | `/catalogo`, `/catalogo/nuevo`, `/catalogo/:id/editar` | `DOCUMENT_CONFIG_ADMIN` | Administración completa del catálogo referencial. |
  | `/obras/:id/generacion`, `/obras/:id/previsualizacion` | `GENERATION_READ` y `WORKS_READ` | *Guardar borrador*, *Cancelar*, cambio de paquete/plantillas y refresco requieren `GENERATION_DRAFT_WRITE`; *Confirmar* requiere `GENERATION_CONFIRM`; descargas `.docx`/`.zip` requieren `GENERATED_DOCUMENT_DOWNLOAD`; *Completar en registro* requiere `WORKS_WRITE` (o `CLIENTS_WRITE` si el campo es `CLIENT`). |
  | `/historial` | `GENERATION_READ` y `WORKS_READ` | Visor PNG (`output-preview`) usa `GENERATION_READ` y `WORKS_READ` (accesible a `Practicante`); descargas `.docx`/`.zip` requieren `GENERATED_DOCUMENT_DOWNLOAD`. |
  | `/configuraciones` | `WORKS_WRITE` o `CLIENTS_WRITE` | Tarjeta de baja de obra requiere `WORKS_WRITE`; tarjeta de baja de cliente requiere `CLIENTS_WRITE`. |

- **Fuera de alcance:** Retiro de `brica-client`; permisos nuevos o aprobaciones; pantallas de Extracción/OCR (`Spec 002`), Presupuestos y Contratos; sustituciones justificadas (`Spec 003 D-007`); gestor independiente de borradores; plantillas `.xlsx`; *Recordar contraseña* y *Mantener sesión iniciada*; empaquetado nativo (Electron/Tauri); tema oscuro y diseño móvil; CI/CD o despliegue productivo.

## 2. Decisiones vigentes y reglas de estado

| Caso | Regla a implementar |
|---|---|
| **Archivo fuente `.docx` y previsualización** | En `Paquetes`, el botón de archivo fuente descarga una copia de trabajo `.docx` (o *Guardar como* vía File System Access API en Chromium/Edge, con fallback a descarga estándar) para editar en Word y subir como nueva versión; nunca se expone ni modifica el disco del servidor (`SHA-256` inmutable). En `Previsualización` (compilado) e `Historial` (definitivo) se usa `LibreOfficeDocumentPreviewer` (PNG por página, instalando `libreoffice-writer`, `fonts-liberation`, `fonts-dejavu-core` y `fontconfig` en `Dockerfile`, con `ENV HOME=/tmp` para `USER 10001:10001`). |
| **Bajas en `Configuraciones`** | Son **bajas lógicas** (`deleted_at`) en dos pasos con aviso explícito de que se conserva el historial; no existe borrado físico. `DELETE /api/v1/clients/{id}` envía `If-Match` (`client.revision`). Al dar de baja un cliente se preserva la relación histórica de sus obras (`WorkResponse.clientDeleted = true`): dichas obras siguen visibles en `/obras` con insignia *"Cliente dado de baja"* y con *Exportar* y carga de adjuntos deshabilitados para evitar `404`. |
| **Obra: número, campos, IVA y `Doc. pendiente`** | Se muestra el número de obra registrada (`id`, sin `EXP-YYYY-NNN`), los 9 campos técnicos de Stitch, un bloque plegable discreto *"Campos documentales opcionales"* (`Monto antes de IVA`, `Fecha de terminación real` y `Denominación documental de la obra`, preservando siempre valores previos al editar para no sobrescribir con `null`) y un bloque dinámico *"Campos adicionales"* al final del Paso 3 cuando existan campos personalizados (`work.additionalValues`). `IVA` corresponde al **16% en MXN**: se almacena como monto numérico exacto `BigDecimal` en `Work.taxAmount`, se sugiere automáticamente al `16%` del `Monto contratado` (editable) en Paso 3, se muestra en el acordeón de `Obras` con su tasa efectiva si `contractedAmount > 0` (`16% ($77,600.00)` o el porcentaje resultante si fue editado; solo `$77,600.00` si no hay monto contratado) y en `.docx` mantiene la presentación vigente de `AmountPresentation` sobre el `BigDecimal` almacenado en `Work.taxAmount`. `Doc. pendiente` se activa cuando la obra no tiene ningún adjunto activo de tipo `CONTRACT` ni `BASE_BUDGET`. Se conserva `WorkStatus.CANCELLED` en backend (mostrando insignia `Cancelada` y preservándolo al editar obras que ya lo tengan). |
| **Asistente `Registrar obra` (5 pasos) y adjuntos** | En alta nueva (`/obras/nueva`), la obra **no se crea en Paso 1** (evita registros fantasma): el avance textual se guarda en `localStorage`/`sessionStorage` y los objetos `File` del Paso 2 se mantienen en memoria hasta el Paso 5. Si el usuario recarga antes del Paso 5, se restauran los textos y se avisa que debe volver a adjuntar los archivos. Paso 2 filtra en cliente por `accept` (`.pdf,.docx` para contrato; `.xlsx,.xls,.pdf` para presupuesto) manteniendo en servidor la validación existente de `AttachmentFormat`. Al confirmar en Paso 5 se ejecuta en orden `POST /works` (que devuelve cabecera `ETag`) → `PUT /works/{id}/information` (`If-Match`) → `POST /works/{id}/attachments` (guardando el `workId` ya creado para reintentar solo pasos fallidos tras obtener el `ETag` vigente con `GET /works/{id}/information`, sin duplicar la obra). Si el cliente del Paso 1 tiene `0` paquetes listos, Paso 5 permite guardar la obra y volver a `/obras` con aviso en lugar de bloquear el alta. En edición (`/obras/:id/editar`), `Cliente*` es de solo lectura, Paso 2 opera directo sobre `/works/{id}/attachments`, el guardado envía `If-Match` y se admiten `?step=3&returnTo=...` para regresar al origen (p.ej. `/obras/:id/generacion` o `/obras`). |
| **Cliente: contactos, nombre y modos** | Sin `CIF`/`NIF`. Contactos opcionales (`0+`; cada fila añadida valida nombre, teléfono y correo no vacíos y formato de correo válido en cliente y servidor). La razón social admite puntos y comas (ej. `"S.A. de C.V."`) tanto en `InputRules` como en `@Pattern` de requests. En `/clientes`, clic en el chevron o la fila expande/contrae el acordeón; clic en el **nombre del cliente** (enlace) abre `Ficha de cliente` en modo visualización (con botón *Editar*); clic en *Editar* entra directo en edición. `Ficha de cliente` incluye bloque plegable discreto para `Denominación documental del cliente` (`client.documentName`, preservando su valor) y persiste enlaces M:N de paquetes de forma atómica al guardar (`linkedPackageIds?` en `POST`/`PUT /clients`). `ClientRevision.etag` y `Client.revision` reflejan cambios en contactos para detección fiable de `412`. |
| **Paquetes, plantillas y versiones** | Relación M:N Cliente ↔ Paquete (`document_package_clients`) + campo `pinned` (ordenados primero). Unicidad global por nombre de paquete activo no ligado a obra (`work_id IS NULL`) y unicidad global de nombre de plantilla heredada de `V27` (las plantillas creadas dentro de paquetes M:N nacen con `client_id = NULL, work_id = NULL`, permitiéndose incluso cuando el paquete tiene `0` clientes). Los paquetes creados desde `/paquetes` se crean como `CONFIRMED` y `PackageReadiness` recalcula `ready` automáticamente (`≥ 1` plantilla `CURRENT` activa y todas con versión vigente disponible); se conservan `DRAFT` (`confirm: false`) y `POST /{id}/confirmation` por compatibilidad con `brica-client`. Nombres admiten espacios y acentos; vigencia binaria `Vigente / No vigente`. Alta de versión `.docx` en **un solo paso** (`versions/direct`, devolviendo `diagnostics[]` en `400` si hay marcadores inválidos/desconocidos); editar una versión existente solo permite renombrarla (sin cambiar su `.docx` inmutable) y la UI muestra `registeredAt` de la última versión disponible. Se permite dar de baja lógica el último paquete o versión mostrando estado vacío guiado. |
| **Ciclo de vida de borrador en `Generación` y `Previsualización`** | 1) Al abrir `/obras/:id/generacion`, se carga el último borrador activo (`DRAFT`/`ERROR`) de la obra si existe; si no, muestra selección y conflictos con `POST /works/{id}/document-selection/resolve` sin persistir aún (o estado vacío guiado si el cliente no tiene paquetes listos). 2) El borrador en servidor (`POST /works/{id}/generations` con `creationKey`) se crea al pulsar *Guardar borrador*, *Previsualizar* o *Confirmar*. 3) Si ya hay borrador activo y el usuario cambia de paquete o de plantillas, el anterior se descarta (`DELETE` con `If-Match`) y se crea uno nuevo con nueva `creationKey`. 4) `/obras/:id/previsualizacion` acepta `?generationId=...` y ante recarga sin parámetro resuelve el borrador activo de la obra (o redirige a `/obras/:id/generacion`). 5) Se mantiene `D-004b` (cualquier faltante/inválido bloquea confirmar); además `preview`/`downloadDraft` rechazan con `409 GENERATION_VALUES_INVALID` si hay campos `INVALID` (mostrando aviso con acceso a corregir). *Completar en registro* enruta según el origen del campo (`WORK`/`ADDITIONAL` → `/obras/:id/editar?step=3&returnTo=/obras/:id/generacion`; `CLIENT` → `/clientes/:clientId?modo=editar&returnTo=/obras/:id/generacion`) y al volver con borrador activo, si `GET .../review` indica cambios, se ejecuta `PUT .../review` (`refreshSource: true`) automáticamente mostrando aviso. |
| **Catálogo documental** | 5 tipos (`Texto`, `Fecha`, `Importe (MXN)`, `Número`, `Correo`), etiqueta visible editable (hasta `150` caracteres) y descripción. `NUMBER` valida `BigDecimal` y presenta `stripTrailingZeros().toPlainString()`; `EMAIL` valida longitud `≤ 255`, sin espacios/control y formato `^[^@\s]+@[^@\s]+\.[^@\s]+$`. La UI normaliza a `{{MAYUSCULAS_GUION_BAJO}}` y envía la clave limpia sin llaves (`[A-Z0-9_]{1,50}`). En edición (`/catalogo/:id/editar`), `key` y `type` son de solo lectura (`updatable = false`). Los campos predefinidos (`WORK`/`CLIENT`) no pueden eliminarse (`409`). |
| **Estado servidor, paginación, CSRF y concurrencia** | TanStack Query centraliza caché e invalidación entre vistas (sin race conditions en `StrictMode`). Los listados mantienen respuesta como arreglo JSON (`List<T>`) por compatibilidad con `brica-client` y añaden la cabecera HTTP **`X-Total-Count`** para paginación real y contadores con `>50` registros; los selectores que superen una página buscan en servidor vía `?q=`. Al recargar la app (`F5`) con sesión activa, `serverSession.tsx` llama a `GET /api/v1/auth/csrf` tras validar `GET /api/v1/auth/session` para hidratar el token CSRF en memoria (también requerido para `POST /api/v1/auth/logout`). Concurrencia optimista con `ETag`/`If-Match` (`412`/`428`) conservando captura; *in-flight lock* en mutaciones. Límites alineados a `10 MiB` (`brica.documents.max-bytes: 10485760`), `80 MiB` descomprimido (`brica.documents.max-expanded-bytes: 83886080`) y `20` archivos / `50 MiB` (`.zip`). |

## 3. Comportamiento por pantalla (13 vistas)

1. **Inicio de sesión (`/login`):** Usuario y contraseña obligatorios con *Mostrar / Ocultar contraseña*; ejecuta `GET /api/v1/auth/csrf` → `POST /api/v1/auth/login` (`x-www-form-urlencoded`) → rotación CSRF (`GET /api/v1/auth/csrf`); redirige a `/inicio` o destino previo. Al recargar con sesión vigente hidrata CSRF tras `GET /api/v1/auth/session`; en `401` limpia sesión y vuelve a `/login`; al cerrar sesión envía CSRF en `POST /api/v1/auth/logout`.
2. **Inicio (`/inicio`):** Cabecera con CTA *Registrar obra* y 4 tarjetas numeradas hacia `/clientes`, `/paquetes`, `/obras/nueva` y `/historial` (visibles/habilitadas según permisos de `AccountAccess`).
3. **Obras (`/obras`):** Buscador (nombre de obra, nombre de cliente o número de obra `id`), filtro por cliente (con búsqueda en servidor si hay `>50` clientes) y *Limpiar filtros*; filas `42px` con `clientName`, insignias `Doc. pendiente`, `Cancelada` (si `CANCELLED`) o `Cliente dado de baja` (si `clientDeleted`, deshabilitando *Exportar*); acordeón solo lectura cargado bajo demanda (`GET /works/{id}/information`) con los 9 campos técnicos (IVA con porcentaje efectivo y MXN, p.ej. `16% ($77,600.00)`, y adicionales capturados); acciones *Editar* (`/obras/:id/editar`) y *Exportar* (`/obras/:id/generacion`); paginación real con `X-Total-Count`, contador y estado vacío.
4. **Clientes (`/clientes`):** Buscador en servidor (nombre o representante legal), contador vía `X-Total-Count`, *Registrar cliente*, acordeón expandible al pulsar chevron o fila mostrando *Obras registradas* (`GET /works?clientId=`) y *Medios de contacto*; clic en el **nombre del cliente** abre `Ficha de cliente` en modo visualización; botones *Editar* (entra en modo edición) y *Paquetes* (si tiene `DOCUMENT_CONFIG_ADMIN`); paginación real.
5. **Ficha de cliente (`/clientes/nuevo`, `/clientes/:id`):** Alternancia entre modo visualización (candado + *Editar*) y edición; datos generales (`Nombre*`, `Representante legal*`), bloque plegable opcional para `Denominación documental`, listado solo lectura de obras, contactos dinámicos opcionales (`0+`), visualización de paquetes enlazados (`linkedPackages` sin requerir `DOCUMENT_CONFIG_ADMIN`), enlace/desenlace M:N atómico al guardar (`linkedPackageIds`, requiere `DOCUMENT_CONFIG_ADMIN`), guardado con `If-Match` y soporte `?returnTo=` al volver de *Completar en registro*.
6. **Paquetes (`/paquetes`):** Maestro-detalle. Izquierda: contador (`X-Total-Count`), alta/edición inline (creando paquetes `CONFIRMED` con disponibilidad recalculada automáticamente), fijado (`push_pin`) al inicio, baja lógica y acordeón de plantillas (`Vigente / No vigente`). Derecha: barra de *Clientes enlazados* (chips M:N con selector buscable si hay `>50` clientes), selector de versiones (`+`, renombrar sin re-subir `.docx`, baja lógica hasta estado vacío), formulario inline de nueva versión `.docx` en 1 paso (mostrando errores de `diagnostics[]` si se rechaza) y panel con metadatos (`registeredAt`), marcadores `{{CLAVE}}` detectados y botón para descargar copia local / *Guardar como* del `.docx` fuente.
7. **Registrar / Editar obra (`/obras/nueva`, `/obras/:id/editar`):** *Stepper* horizontal + acordeón vertical sincronizados en 5 pasos con resúmenes y *Cambiar*:
   - *Paso 1:* `Nombre de la obra*`, `Cliente*` (solo lectura en edición; selector buscable si hay `>50` clientes).
   - *Paso 2:* Adjuntos de contrato (`.pdf`/`.docx`) y presupuesto (`.xlsx`/`.xls`/`.pdf`), máximo `10 MiB` (deshabilitado si `clientDeleted`).
   - *Paso 3:* 9 campos (`Ubicación`, `Número de contrato`, `Contratista`, `Estado` preservando `CANCELLED` si aplica, `Monto contratado`, `IVA` al `16%` en MXN sugerido automáticamente y editable, `Fecha de inicio`, `Fecha de terminación`, `Descripción`) + bloque plegable *"Campos documentales opcionales"* (`Monto antes de IVA`, `Fecha de terminación real`, `Denominación documental de la obra`) + bloque dinámico *"Campos adicionales"* si existen en catálogo.
   - *Paso 4:* Tarjetas radio de paquetes listos enlazados al cliente del Paso 1 (o aviso guiado si tiene `0` paquetes listos).
   - *Paso 5:* Guardado (`POST /works` con `ETag` → `PUT /works/{id}/information` → adjuntos en alta; `If-Match` en edición) y navegación a `/obras/:id/generacion?packageId=...` (o a `returnTo` / `/obras` si no hay paquetes listos o viene de edición).
8. **Generación documental (`/obras/:id/generacion`):** Selección múltiple de plantillas `.docx` (con `0` bloquea *Previsualizar* y *Confirmar*; estado vacío si el cliente no tiene paquetes listos), cambio de paquete antes de confirmar, carrusel *Errores detectados* (`Error X de N`) con *Completar en registro* enrutado según `origin` (`WORK`/`ADDITIONAL` vs `CLIENT`) y refresco automático al volver, panel verde sin conflictos, manejo de `409` en *Previsualizar* ante campos `INVALID`, acciones *Cancelar*, *Previsualizar*, *Guardar borrador*, *Confirmar* y descargas (`.docx` borrador/definitivo y `.zip`).
9. **Historial (`/historial`):** Maestro-detalle estrictamente `Solo lectura` (`lock`), listado global paginado (`X-Total-Count`) de generaciones `FINALIZED` (cada entrada muestra paquete, obra, fecha `confirmedAt` y sus documentos emitidos con su versión inmutable según `UNIQUE(generation_id, template_id)`), filtro/toggle para incluir obras dadas de baja lógica, visor PNG en solo lectura (`output-preview`) y descarga individual (`.docx`) o múltiple (`.zip`) según `GENERATED_DOCUMENT_DOWNLOAD`.
10. **Previsualización documental (`/obras/:id/previsualizacion`):** Cabecera con número de obra y *Listo para generar*; carrusel de pestañas desplazable (deseleccionable a estado vacío); visor PNG renderizado por servidor del documento **compilado con los valores de la obra** y botón de descarga de borrador marcado (`GENERATED_DOCUMENT_DOWNLOAD`).
11. **Catálogo documental (`/catalogo`):** Buscador en servidor por `{{CLAVE}}`, etiqueta o descripción, contador (`X-Total-Count`), tabla de 4 columnas, baja solo para campos adicionales (predefinidos `WORK`/`CLIENT` protegidos), paginación real y estado vacío.
12. **Crear / Editar campo referencial (`/catalogo/nuevo`, `/catalogo/:id/editar`):** Carga por `GET /api/v1/reference-fields/{id}` en edición; clave normalizada a `{{CLAVE}}` y tipo (`Texto`, `Fecha`, `Importe (MXN)`, `Número`, `Correo`) — ambos de solo lectura en edición —, etiqueta visible (hasta `150` caracteres) y descripción editables, con confirmación y enlace *Ver catálogo*.
13. **Configuraciones (`/configuraciones`):** Banner descartable y dos tarjetas de baja lógica (*Obra* y *Cliente*, según permisos) con selector buscable si hay `>50` registros, resumen (sin `CIF`/`NIF`, usando `clientName`, `updatedAt`, `status` en obra y `workCount`/`linkedPackageIds.length` en cliente), confirmación explícita en dos pasos (`If-Match` al dar de baja cliente) y estado vacío.

## 4. Ajustes acotados en `brica-server`, Flyway `V28` y contratos API exactos

> **Regla crítica de serialización Jackson:** `brica-server` tiene `fail-on-unknown-properties: true` (React debe enviar exactamente los campos declarados). En `brica-client` (JavaFX), añadir `.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false)` en `ClientsApiClient`, `WorksApiClient`, `DocumentsApiClient` y `GenerationApiClient` para que las ampliaciones de DTOs no rompan el cliente JavaFX durante la transición. Los listados siguen devolviendo arreglos JSON (`List<T>`) con total en la cabecera HTTP **`X-Total-Count`**.

### Migración `V28__react_ui_domain_alignment.sql` (sin editar `V1`–`V27`; válida en BD vacía y desde `V27`)

- `client_contacts` (`id_contact BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY`, `client_id BIGINT NOT NULL REFERENCES cliente(id_cliente)`, `name VARCHAR(150) NOT NULL`, `phone VARCHAR(50) NOT NULL`, `email VARCHAR(255) NOT NULL`) + índice `idx_client_contacts_client(client_id)`.
- `works.updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`).
- `document_package_clients` (`package_id BIGINT NOT NULL REFERENCES document_packages(id_package)`, `client_id BIGINT NOT NULL REFERENCES cliente(id_cliente)`, `PRIMARY KEY (package_id, client_id)`) con *backfill* desde `document_packages.client_id WHERE client_id IS NOT NULL`; `document_packages.pinned` (`BOOLEAN NOT NULL DEFAULT FALSE`); bloque `DO $$` para retirar el `CHECK` anónimo de `V7` (que exigía `client_id IS NOT NULL` al confirmar) reemplazándolo por `ck_package_confirmed_name CHECK (state <> 'CONFIRMED' OR (name IS NOT NULL AND length(btrim(name)) > 0))`; verificación explícita de nombres duplicados activos con `work_id IS NULL` (estilo `V21`) y reemplazo de `uq_package_client_name` por `uq_package_active_name ON document_packages(name) WHERE work_id IS NULL AND deleted_at IS NULL`.
- `document_templates.document_type` con default `'GENERAL'`.
- `reference_fields`: `description TEXT`, `visible_name VARCHAR(150)` y `ck_reference_fields_source` ampliado a `NUMBER` y `EMAIL` en `origin = 'ADDITIONAL'`.

### Contratos API nuevos / ampliados (reutilizando permisos existentes)

| Módulo | Operación / DTO | Contrato exacto |
|---|---|---|
| **Clientes** | `GET /api/v1/clients?page=&size=&q=` (`X-Total-Count`) · `POST` · `PUT /{id}` (`If-Match`) · `DELETE /{id}` (`If-Match`) | Request añade `contacts?: [{ id?, name, phone, email }]` y `linkedPackageIds?: Long[]` (si viene presente sincroniza M:N atómicamente exigiendo `DOCUMENT_CONFIG_ADMIN`; si se omite conserva enlaces). `ClientResponse` añade `contacts`, `workCount`, `linkedPackageIds`, `linkedPackages: [{ id, name, ready, activeTemplateCount }]`. `InputRules.validClientName` y `@Pattern` en `RegisterClientRequest`/`UpdateClientRequest` admiten `.` y `,`. `ClientRevision.etag` + `Client.revision` incluyen contactos. `?q=` filtra por `nombre` y `representante_legal`. |
| **Obras** | `GET /api/v1/works?page=&size=&q=&clientId=&includeDeleted=` (`X-Total-Count`) · `POST /api/v1/works` (`ETag`) | `POST /works` devuelve cabecera HTTP `ETag`. `WorkResponse` añade `clientName`, `clientDeleted`, `status`, `updatedAt`, `hasPendingDocs` (calculado sin N+1 desde `work_attachments` activos). `taxAmount` conserva monto MXN (`BigDecimal`). `?q=` filtra por `works.name`, `cliente.nombre` o `id_work` exacto si es numérico. |
| **Paquetes** | `GET /api/v1/document-packages?page=&size=&clientId=&workId=&q=` (`X-Total-Count`) · `POST`/`PUT` · `PUT /{id}/pin` · `PUT /{id}/clients` | `PackageView` añade `pinned`, `linkedClientIds` (conserva `clientId` sincronizado por compatibilidad). `PUT /{id}/pin` recibe `{ pinned }` (`If-Match`); `PUT /{id}/clients` recibe `{ clientIds }` (`If-Match`, protegiendo paquetes con `workId != null` con `409`). Plantillas de paquetes M:N (`workId == null`) se crean con `clientId = null, workId = null` (incluso con `0` clientes); `PackageReadiness` recalcula `ready` automáticamente en paquetes `CONFIRMED`; `DocumentSelectionService` valida membresía en `document_package_clients` y unicidad por `templateId`. |
| **Plantillas y Versiones** | `POST /api/v1/document-templates/{id}/versions/direct` | Multipart `file` (`.docx` ≤ `10 MiB`), `name`, `confirmationId` (UUID); ejecuta `brica_docx.py` en 1 paso y devuelve `VersionView` con `registeredAt` (de `DocumentFile.getRegisteredAt()`) y `fields[]`. Si hay marcadores inválidos/desconocidos responde `400 ProblemDetail` (`INVALID_TEMPLATE`) con `diagnostics[]`. `documentType` opcional sin `@NotBlank` (default `'GENERAL'`); nombres con espacios/acentos en `InputRules.validName`. |
| **Catálogo** | `GET /api/v1/reference-fields?page=&size=&q=` (`X-Total-Count`) · `GET /{id}` · `POST` · `PUT /{id}` · `DELETE /{id}` | `FieldResponse` añade `description`, `systemDefined`. Nuevo `GET /{id}` para recargas de edición. `POST` admite `additionalType` en `TEXT|DATE|AMOUNT|NUMBER|EMAIL` + `visibleName?` (≤ `150`) + `description?`. `PUT /{id}` actualiza `{ visibleName, description? }` (≤ `150`). `DELETE /{id}` rechaza campos `WORK`/`CLIENT` (`409`). `ReferenceValue` y `GenerationService.validFor` soportan `NUMBER` y `EMAIL`. |
| **Generación e Historial** | `GET /api/v1/generations?page=&size=&includeDeleted=` (`X-Total-Count`) · `GET /api/v1/works/{workId}/generations/{id}/documents/{documentId}/output-preview` | `GET /api/v1/generations` (`GENERATION_READ and WORKS_READ`) lista generaciones `FINALIZED` ordenadas por `confirmedAt DESC, id DESC` (`includeDeleted=false`: solo obras activas; `includeDeleted=true`: obras activas y dadas de baja), devolviendo `[{ id, workId, workName, workDeleted, packageId, packageName, state, confirmedAt, documents }]`. `output-preview` (`GENERATION_READ and WORKS_READ`) renderiza PNG desde `readOutput` inmutable (`{ documentId, pages: [{ pngBase64, width, height }] }`), funcionando también para obras dadas de baja lógica. |
| **SPA e Infra** | `SecurityConfiguration`, `SpaForwardController`, `application.yml`, `Dockerfile` | `SecurityConfiguration` mantiene `/api/v1/**` protegido y `.anyRequest().denyAll()`, permitiendo `GET` a `/`, `/index.html`, `/assets/**` y rutas SPA (y dispatch `FORWARD` a `/index.html`). `SpaForwardController` usa patrones compatibles con `PathPatternParser` (Spring Boot 4.1.1) para rutas SPA multi-segmento sin extensión ni prefijo `/api`. `application.yml`: `brica.documents.max-bytes: 10485760` y `max-expanded-bytes: 83886080`. `Dockerfile`: etapa `node`, `libreoffice-writer`, `fonts-liberation`, `fonts-dejavu-core`, `fontconfig` y `ENV HOME=/tmp`. |

## 5. Mapa de código (archivos y directorios a generar y modificar)

El cliente React (`brica-web/`) conserva la organización modular por responsabilidad y capas (`api/`, `application/`, `presentation/`) definida en `brica-client/README.md`. Para evitar dependencias circulares entre entregas frontend, la capa delgada `*/api/*` y las `queryKeys` centralizadas se entregan en el hito base (`Issue 03`) y cada módulo de negocio construye encima su capa `application/` y `presentation/`.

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
│   │   │   │   ├── apiClient.ts                    # Fetch mismo origen, CSRF rotado/hidratado, X-Total-Count, ETag/If-Match y 401
│   │   │   │   ├── queryClient.ts                  # Configuración TanStack Query y queryKeys centralizadas (5 dominios)
│   │   │   │   ├── serverSession.tsx               # Contexto de sesión (AccountAccess, hidratación CSRF en F5, login/logout)
│   │   │   │   ├── serverHealthClient.ts           # Consulta /api/v1/health para estado de conexión
│   │   │   │   └── apiProblem.ts                   # Parseo tipado de ProblemDetail (incluyendo diagnostics[]) y traducción de errores
│   │   │   ├── navigation/
│   │   │   │   └── ProtectedRoute.tsx              # Guardia de sesión y matriz Ruta ↔ Permiso en rutas privadas
│   │   │   └── ui/
│   │   │       ├── Button.tsx                      # Variantes primary, secondary, tertiary, destructive, icon, in-flight lock
│   │   │       ├── Card.tsx                        # Contenedores planos 1px (action, interactive, default)
│   │   │       ├── InputField.tsx                  # Texto, búsqueda, fecha, select/combobox buscable, textarea con aria-invalid/role="alert"
│   │   │       ├── DataTable.tsx                   # Tabla densa 42px con acordeón expandible, paginación X-Total-Count y estado vacío
│   │   │       ├── StatusBadge.tsx                 # Insignias semánticas (Vigente, Doc. pendiente, Cancelada, Cliente dado de baja, Confirmado, Solo lectura)
│   │   │       ├── FeedbackBanner.tsx              # Banners info, success, warning, danger descartables
│   │   │       ├── InlineConfirmBox.tsx            # Confirmación en dos pasos para bajas lógicas
│   │   │       └── DocumentPreviewCanvas.tsx       # Visor PNG por página (Previsualización e Historial)
│   │   │
│   │   ├── shell/                                  # Marco principal, navegación lateral e inicio
│   │   │   └── presentation/
│   │   │       ├── AppShell.tsx                    # Sidebar 220px, 7 rutas filtradas por permisos, salud servidor y logout con CSRF
│   │   │       └── HomePage.tsx                    # Pantalla 02: Inicio (CTA Registrar obra y guía 4 pasos filtrados por permiso)
│   │   │
│   │   ├── auth/                                   # Experiencia de inicio y cierre de sesión
│   │   │   ├── api/
│   │   │   │   └── authApi.ts                      # CSRF, login form-urlencoded, session y logout
│   │   │   └── presentation/
│   │   │       └── LoginPage.tsx                   # Pantalla 01: Inicio de sesión
│   │   │
│   │   ├── clients/                                # Administración de clientes, contactos opcionales y paquetes M:N
│   │   │   ├── api/
│   │   │   │   ├── clientsApi.ts                   # CRUD clientes, contactos, linkedPackageIds, X-Total-Count e If-Match
│   │   │   │   └── clientDtos.ts                   # Tipos de cliente, contacto y resumen linkedPackages
│   │   │   └── presentation/
│   │   │       ├── ClientsPage.tsx                 # Pantalla 04: Directorio expandible (chevron/fila) + clic nombre a ficha
│   │   │       └── ClientDetailPage.tsx            # Pantalla 05: Ficha (Visualización/Edición, contactos 0+, documentName opcional, paquetes M:N)
│   │   │
│   │   ├── works/                                  # Consulta, registro y edición guiada de obras
│   │   │   ├── api/
│   │   │   │   ├── worksApi.ts                     # CRUD obras (POST con ETag), /information, adjuntos, X-Total-Count e If-Match
│   │   │   │   └── workDtos.ts                     # Tipos de obra (clientName, clientDeleted, CANCELLED), adjuntos y additionalValues
│   │   │   ├── application/
│   │   │   │   └── useWorkWizardDraft.ts           # Borrador local textual + archivos en memoria + guardado atómico Paso 5
│   │   │   └── presentation/
│   │   │       ├── WorksPage.tsx                   # Pantalla 03: Listado, filtros, Doc. pendiente, clientDeleted y acordeón lazy-fetch
│   │   │       └── WorkWizardPage.tsx              # Pantalla 07: Asistente 5 pasos (alta/edición + IVA 16% + Campos documentales opcionales + adicionales)
│   │   │
│   │   ├── documents/                              # Paquetes, plantillas, versiones .docx y catálogo referencial
│   │   │   ├── api/
│   │   │   │   ├── packagesApi.ts                  # Paquetes M:N, pinned, plantillas, versiones .docx 1 paso y X-Total-Count
│   │   │   │   ├── referenceFieldsApi.ts           # Catálogo de campos (GET /{id}, 5 tipos, descripción, etiqueta, X-Total-Count)
│   │   │   │   └── documentDtos.ts                 # Tipos de paquete, plantilla, versión (registeredAt) y campo
│   │   │   └── presentation/
│   │   │       ├── PackagesPage.tsx                # Pantalla 06: Maestro-detalle, chips M:N, versiones (renombrar sin archivo) y descarga fuente
│   │   │       ├── ReferenceCatalogPage.tsx        # Pantalla 11: Catálogo documental con búsqueda y protección sistema
│   │   │       └── ReferenceFieldFormPage.tsx      # Pantalla 12: Crear / Editar campo (key/type solo lectura en edición) con {{CLAVE}}
│   │   │
│   │   ├── generation/                             # Elaboración, previsualización compilada, descargas e historial
│   │   │   ├── api/
│   │   │   │   ├── generationApi.ts                # Iniciar, descartar, refrescar, previsualizar PNG, output-preview, confirmar, descargar e historial
│   │   │   │   └── generationDtos.ts               # Tipos de generación, errores, páginas PNG e historial global
│   │   │   ├── application/
│   │   │   │   └── useGenerationWorkflow.ts        # Máquina de estados: borrador activo, cambio de paquete/plantillas, 409 INVALID y refresco
│   │   │   └── presentation/
│   │   │       ├── GenerationPage.tsx              # Pantalla 08: Selección, carrusel de errores por origin, D-004b y descargas
│   │   │       ├── HistoryPage.tsx                 # Pantalla 09: Historial solo lectura (V23) + filtro obras dadas de baja + descargas
│   │   │       └── PreviewPage.tsx                 # Pantalla 10: Carrusel de pestañas y visor PNG compilado
│   │   │
│   │   ├── settings/                               # Bajas lógicas controladas
│   │   │   └── presentation/
│   │   │       └── SettingsPage.tsx                # Pantalla 13: Baja lógica en dos pasos de obras y clientes (If-Match)
│   │   │
│   │   └── shared/                                 # Solo utilidades compartidas entre múltiples módulos
│   │       ├── formatters.ts                       # Formato MXN ($485,000.00), IVA efectivo 16% y fechas es-MX (DD/MM/YYYY)
│   │       ├── referenceKey.ts                     # Normalización a MAYUSCULAS_GUION_BAJO / {{CLAVE}}
│   │       └── fileDownload.ts                     # Descarga estándar y File System Access API (Guardar como .docx)
│   ├── src/test/                                   # Pruebas unitarias y de componentes (Vitest + React Testing Library)
│   └── e2e/                                        # Pruebas E2E y accesibilidad (Playwright + axe-core)
│
└── brica-server/                                   # [MODIFICAR] Ajustes acotados sobre el servidor existente
    ├── Dockerfile                                  # [MODIFICAR] Etapa build Node (brica-web -> estáticos) + libreoffice-writer + fuentes + HOME=/tmp
    └── src/
        ├── main/
        │   ├── resources/
        │   │   ├── application.yml                 # [MODIFICAR] brica.documents.max-bytes: 10 MiB y max-expanded-bytes: 80 MiB
        │   │   └── db/migration/
        │   │       └── V28__react_ui_domain_alignment.sql # [NUEVO] Contactos, works.updated_at, M:N+pinned+checks, catálogo 5 tipos
        │   └── java/com/brica/
        │       ├── server/
        │       │   ├── web/
        │       │   │   └── SpaForwardController.java      # [NUEVO] Reenvío PathPatternParser de rutas SPA no-API hacia /index.html
        │       │   ├── security/infrastructure/
        │       │   │   └── SecurityConfiguration.java     # [MODIFICAR] Permitir GET estáticos/SPA y FORWARD en mismo origen
        │       │   └── shared/
        │       │       ├── error/api/ApiExceptionHandler.java        # [MODIFICAR] Exponer diagnostics[] en 400 INVALID_TEMPLATE
        │       │       └── validation/domain/InputRules.java         # [MODIFICAR] Razón social (.,) y nombres documentales con espacios/acentos
        │       ├── clients/
        │       │   ├── domain/{ClientContact,Client}.java            # [NUEVO/MODIFICAR] Entidad contacto + asociación + revision
        │       │   ├── api/{ClientController,ClientResponse,RegisterClientRequest,UpdateClientRequest}.java # [MODIFICAR] @Pattern, X-Total-Count, linkedPackageIds, linkedPackages
        │       │   ├── application/{ClientRevision,ListClientsService,RegisterClientService,UpdateClientService}.java # [MODIFICAR] Contactos en ETag y enlace M:N atómico
        │       │   └── infrastructure/{ClientRepository,JpaClientStore}.java # [MODIFICAR] Filtro ?q=, conteo total y relaciones sin N+1
        │       ├── works/
        │       │   ├── domain/Work.java                              # [MODIFICAR] updatedAt (@PreUpdate)
        │       │   ├── api/{WorkController,WorkResponse}.java        # [MODIFICAR] POST con ETag, X-Total-Count, q, clientId, clientName, clientDeleted, status, updatedAt, hasPendingDocs
        │       │   ├── application/{ListWorksService,WorkAttachmentService}.java # [MODIFICAR] Filtros, consulta sin N+1 de adjuntos y actualización de updatedAt
        │       │   └── infrastructure/{WorkRepository,JpaWorkStore}.java # [MODIFICAR] Consultas filtradas y conteo total
        │       ├── documents/
        │       │   ├── domain/{DocumentFile,DocumentPackage,DocumentTemplate,ReferenceDataType,ReferenceField,ReferenceValue}.java # [MODIFICAR]
        │       │   ├── api/{DocumentPackageController,TemplateController,ReferenceFieldController}.java # [MODIFICAR] X-Total-Count, GET /{id}, @Size(150), sin @NotBlank en documentType
        │       │   ├── application/{DocumentPackageService,DocumentSelectionService,ListReferenceFieldsService,PackageReadiness,RegisterReferenceFieldService,RegisterTemplateVersionService,TemplateManagementService,UpdateReferenceFieldService}.java # [MODIFICAR]
        │       │   └── infrastructure/{JpaDocumentConfigurationStore,ReferenceFieldRepository,JpaReferenceFieldStore}.java # [MODIFICAR] Consultas M:N, pinned y ?q= con conteo
        │       └── generation/
        │           ├── api/{DocumentGenerationController,GenerationHistoryController}.java # [MODIFICAR/NUEVO] GET /api/v1/generations + output-preview
        │           ├── application/GenerationService.java            # [MODIFICAR] Historial global (FINALIZED/includeDeleted), output-preview, validFor NUMBER/EMAIL y refresco
        │           └── infrastructure/JpaGenerationStore.java        # [MODIFICAR] Consulta paginada global + conteo
        └── test/
            ├── resources/static/index.html         # [NUEVO] Recurso mínimo de prueba para validar forward SPA en MockMvc (Issue 03)
            └── java/com/brica/                     # [NUEVO/MODIFICAR] Integración V28 (vacía y desde V27), API, SPA, permisos y actualización de tests heredados
```

## 6. Criterios de aceptación por hitos de avance

Cada criterio marca un hito pequeño y medible de progreso real contrastable contra Stitch y el backend.

### Hito 1 — Base de backend, seguridad y marco SPA (`01` y `02`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-01** | Migración `V28` y compatibilidad | Flyway aplica `V28` sin errores sobre BD vacía y migrada desde `V27` (conservando `client_id` previo en `document_package_clients`, retirando el `CHECK` anónimo de `V7` y soportando `NUMBER`/`EMAIL` en `ReferenceValue`), y `brica-client` mantiene todas sus pruebas en verde tras el ajuste Jackson. |
| **CA-02** | Servido SPA, fallback y CSRF | `brica-server` sirve la SPA React en mismo origen sin CORS, recargar rutas profundas (`/obras/12/generacion`, `/catalogo/5/editar`) responde `/index.html` sin interceptar `/api/v1/**`, conserva `JSESSIONID` (`HttpOnly`, `SameSite=Strict`), rota CSRF en `/login`, hidrata CSRF tras recarga (`F5`), envía CSRF en `/logout` y redirige a `/login` ante sesión ausente o `401`. |
| **CA-03** | Acceso e `Inicio` (`01`–`02`) | `/login` valida campos, alterna *Mostrar / Ocultar contraseña* (sin *Recordar contraseña* ni *Mantener sesión iniciada*) y lleva a `/inicio` con el sidebar fijo de `220px` y las 4 tarjetas filtradas según permisos. |
| **CA-04** | Permisos y conexión | El sidebar, las rutas y los botones cumplen la matriz Ruta ↔ Permiso de `AccountAccess.permissions` (`Gerencial`/`Administrativo` ven los 7 módulos; `Practicante`/`Invitado` ven solo lo permitido y el servidor rechaza con `403`); el indicador refleja `/api/v1/health` sin perder formularios si cae a *Sin conexión*. |

### Hito 2 — Clientes y Ficha de cliente (`04` y `05`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-05** | Directorio `Clientes` (`04`) | `/clientes` filtra por nombre o representante legal (con búsqueda, paginación en servidor y contador `X-Total-Count`) y expande el acordeón al pulsar chevron o fila mostrando *Obras registradas* y *Medios de contacto*. |
| **CA-06** | Modos de `Ficha` (`05`) | Clic en el **nombre del cliente** abre `Ficha de cliente` en *Modo visualización* (bloqueado con botón *Editar*); clic en *Editar* entra directamente en *Modo edición activo*. |
| **CA-07** | Razón social, contactos y `If-Match` | `Ficha de cliente` admite puntos y comas (`"S.A. de C.V."`), guarda con `0` o `N` contactos válidos (señalando correos inválidos), incluye bloque plegable para `documentName` y ante `412` (incluyendo ediciones concurrentes solo de contactos) conserva la captura ofreciendo recargar. |
| **CA-08** | Enlace M:N desde cliente | `Ficha de cliente` muestra `linkedPackages` en modo visualización incluso sin `DOCUMENT_CONFIG_ADMIN`, y con permiso persiste vínculos/desvínculos M:N atómicamente en `POST`/`PUT /clients` invalidando caché al instante en `Paquetes` y Paso 4 de `Registrar obra`. |

### Hito 3 — Obras y Asistente de 5 pasos (`03` y `07`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-09** | Listado `Obras`, `Doc. pendiente` y estado cliente (`03`) | `/obras` busca por nombre/cliente/número de obra, filtra por cliente (con paginación real `X-Total-Count`), limpia filtros, muestra estado vacío sin coincidencias, marca `Doc. pendiente` únicamente cuando no hay contrato ni presupuesto activo, muestra `Cancelada` si `CANCELLED` y deshabilita *Exportar* si `clientDeleted`. |
| **CA-10** | Acordeón de obra | Expandir una fila carga bajo demanda (`GET /works/{id}/information`) y muestra los 9 campos técnicos en `es-MX`/MXN (`$485,000.00`, IVA con tasa efectiva p.ej. `16% ($77,600.00)`, `DD/MM/YYYY`, número `id` sin `EXP-YYYY-NNN`) y campos adicionales capturados (sin `403` para roles sin `DOCUMENT_CONFIG_ADMIN`); *Editar* y *Exportar* navegan sin abrir el acordeón. |
| **CA-11** | Asistente, borrador y recarga (`07`) | `/obras/nueva` sincroniza *stepper* y acordeón en 5 pasos con resúmenes y *Cambiar*; al recargar recupera textos del borrador local, avisa si deben re-seleccionarse archivos y al cancelar no crea obras fantasma en BD; en `/obras/:id/editar` `Cliente*` es de solo lectura. |
| **CA-12** | Adjuntos, IVA 16% y campos documentales/adicionales | Paso 2 filtra contrato (`.pdf`/`.docx`) y presupuesto (`.xlsx`/`.xls`/`.pdf`) hasta `10 MiB` (quitando `Doc. pendiente` al guardarse); Paso 3 valida fechas, sugiere IVA al `16%` del monto contratado, ofrece bloque plegable *"Campos documentales opcionales"* preservando siempre valores previos y despliega *"Campos adicionales"* solo cuando existen campos personalizados en catálogo. |
| **CA-13** | Paquetes del cliente y guardado/edición | Paso 4 muestra solo paquetes listos del cliente elegido (o aviso si tiene `0` paquetes listos); Paso 5 guarda usando `ETag` de `POST /works` en secuencia recuperable sin duplicar (`If-Match` en `/obras/:id/editar`) y abre `/obras/:id/generacion?packageId=...` (o `returnTo`/`/obras` si no hay paquetes listos o viene de edición). |

### Hito 4 — Paquetes, Versiones `.docx` y Catálogo documental (`06`, `11` y `12`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-14** | Fijado y chips M:N (`06`) | Fijar (`push_pin`) un paquete lo mueve y persiste al inicio; la barra *Clientes enlazados* añade y quita clientes sin duplicados (protegiendo paquetes legacy con `workId != null` mediante `409`). |
| **CA-15** | Plantillas, M:N y auto-disponibilidad | Alta/edición inline de paquetes (`CONFIRMED`) y plantillas (`clientId = null`, admitidas incluso con `0` clientes) acepta espacios y acentos, alterna `Vigente / No vigente` y recalcula `ready` automáticamente sin botón manual de confirmación, haciendo visibles las plantillas para todos los clientes enlazados. |
| **CA-16** | Versión `.docx` en 1 paso y fuente | Subir un `.docx` (≤ `10 MiB`) registra la versión en 1 paso mostrando marcadores `{{CLAVE}}` y `registeredAt` (o devuelve `400` con `diagnostics[]` sin registro parcial); editar una versión solo permite renombrarla sin cambiar el archivo; el botón de archivo fuente descarga / abre *Guardar como* sin alterar su `SHA-256` en servidor. |
| **CA-17** | Baja lógica a estado vacío | Dar de baja lógica el último paquete o la última versión conserva el registro histórico y muestra el estado vacío guiado en `/paquetes`. |
| **CA-18** | Catálogo documental (`11`) | `/catalogo` busca por `{{CLAVE}}`, etiqueta o descripción (con paginación y `X-Total-Count`), actualiza el contador y protege los campos predefinidos (`WORK`/`CLIENT`) contra eliminación (`409`). |
| **CA-19** | Alta/edición de campo (`12`) | `/catalogo/nuevo` y `/catalogo/:id/editar` (cargando con `GET /reference-fields/{id}` y bloqueando `key`/`type` como solo lectura en edición) normalizan la clave a `{{MAYUSCULAS_GUION_BAJO}}` (enviando sin llaves), guardan cualquiera de los 5 tipos (`Texto`, `Fecha`, `Importe (MXN)`, `Número`, `Correo`), etiqueta ≤ `150` y descripción, y rechazan duplicados. |

### Hito 5 — Generación, Previsualización, Historial y Configuraciones (`08`, `09`, `10` y `13`)

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-20** | Selección, cambio de paquete y bloqueo `D-004b` (`08`) | Con `0` plantillas seleccionadas se bloquean *Previsualizar* y *Confirmar* (y con `0` paquetes listos se muestra estado vacío guiado); cambiar paquete/plantillas con borrador previo lo reemplaza limpiamente; cualquier campo faltante o inválido se recorre en el carrusel (`Error X de N`) y bloquea *Confirmar generación*. |
| **CA-21** | Completar en registro y refresco | Pulsar *Completar en registro* abre `/obras/:id/editar?step=3&returnTo=...` (o `/clientes/:clientId?modo=editar&returnTo=...` si el origen es `CLIENT`); al corregir el dato y regresar se refresca automáticamente el borrador con aviso visible y se habilita *Confirmar* al desaparecer conflictos. |
| **CA-22** | Previsualización compilada y recarga (`10`) | `/obras/:id/previsualizacion` sobrevive a recargas resolviendo el borrador activo, navega pestañas en carrusel (con estado vacío al deseleccionar), renderiza las páginas PNG del documento compilado, maneja `409 GENERATION_VALUES_INVALID` ante campos inválidos y permite descargar el borrador marcado `BORRADOR`. |
| **CA-23** | Confirmación idempotente y descargas | *Confirmar generación* bloquea dobles clics (`creationKey`), no anuncia éxito si falla el renderizado/guardado, registra emisión inmutable y entrega `.docx` individual y `.zip` íntegro (sin parciales). |
| **CA-24** | Historial y bajas lógicas (`09`) | `/historial` lista globalmente emisiones `FINALIZED` con paginación `X-Total-Count` en `Solo lectura` (sin controles de edición/borrado), incluye filtro `includeDeleted` para obras dadas de baja lógica, visor PNG (`output-preview` accesible a `Practicante` y válido para obras dadas de baja) y descargas `.docx`/`.zip` condicionadas por `GENERATED_DOCUMENT_DOWNLOAD`. |
| **CA-25** | Configuraciones (`13`) | `/configuraciones` aplica baja lógica en dos pasos (con selectores buscables, tarjetas por permiso, resumen sin `CIF`/`NIF`, `If-Match` al eliminar cliente, aviso de conservación de historial y cancelación segura) a obras y clientes, ocultándolos de listados activos y mostrando estado vacío al agotarse. |

### Hito 6 — Paridad visual con Stitch, accesibilidad y Word

| ID | Hito | Criterio medible |
|---|---|---|
| **CA-26** | Paridad *Technical Dossier System* | Las 13 pantallas cumplen los tokens y referencia local de Stitch (`specs/004-react-desktop-ui/stitch/`) junto con los deltas funcionales aprobados en esta spec, fuentes locales, filas `42px` y formato `es-MX`/MXN, con `0` overflow horizontal en `1280×800` y `1280×1024`. |
| **CA-27** | Accesibilidad y teclado | Auditoría `axe-core` con `0` violaciones críticas/serias en las 13 rutas y operación completa solo con teclado (`Tab`, `Enter`, `Escape`, foco visible). |
| **CA-28** | Verificación real en Word | Un `.docx` descargado desde `Paquetes`, editado en Word y subido como nueva versión compila correctamente; borrador, definitivo y `.zip` abren en Word con todos los valores sustituidos (incluidos campos adicionales) y sin marcadores pendientes en definitivos. |

### Comprobaciones requeridas (ejecución manual; sin CI en GitHub Actions)

- **Automáticas:** `./mvnw test` y `./mvnw verify` (Testcontainers PostgreSQL 18 + `brica-client` intacto); `python3 -m unittest discover -s brica-server/src/test/python -v`; en `brica-web/` (con `BRICA_ALLOW_HTTP=true` en dev/E2E local): `tsc --noEmit`, linter, Vitest + RTL y Playwright + `axe-core`; `git diff --check`.
- **Manuales (Windows + Chromium/Edge + Word, datos sintéticos):** validación visual de las 13 vistas contra Stitch (`CA-26`), recorrido con teclado y roles `Administrativo`/`Practicante`/`Invitado` (`CA-04`, `CA-27`) y ciclo real en Word (`CA-28`).
