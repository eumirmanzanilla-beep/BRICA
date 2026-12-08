# Plan de implementación — Spec 004

**Funcionalidad:** Interfaz web de escritorio en React y ajustes acotados de backend
**Fecha:** 2026-12-08
**Estado:** Aprobado
**Spec:** [spec.md](spec.md) · **Referencia visual:** `stitch/` (`tokens.css`, `design/*.html`, `prototype/`)
**Rama base de integración:** `refactor/spec-004` (desde `main` en `f9f42bc`; `main` permanece intacto)
**Autorización / límites:** [spec.md](spec.md) y este plan están aprobados. La ejecución de cada rama, nuevas dependencias, migración `V28`, commits, push y PR requieren autorización del responsable.

## 1. Estrategia de ramas e integración

```text
main (intacto en f9f42bc)
 └── refactor/spec-004  (rama base temporal: spec.md + plan.md + stitch/)
      ├── feat/01-base-v28-schema-compat          ──► PR/merge a refactor/spec-004
      ├── feat/02-server-api-contracts            ──► PR/merge a refactor/spec-004
      ├── feat/03-web-shell-auth                  ──► PR/merge a refactor/spec-004
      ├── feat/04-web-clients                     ──► PR/merge a refactor/spec-004
      ├── feat/05-web-works                       ──► PR/merge a refactor/spec-004
      ├── feat/06-web-documents                   ──► PR/merge a refactor/spec-004
      ├── feat/07-web-generation-settings         ──► PR/merge a refactor/spec-004
      └── chore/08-infra-docker-e2e-qa            ──► PR/merge a refactor/spec-004
                                                         │
                                                         ▼ (solo tras validación completa y aprobación)
                                                        main
```

- **Regla de aislamiento:** Ningún trabajo se realiza ni se fusiona directamente en `main`. Toda rama atómica nace desde `refactor/spec-004` actualizado y se integra de vuelta a `refactor/spec-004` solo al pasar su verificación de salida.
- **Convención de ramas:** `feat/NN-área-resumen` para funcionalidad y `chore/NN-área-resumen` para infraestructura/QA, enlazadas al número de issue correspondiente.
- **Paralelismo seguro:** `01` y `02` son secuenciales; **Issue 03** (`feat/03-web-shell-auth`) integra el núcleo de `brica-web/` junto con `queryKeys` centralizados y los clientes HTTP/DTOs tipados (`*Api.ts`/`*Dtos.ts`) de los 5 dominios contra Issue 02 ya cerrado, eliminando dependencias circulares entre `04` (Clientes), `05` (Obras) y `06` (Paquetes/Catálogo) y permitiendo ejecutarlos en orden incremental o paralelo antes de `07` (Generación/Historial/Configuraciones).

## 2. Issues atómicos, alcance y criterios de salida

### Issue 01 — `[Base] Enmendar constitución (v1.1.0), añadir migración V28 y compatibilidad Jackson en brica-client`
- **Rama:** `feat/01-base-v28-schema-compat` · **Depende de:** base `refactor/spec-004`
- **Criterios de aceptación:** `CA-01`
- **Entregables (según mapa de [spec.md](spec.md#5-mapa-de-código-archivos-y-directorios-a-generar-y-modificar)):**
  - `docs/constitution.md`: enmienda `v1.1.0` (Principios II y V: React servido en mismo origen por `brica-server`, conservando `brica-client` temporalmente).
  - `brica-server/.../db/migration/V28__react_ui_domain_alignment.sql`: `client_contacts` (`NOT NULL` + `idx_client_contacts_client`), `works.updated_at`, `document_package_clients` (con *backfill* desde `document_packages.client_id`), `document_packages.pinned`, retirada segura (`DO $$`) del `CHECK` anónimo de `V7` + `ck_package_confirmed_name`, guarda de duplicados + `uq_package_active_name` (reemplazando `uq_package_client_name`), default `'GENERAL'` en `document_templates.document_type`, `reference_fields.description`, `visible_name VARCHAR(150)` y tipos `NUMBER`/`EMAIL` en `ck_reference_fields_source`.
  - `brica-server/.../domain/` y soporte mínimo compilable: ajustes de entidades JPA para validar con Hibernate `ddl-auto: validate` (`ClientContact`, `Client`, `Work` con `@PreUpdate`, `DocumentPackage`, `DocumentTemplate`, `DocumentFile.getRegisteredAt()`, `ReferenceDataType`, `ReferenceField` con límite `150`, `ReferenceValue` con validación/formato `NUMBER` y `EMAIL`, y `ClientRevision` incluyendo contactos) + actualización de `ReferenceFieldTest` (`150` caracteres) y pruebas de `ReferenceValue`.
  - `brica-client/.../api/*ApiClient.java`: configurar `FAIL_ON_UNKNOWN_PROPERTIES = false` en `ClientsApiClient`, `WorksApiClient`, `DocumentsApiClient` y `GenerationApiClient`.
- **Verificación de salida:** `./mvnw test` y pruebas Testcontainers de migración `V1`–`V28` sobre BD vacía y migrada desde `V27`; `brica-client` en verde; `git diff --check`.

### Issue 02 — `[Servidor] Exponer contratos API de Spec 004 para clientes, obras, paquetes, catálogo e historial global`
- **Rama:** `feat/02-server-api-contracts` · **Depende de:** Issue `01` integrado en `refactor/spec-004`
- **Criterios de aceptación (lado backend de):** `CA-05`, `CA-07`–`CA-09`, `CA-12`–`CA-16`, `CA-18`–`CA-21`, `CA-23`–`CA-25`
- **Entregables:**
  - `InputRules.java` + `@Pattern` en `RegisterClientRequest`/`UpdateClientRequest`: razón social con `.` y `,`; nombres de paquete/plantilla/versión con espacios y acentos.
  - Cabecera **`X-Total-Count`** en los 5 listados paginados (`GET /clients`, `/works`, `/document-packages`, `/reference-fields`, `/generations`), preservando arreglos JSON para `brica-client`.
  - `clients`: contactos opcionales (`0+`, validación de correo, incremento de `Client.revision` al editar hijos), enlace atómico opcional `linkedPackageIds?` en `POST`/`PUT` (exigiendo `DOCUMENT_CONFIG_ADMIN` cuando se envía), `ClientResponse` con `workCount`, `linkedPackageIds` y `linkedPackages`, búsqueda `?q=`, `If-Match` en `PUT` y `DELETE`.
  - `works`: `POST /works` devolviendo cabecera `ETag`; `WorkResponse` con `clientName`, `clientDeleted`, `status`, `updatedAt`, `hasPendingDocs` (consulta sin N+1 sobre `work_attachments` activos); actualización de `works.updated_at` al subir/eliminar adjuntos; filtros `?q=` (`works.name`, `cliente.nombre` o `id_work` numérico) y `?clientId=`.
  - `documents`: M:N `PUT /document-packages/{id}/clients` (protegiendo paquetes con `workId != null` con `409`), `PUT /{id}/pin`, plantillas de paquetes M:N con `clientId = null, workId = null` (permitiendo crearlas con `0` clientes), auto-recalculado de `ready` en `PackageReadiness` para paquetes `CONFIRMED`, `POST /document-templates/{id}/versions/direct` (registro `.docx` en 1 paso con `brica_docx.py`, `registeredAt` y `diagnostics[]` en `400 INVALID_TEMPLATE` vía `ApiExceptionHandler`), retirada de `@NotBlank` en `documentType`, selección múltiple en `DocumentSelectionService` por `document_package_clients` con unicidad por `templateId`, `GET /reference-fields/{id}`, `@Size(150)` en `ReferenceFieldController`, `PUT /reference-fields/{id}` (`visibleName` + `description`), protección `409` contra baja de campos `WORK`/`CLIENT` y búsqueda `?q=`.
  - `generation`: refactor de mapping / `GenerationHistoryController` con `GET /api/v1/generations?page=&size=&includeDeleted=` (solo `FINALIZED`, `includeDeleted=true` = activas + dadas de baja, `GENERATION_READ and WORKS_READ`), `GET /api/v1/works/{workId}/generations/{id}/documents/{documentId}/output-preview` (`GENERATION_READ and WORKS_READ`, PNG desde `readOutput` inmutable válido también con obra dada de baja), `GenerationService.validFor` para `NUMBER`/`EMAIL` y soporte de refresco de borrador.
  - `application.yml`: `brica.documents.max-bytes: 10485760` (`10 MiB`) y `brica.documents.max-expanded-bytes: 83886080` (`80 MiB`).
  - Actualización de pruebas backend heredadas impactadas por los nuevos contratos (`NameRulesTest`, `ClientValidationTest`, `ReferenceFieldServicesTest`, `DocumentConfigurationIntegrationTest`).
- **Verificación de salida:** `./mvnw verify` (Testcontainers + seguridad por roles `Gerencial`/`Practicante`/`Invitado` + `412`/`428`/`409`/`403` + `X-Total-Count`), `python3 -m unittest discover -s brica-server/src/test/python -v`, `brica-client` en verde y `git diff --check`.

### Issue 03 — `[Web] Inicializar brica-web, servido SPA en mismo origen, capa API tipada, login CSRF, permisos e Inicio`
- **Rama:** `feat/03-web-shell-auth` · **Depende de:** Issue `02` integrado en `refactor/spec-004`
- **Criterios de aceptación:** `CA-02`, `CA-03`, `CA-04`
- **Entregables:**
  - `brica-server`: `SpaForwardController.java` (patrones multi-segmento compatibles con `PathPatternParser` sin interceptar `/api/**` ni rutas con extensión) y ajuste de `SecurityConfiguration.java` para permitir `GET` de estáticos/SPA y dispatch `FORWARD` hacia `/index.html` manteniendo `/api/v1/**` protegido y `.anyRequest().denyAll()`; recurso de prueba `src/test/resources/static/index.html` para validar el fallback SPA en `MockMvc`.
  - `brica-web/` base: `package.json`, `vite.config.ts` (proxy `/api/v1` local), `tsconfig.json` (`strict: true`), `index.html`, `src/styles/tokens.css` (copiado de `stitch/tokens.css`), fuentes e iconos empaquetados localmente.
  - `brica-web/src/config/`, `core/http/` (`apiClient` con soporte `X-Total-Count` y `ETag`/`If-Match`, `queryClient` con `queryKeys` centralizados para los 5 dominios, `serverSession` con hidratación CSRF tras `F5` y en logout, `serverHealthClient`, `apiProblem` con parseo de `diagnostics[]`), `core/navigation/ProtectedRoute.tsx` (matriz oficial Ruta ↔ Permiso), primitivas `core/ui/` y `shared/` (`formatters`, `referenceKey`, `fileDownload`).
  - Capa delgada de clientes HTTP y DTOs tipados (`clients/api/`, `works/api/`, `documents/api/`, `generation/api/`) contra los contratos cerrados en Issue 02, habilitando implementación independiente de Issues `04`–`07` sin dependencias circulares.
  - Pantallas `01` (`LoginPage.tsx`) y `02` (`AppShell.tsx` + `HomePage.tsx`), filtrando menú y controles según `AccountAccess.permissions`.
- **Verificación de salida:** `./mvnw -pl brica-server test` (incluyendo test `MockMvc` de SPA fallback multi-segmento + `FORWARD` + CSRF + cookies + protección `/api/v1/**`), `npm run typecheck && npm run lint && npm test` (Vitest/RTL de login, recarga `F5` + CSRF, logout, `401`, `403`, `503`/salud y sidebar `220px`) y `git diff --check`.

### Issue 04 — `[Web] Implementar Clientes y Ficha de cliente (visualización/edición, contactos y paquetes M:N)`
- **Rama:** `feat/04-web-clients` · **Depende de:** Issue `03` integrado en `refactor/spec-004`
- **Criterios de aceptación:** `CA-05`, `CA-06`, `CA-07`, `CA-08`
- **Entregables:** `brica-web/src/clients/presentation/` (`ClientsPage.tsx`, `ClientDetailPage.tsx`) fieles a `stitch/design/Clientes___BRICA.html` y `Ficha_de_cliente__Visualizar___Editar____BRICA.html`, incluyendo clic en chevron/fila para acordeón vs. clic en nombre para abrir ficha en visualización, bloque plegable opcional de `documentName`, visualización de `linkedPackages` para roles sin `DOCUMENT_CONFIG_ADMIN`, enlace atómico `linkedPackageIds` al guardar, `?returnTo=` para retorno desde *Completar en registro* y paginación con `X-Total-Count`.
- **Verificación de salida:** Vitest + RTL cubriendo búsqueda paginada (`X-Total-Count`), acordeón vs. apertura en visualización/edición, razón social `"S.A. de C.V."`, `0` y `N` contactos, conflicto `If-Match` (`412`, incluidos contactos), enlaces M:N atómicos, vista sin `DOCUMENT_CONFIG_ADMIN` e invalidación de caché; `tsc --noEmit` y `git diff --check`.

### Issue 05 — `[Web] Implementar Obras y asistente Registrar/Editar obra de 5 pasos`
- **Rama:** `feat/05-web-works` · **Depende de:** Issue `03` integrado en `refactor/spec-004`
- **Criterios de aceptación:** `CA-09`, `CA-10`, `CA-11`, `CA-12`, `CA-13`
- **Entregables:** `brica-web/src/works/{application,presentation}/` (`useWorkWizardDraft.ts`, `WorksPage.tsx`, `WorkWizardPage.tsx`) fieles a `stitch/design/Obras___BRICA.html` y `Registrar_obra__Flujo_de_5_pasos____BRICA.html`, incluyendo paginación real (`X-Total-Count`), `Doc. pendiente`, `clientName`/`clientDeleted`, insignia `Cancelada`, lazy-fetch en acordeón de 9 campos + IVA efectivo MXN + adicionales (sin `403` para roles sin `DOCUMENT_CONFIG_ADMIN`), `Cliente*` solo lectura en edición, bloque plegable *"Campos documentales opcionales"* preservando valores previos, bloque dinámico *"Campos adicionales"*, borrador local con aviso de re-adjunto ante recarga, Paso 4 con `0` paquetes listos, `?step=3&returnTo=` y guardado atómico recuperable en Paso 5 usando el `ETag` de `POST /works`.
- **Verificación de salida:** Vitest + RTL cubriendo filtros/paginación (`X-Total-Count`), `Doc. pendiente`, `clientDeleted`, `CANCELLED`, acordeón lazy-fetch 9 campos + IVA efectivo + adicionales, recarga del asistente sin obras fantasma, adjuntos ≤ `10 MiB`, preservación de `amountBeforeTax`/`actualEndDate`, `0` paquetes listos, edición con `If-Match` y salto a `/obras/:id/generacion` o `returnTo`; `tsc --noEmit` y `git diff --check`.

### Issue 06 — `[Web] Implementar Paquetes (.docx en 1 paso y archivo fuente) y Catálogo documental`
- **Rama:** `feat/06-web-documents` · **Depende de:** Issue `03` integrado en `refactor/spec-004`
- **Criterios de aceptación:** `CA-14`, `CA-15`, `CA-16`, `CA-17`, `CA-18`, `CA-19`
- **Entregables:** `brica-web/src/documents/presentation/` (`PackagesPage.tsx`, `ReferenceCatalogPage.tsx`, `ReferenceFieldFormPage.tsx`) fieles a `Paquetes___BRICA.html`, `Cat_logo_documental___BRICA.html` y `Crear___Editar_campo_referencial___BRICA.html`, incluyendo creación de paquetes `CONFIRMED` con auto-readiness, chips M:N con selector buscable, `registeredAt` de la última versión, subida `.docx` en 1 paso con listado de `diagnostics[]`, renombrado de versión sin carga de archivo, descarga/Guardar como `.docx` fuente, recarga directa de `/catalogo/:id/editar` (`GET /reference-fields/{id}`) con `key`/`type` de solo lectura y paginación con `X-Total-Count`.
- **Verificación de salida:** Vitest + RTL cubriendo fijado (`push_pin`), chips M:N, nombres con espacios/acentos, `Vigente`/`No vigente`, subida `.docx` en 1 paso con errores `diagnostics[]`, renombrado inmutable, descarga/Guardar como `.docx` fuente, baja lógica del último elemento a estado vacío, normalización `{{CLAVE}}`, 5 tipos, `key`/`type` bloqueados en edición y protección `409` de campos del sistema; `tsc --noEmit` y `git diff --check`.

### Issue 07 — `[Web] Implementar Generación documental, Previsualización PNG, Historial y Configuraciones`
- **Rama:** `feat/07-web-generation-settings` · **Depende de:** Issues `04`, `05` y `06` integrados en `refactor/spec-004`
- **Criterios de aceptación:** `CA-20`, `CA-21`, `CA-22`, `CA-23`, `CA-24`, `CA-25`
- **Entregables:**
  - `brica-web/src/generation/{application,presentation}/` (`useGenerationWorkflow.ts`, `GenerationPage.tsx`, `PreviewPage.tsx`, `HistoryPage.tsx`) fieles a `Generaci_n_documental___BRICA.html`, `Previsualizaci_n_documental___BRICA.html` e `Historial_de_generaciones___BRICA.html`, incluyendo estado vacío con `0` paquetes listos, enrutado de *Completar en registro* por `origin` (`WORK`/`ADDITIONAL` vs `CLIENT`), manejo de `409` en *Previsualizar* ante `INVALID`, visor PNG de borrador y de salida emitida (`output-preview`), historial alineado a `V23` con filtro de obras dadas de baja y descargas `.docx`/`.zip` condicionadas por `GENERATED_DOCUMENT_DOWNLOAD`.
  - `brica-web/src/settings/presentation/SettingsPage.tsx` fiel a `Configuraciones___BRICA.html` con selectores buscables, tarjetas filtradas por permiso (`WORKS_WRITE`/`CLIENTS_WRITE`) y bajas lógicas en 2 pasos (enviando `If-Match` al eliminar cliente).
- **Verificación de salida:** Vitest + RTL cubriendo bloqueo con `0` plantillas y `D-004b`, cambio de paquete/selección descartando borrador previo, *Completar en registro* (obra y cliente) con refresco automático, `409` en preview con `INVALID`, recarga de `/previsualizacion` resolviendo borrador activo, visor PNG, confirmación idempotente + descargas `.docx`/`.zip`, historial solo lectura con bajas lógicas (`Practicante` vs `Administrativo`) y doble confirmación con `If-Match` en `Configuraciones`; `tsc --noEmit` y `git diff --check`.

### Issue 08 — `[Infra/QA] Integrar Dockerfile (Node + LibreOffice), E2E Playwright/axe-core y paridad visual Stitch`
- **Rama:** `chore/08-infra-docker-e2e-qa` · **Depende de:** Issue `07` integrado en `refactor/spec-004`
- **Criterios de aceptación:** `CA-26`, `CA-27`, `CA-28` (y validación integrada `CA-01`–`CA-28`)
- **Entregables:**
  - `brica-server/Dockerfile`: etapa build Node (`brica-web/dist` → recursos estáticos del JAR), instalación de `libreoffice-writer`, `fonts-liberation`, `fonts-dejavu-core` y `fontconfig` (`--no-install-recommends`), y `ENV HOME=/tmp` para ejecución como `USER 10001:10001`. Documentar además el paso opcional para copiar `brica-web/dist` a estáticos cuando se ejecute `spring-boot:run` fuera de Docker sin Vite.
  - `brica-web/e2e/`: suite Playwright punta a punta contra `brica-server` aislado (`BRICA_ALLOW_HTTP=true` local) + auditoría `axe-core` + comprobación de filas `42px` y `0` overflow horizontal en `1280×800` y `1280×1024` (validando los deltas aprobados sobre Stitch).
  - Actualización final de documentación operativa (`AGENTS.md`, `DESIGN.md`, `PRODUCT.md`, `README.md`) reflejando el nuevo cliente React ya verificado.
- **Verificación de salida:** `docker compose build brica-server`, `./mvnw verify`, Python `unittest`, Vitest, Playwright + `axe-core` en verde, `git diff --check` y lista de verificación manual Windows + Word lista para aceptación del responsable.

## 3. Matriz de trazabilidad completa (`CA-01`–`CA-28`)

| Criterio | Pantalla o módulo | Qué valida | Rama(s) que lo cubren | Verificación principal |
|---|---|---|---|---|
| **CA-01** | Base de datos y `brica-client` | Migración `V28` sobre BD vacía y actualizada desde `V27` (`checks`/índices M:N, `ReferenceValue` 5 tipos), sin romper el cliente JavaFX | `feat/01-base-v28-schema-compat` | Testcontainers `V28` + `./mvnw -pl brica-client test` |
| **CA-02** | Acceso y servidor SPA | Servir React en el mismo origen sin CORS, recargar rutas profundas (`PathPatternParser`), CSRF en login/recarga `F5`/logout y cierre al expirar | `feat/03-web-shell-auth` | `MockMvc` seguridad/SPA + Vitest `apiClient`/`serverSession` |
| **CA-03** | Login e Inicio | Validación de acceso, mostrar/ocultar contraseña, barra lateral de `220px` y tarjetas de Inicio filtradas por permiso | `feat/03-web-shell-auth` | Vitest/RTL + Playwright |
| **CA-04** | Barra lateral y permisos | Matriz Ruta/Botón ↔ Permiso (`Gerencial`/`Administrativo`/`Practicante`/`Invitado`); indicador de salud sin pérdida de captura | `feat/02-server-api-contracts` · `feat/03-web-shell-auth` | `MockMvc` por roles + Vitest `AppShell`/`ProtectedRoute` + revisión manual |
| **CA-05** | Clientes | Búsqueda y paginación (`X-Total-Count`), contador y despliegue de obras y contactos al pulsar chevron/fila | `feat/02-server-api-contracts` · `feat/03-web-shell-auth` · `feat/04-web-clients` | Prueba API + Vitest/RTL |
| **CA-06** | Ficha de cliente | Clic en el nombre abre `Ficha de cliente` en visualización (con *Editar*); clic en *Editar* entra directo en edición | `feat/04-web-clients` | Vitest/RTL + Playwright |
| **CA-07** | Ficha de cliente | Razón social con `.` y `,` (`InputRules` + `@Pattern`), contactos `0+`, bloque opcional `documentName` y `412` incluyendo contactos | `feat/02-server-api-contracts` · `feat/04-web-clients` | Prueba API + Vitest/RTL |
| **CA-08** | Ficha de cliente | Visualizar `linkedPackages` sin `DOCUMENT_CONFIG_ADMIN` y persistir enlaces M:N atómicamente invalidando caché | `feat/02-server-api-contracts` · `feat/04-web-clients` | Prueba API + Vitest (invalidación de caché) |
| **CA-09** | Obras | Búsqueda (`name`/`cliente`/`id`), filtro por cliente, paginación (`X-Total-Count`), `Doc. pendiente`, `clientDeleted` y `CANCELLED` | `feat/02-server-api-contracts` · `feat/03-web-shell-auth` · `feat/05-web-works` | Prueba API + Vitest/RTL |
| **CA-10** | Obras | Acordeón lazy-fetch de solo lectura con 9 campos (MXN, IVA efectivo, `DD/MM/YYYY`, número `id`) y adicionales (sin `403` sin admin) | `feat/05-web-works` | Vitest/RTL + Playwright |
| **CA-11** | Registrar obra | Sincronización de los 5 pasos, recuperación de borrador tras recargar, `Cliente*` solo lectura en edición y cancelación sin obras fantasma | `feat/05-web-works` | Vitest `useWorkWizardDraft` + Playwright |
| **CA-12** | Registrar obra | Adjuntos ≤ `10 MiB`, IVA sugerido `16%`, bloque plegable de campos documentales preservando previos y bloque dinámico de adicionales | `feat/02-server-api-contracts` · `feat/05-web-works` | Prueba API + Vitest/RTL |
| **CA-13** | Registrar / Editar obra | Paquetes listos (o flujo con `0` paquetes), guardado Paso 5 con `ETag` de `POST /works` (`If-Match` en edición) y salto a generación o `returnTo` | `feat/02-server-api-contracts` · `feat/05-web-works` | Prueba API + Vitest/RTL + Playwright |
| **CA-14** | Paquetes | Fijar paquetes al inicio y gestionar clientes M:N sin duplicados (protegiendo paquetes legacy con `workId`) | `feat/02-server-api-contracts` · `feat/03-web-shell-auth` · `feat/06-web-documents` | Prueba API + Vitest/RTL |
| **CA-15** | Paquetes | Alta/edición con espacios/acentos, plantillas M:N con `clientId = null`, vigencia binaria y auto-recalculado de `ready` | `feat/02-server-api-contracts` · `feat/06-web-documents` | Prueba API + Vitest/RTL |
| **CA-16** | Paquetes | Alta `.docx` en 1 paso con `registeredAt` y errores `diagnostics[]`, renombrado sin archivo y descarga fuente sin alterar `SHA-256` | `feat/02-server-api-contracts` · `feat/06-web-documents` | Python `unittest` + prueba API + Vitest |
| **CA-17** | Paquetes | Baja lógica del último paquete o versión conservando historial y mostrando estado vacío guiado | `feat/02-server-api-contracts` · `feat/06-web-documents` | Prueba API + Vitest/RTL |
| **CA-18** | Catálogo documental | Búsqueda paginada (`X-Total-Count`) por clave/etiqueta/descripción y bloqueo `409` al borrar `WORK`/`CLIENT` | `feat/02-server-api-contracts` · `feat/06-web-documents` | Prueba API + Vitest/RTL |
| **CA-19** | Crear / Editar campo | Recarga directa (`GET /{id}`), `key`/`type` solo lectura en edición, normalización `{{CLAVE}}`, 5 tipos, etiqueta ≤ `150` y descripción | `feat/02-server-api-contracts` · `feat/06-web-documents` | Prueba API + Vitest |
| **CA-20** | Generación documental | Bloqueo sin plantillas o con faltantes/inválidos (`D-004b`), estado con `0` paquetes, carrusel y reemplazo limpio al cambiar paquete | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest `useGenerationWorkflow` |
| **CA-21** | Generación documental | *Completar en registro* según `origin` (`WORK`/`ADDITIONAL` vs `CLIENT`), retorno y refresco automático del borrador | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Vitest/RTL + Playwright |
| **CA-22** | Previsualización documental | Sobrevivir a recargas, carrusel de pestañas, visor PNG compilado, manejo de `409` ante `INVALID` y descarga de borrador | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest + Playwright |
| **CA-23** | Generación documental | Confirmación protegida contra dobles clics/fallos, registro inmutable y descarga `.docx` y `.zip` íntegro | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest/RTL |
| **CA-24** | Historial | Consulta global paginada (`FINALIZED`, `X-Total-Count`), filtro de bajas lógicas (`includeDeleted`), vista PNG (`output-preview`) y descargas | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest/RTL |
| **CA-25** | Configuraciones | Selectores buscables, tarjetas por permiso y baja lógica en 2 pasos (`If-Match` cliente), conservando historial y estado vacío | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest/RTL + Playwright |
| **CA-26** | Todas las pantallas (13) | Fidelidad visual frente a Stitch (con deltas aprobados), fuentes locales, filas `42px`, formato `es-MX`/MXN y cero desbordamiento | `chore/08-infra-docker-e2e-qa` | Playwright (`1280×800`, `1280×1024`) + revisión visual Windows |
| **CA-27** | Todas las pantallas (13) | Accesibilidad sin violaciones críticas/serias y navegación completa solo con teclado | `chore/08-infra-docker-e2e-qa` | `axe-core` + recorrido de teclado en Windows |
| **CA-28** | Integración con Word | Edición en Word de plantilla descargada, subida como nueva versión y apertura válida de borrador, definitivo y `.zip` | `chore/08-infra-docker-e2e-qa` | Recorrido manual en Windows + Microsoft Word |

## 4. Riesgos, salvaguardas y siguiente paso

- **Salvaguardas obligatorias en todas las ramas:** mantener `main` intacto; nunca editar migraciones `V1`–`V27`; nunca borrar volúmenes Docker persistentes; no subir secretos ni `.env`; ejecutar `./mvnw test` sobre `brica-server` y `brica-client` antes de integrar `01` y `02`; usar `BRICA_ALLOW_HTTP=true` exclusivamente en desarrollo y E2E local.
- **Integración final a `main`:** solo cuando los 8 issues estén integrados en `refactor/spec-004`, todas las verificaciones automáticas pasen y el responsable registre la aceptación manual (Windows + Word) en `review.md`.
- **Siguiente paso sujeto a autorización:** aprobar el inicio del **Issue 01** (`feat/01-base-v28-schema-compat`).
