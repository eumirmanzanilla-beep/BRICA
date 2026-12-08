# Plan de implementación — Spec 004

**Funcionalidad:** Interfaz web de escritorio en React y ajustes acotados de backend
**Fecha:** 2026-12-08
**Estado:** Propuesto
**Spec:** [spec.md](spec.md) · **Referencia visual:** `stitch/` (`tokens.css`, `design/*.html`, `prototype/`)
**Rama base de integración:** `refactor/spec-004` (desde `main` en `f9f42bc`; `main` permanece intacto)
**Autorización / límites:** [spec.md](spec.md) está aprobada. Este plan define la división en 8 issues y ramas atómicas; la ejecución de cada rama, nuevas dependencias, migración `V28`, commits, push y PR requieren autorización del responsable.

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
- **Paralelismo seguro:** `01` y `02` son secuenciales; tras integrar `03` (`brica-web/` base), los bloques `04` (Clientes), `05` (Obras), `06` (Paquetes/Catálogo) y `07` (Generación/Historial/Configuraciones) siguen un orden incremental corto donde cada entrega es revisable de forma independiente.

## 2. Issues atómicos, alcance y criterios de salida

### Issue 01 — `[Base] Enmendar constitución (v1.1.0), añadir migración V28 y compatibilidad Jackson en brica-client`
- **Rama:** `feat/01-base-v28-schema-compat` · **Depende de:** base `refactor/spec-004`
- **Criterios de aceptación:** `CA-01`
- **Entregables (según mapa de [spec.md](spec.md#5-mapa-de-código-archivos-y-directorios-a-generar-y-modificar)):**
  - `docs/constitution.md`: enmienda `v1.1.0` (Principios II y V: React servido en mismo origen por `brica-server`, conservando `brica-client` temporalmente).
  - `brica-server/.../db/migration/V28__react_ui_domain_alignment.sql`: `client_contacts`, `works.updated_at`, `document_package_clients` (con *backfill* desde `document_packages.client_id`), `document_packages.pinned`, default `'GENERAL'` en `document_templates.document_type`, `reference_fields.description`, `visible_name VARCHAR(150)` y tipos `NUMBER`/`EMAIL` en `ck_reference_fields_source`.
  - `brica-server/.../domain/`: ajustes de entidades JPA para validar con Hibernate `ddl-auto: validate` (`ClientContact`, `Client`, `Work`, `DocumentPackage`, `DocumentTemplate`, `ReferenceDataType`, `ReferenceField`).
  - `brica-client/.../api/*ApiClient.java`: configurar `FAIL_ON_UNKNOWN_PROPERTIES = false` en `ClientsApiClient`, `WorksApiClient`, `DocumentsApiClient` y `GenerationApiClient`.
- **Verificación de salida:** `./mvnw test` y pruebas Testcontainers de migración `V1`–`V28` sobre BD vacía y migrada desde `V27`; `brica-client` en verde; `git diff --check`.

### Issue 02 — `[Servidor] Exponer contratos API de Spec 004 para clientes, obras, paquetes, catálogo e historial global`
- **Rama:** `feat/02-server-api-contracts` · **Depende de:** Issue `01` integrado en `refactor/spec-004`
- **Criterios de aceptación (lado backend de):** `CA-05`, `CA-07`–`CA-09`, `CA-12`–`CA-16`, `CA-18`–`CA-21`, `CA-23`–`CA-25`
- **Entregables:**
  - `InputRules.java`: razón social con `.` y `,`; nombres de paquete/plantilla/versión con espacios y acentos.
  - `clients`: contactos opcionales (`0+`), `workCount`, `linkedPackageIds`, búsqueda `?q=`, `If-Match`.
  - `works`: `WorkResponse` con `status`, `updatedAt`, `hasPendingDocs` (ausencia de adjuntos activos `CONTRACT` y `BASE_BUDGET`), filtros `?q=` y `?clientId=`.
  - `documents`: M:N `PUT /document-packages/{id}/clients`, `PUT /{id}/pin`, `POST /document-templates/{id}/versions/direct` (registro `.docx` en 1 paso con `brica_docx.py` + `registeredAt`), selección múltiple sin colisión por `documentType`, `PUT /reference-fields/{id}` (`visibleName` + `description`), protección `409` contra baja de campos `WORK`/`CLIENT` y búsqueda `?q=`.
  - `generation`: `GET /api/v1/generations?page=&size=&includeDeleted=`, `GET .../documents/{docId}/output-preview` (PNG de salida confirmada) y soporte de refresco de borrador.
  - `application.yml`: `brica.documents.max-bytes: 10485760` (`10 MiB`).
- **Verificación de salida:** `./mvnw verify` (Testcontainers + seguridad por roles `Gerencial`/`Practicante`/`Invitado` + `412`/`428`/`409`/`403`), `python3 -m unittest discover -s brica-server/src/test/python -v`, `brica-client` en verde y `git diff --check`.

### Issue 03 — `[Web] Inicializar brica-web, servido SPA en mismo origen, login CSRF, permisos e Inicio`
- **Rama:** `feat/03-web-shell-auth` · **Depende de:** Issue `02` integrado en `refactor/spec-004`
- **Criterios de aceptación:** `CA-02`, `CA-03`, `CA-04`
- **Entregables:**
  - `brica-server`: `SpaForwardController.java` y ajuste de `SecurityConfiguration.java` para servir estáticos/SPA en mismo origen manteniendo `/api/v1/**` protegido sin CORS.
  - `brica-web/` base: `package.json`, `vite.config.ts` (proxy `/api/v1` local), `tsconfig.json` (`strict: true`), `index.html`, `src/styles/tokens.css` (copiado de `stitch/tokens.css`), fuentes e iconos empaquetados localmente.
  - `brica-web/src/config/`, `core/http/` (`apiClient`, `queryClient` TanStack Query, `serverSession`, `serverHealthClient`, `apiProblem`), `core/navigation/ProtectedRoute.tsx`, primitivas `core/ui/` y `shared/` (`formatters`, `referenceKey`, `fileDownload`).
  - Pantallas `01` (`LoginPage.tsx`) y `02` (`AppShell.tsx` + `HomePage.tsx`), filtrando menú y controles según `AccountAccess.permissions`.
- **Verificación de salida:** `./mvnw -pl brica-server test` (incluyendo test `MockMvc` de SPA fallback + CSRF + cookies), `npm run typecheck && npm run lint && npm test` (Vitest/RTL de login, `401`, `403`, `503`/salud y sidebar `220px`) y `git diff --check`.

### Issue 04 — `[Web] Implementar Clientes y Ficha de cliente (visualización/edición, contactos y paquetes M:N)`
- **Rama:** `feat/04-web-clients` · **Depende de:** Issue `03` integrado en `refactor/spec-004`
- **Criterios de aceptación:** `CA-05`, `CA-06`, `CA-07`, `CA-08`
- **Entregables:** `brica-web/src/clients/{api,presentation}/` (`clientsApi.ts`, `clientDtos.ts`, `ClientsPage.tsx`, `ClientDetailPage.tsx`) fieles a `stitch/design/Clientes___BRICA.html` y `Ficha_de_cliente__Visualizar___Editar____BRICA.html`.
- **Verificación de salida:** Vitest + RTL cubriendo búsqueda paginada, acordeón, apertura en visualización vs. edición, razón social `"S.A. de C.V."`, `0` y `N` contactos, conflicto `If-Match` (`412`), enlaces M:N e invalidación de caché; `tsc --noEmit` y `git diff --check`.

### Issue 05 — `[Web] Implementar Obras y asistente Registrar/Editar obra de 5 pasos`
- **Rama:** `feat/05-web-works` · **Depende de:** Issue `04` integrado en `refactor/spec-004`
- **Criterios de aceptación:** `CA-09`, `CA-10`, `CA-11`, `CA-12`, `CA-13`
- **Entregables:** `brica-web/src/works/{api,application,presentation}/` (`worksApi.ts`, `workDtos.ts`, `useWorkWizardDraft.ts`, `WorksPage.tsx`, `WorkWizardPage.tsx`) fieles a `stitch/design/Obras___BRICA.html` y `Registrar_obra__Flujo_de_5_pasos____BRICA.html`, incluyendo `Doc. pendiente`, formato `es-MX`/MXN, IVA sugerido al `16%`, bloque dinámico *"Campos adicionales"*, borrador local con aviso de re-adjunto ante recarga y guardado atómico recuperable en Paso 5.
- **Verificación de salida:** Vitest + RTL cubriendo filtros/paginación, `Doc. pendiente`, acordeón 9 campos + adicionales, recarga del asistente sin obras fantasma, adjuntos ≤ `10 MiB`, IVA `16%`, edición con `If-Match` y salto a `/obras/:id/generacion`; `tsc --noEmit` y `git diff --check`.

### Issue 06 — `[Web] Implementar Paquetes (.docx en 1 paso y archivo fuente) y Catálogo documental`
- **Rama:** `feat/06-web-documents` · **Depende de:** Issue `04` integrado en `refactor/spec-004` (y `05` para flujo completo de campos adicionales)
- **Criterios de aceptación:** `CA-14`, `CA-15`, `CA-16`, `CA-17`, `CA-18`, `CA-19`
- **Entregables:** `brica-web/src/documents/{api,presentation}/` (`packagesApi.ts`, `referenceFieldsApi.ts`, `documentDtos.ts`, `PackagesPage.tsx`, `ReferenceCatalogPage.tsx`, `ReferenceFieldFormPage.tsx`) fieles a `Paquetes___BRICA.html`, `Cat_logo_documental___BRICA.html` y `Crear___Editar_campo_referencial___BRICA.html`.
- **Verificación de salida:** Vitest + RTL cubriendo fijado (`push_pin`), chips M:N, nombres con espacios/acentos, `Vigente`/`No vigente`, subida `.docx` en 1 paso con errores de marcador, descarga/Guardar como `.docx` fuente, baja lógica del último elemento a estado vacío, normalización `{{CLAVE}}`, 5 tipos y protección de campos del sistema; `tsc --noEmit` y `git diff --check`.

### Issue 07 — `[Web] Implementar Generación documental, Previsualización PNG, Historial y Configuraciones`
- **Rama:** `feat/07-web-generation-settings` · **Depende de:** Issues `05` y `06` integrados en `refactor/spec-004`
- **Criterios de aceptación:** `CA-20`, `CA-21`, `CA-22`, `CA-23`, `CA-24`, `CA-25`
- **Entregables:**
  - `brica-web/src/generation/{api,application,presentation}/` (`generationApi.ts`, `generationDtos.ts`, `useGenerationWorkflow.ts`, `GenerationPage.tsx`, `PreviewPage.tsx`, `HistoryPage.tsx`) fieles a `Generaci_n_documental___BRICA.html`, `Previsualizaci_n_documental___BRICA.html` e `Historial_de_generaciones___BRICA.html`.
  - `brica-web/src/settings/presentation/SettingsPage.tsx` fiel a `Configuraciones___BRICA.html` con bajas lógicas en 2 pasos.
- **Verificación de salida:** Vitest + RTL cubriendo bloqueo con `0` plantillas y `D-004b`, cambio de paquete/selección descartando borrador previo, *Completar en registro* con refresco automático, recarga de `/previsualizacion` resolviendo borrador activo, visor PNG, confirmación idempotente + descargas `.docx`/`.zip`, historial solo lectura con bajas lógicas y doble confirmación en `Configuraciones`; `tsc --noEmit` y `git diff --check`.

### Issue 08 — `[Infra/QA] Integrar Dockerfile (Node + LibreOffice), E2E Playwright/axe-core y paridad visual Stitch`
- **Rama:** `chore/08-infra-docker-e2e-qa` · **Depende de:** Issue `07` integrado en `refactor/spec-004`
- **Criterios de aceptación:** `CA-26`, `CA-27`, `CA-28` (y validación integrada `CA-01`–`CA-28`)
- **Entregables:**
  - `brica-server/Dockerfile`: etapa build Node (`brica-web/dist` → recursos estáticos del JAR) e instalación de `libreoffice-writer` (`--no-install-recommends`).
  - `brica-web/e2e/`: suite Playwright punta a punta contra `brica-server` aislado (`BRICA_ALLOW_HTTP=true` local) + auditoría `axe-core` + comprobación de `0` overflow horizontal en `1280×800` y `1280×1024`.
  - Actualización final de documentación operativa (`AGENTS.md`, `DESIGN.md`, `PRODUCT.md`, `README.md`) reflejando el nuevo cliente React ya verificado.
- **Verificación de salida:** `docker compose build brica-server`, `./mvnw verify`, Python `unittest`, Vitest, Playwright + `axe-core` en verde, `git diff --check` y lista de verificación manual Windows + Word lista para aceptación del responsable.

## 3. Matriz de trazabilidad completa (`CA-01`–`CA-28`)

| Criterio | Pantalla o módulo | Qué valida | Rama(s) que lo cubren | Verificación principal |
|---|---|---|---|---|
| **CA-01** | Base de datos y `brica-client` | Migración `V28` sobre BD vacía y actualizada desde `V27`, sin romper el cliente JavaFX | `feat/01-base-v28-schema-compat` | Testcontainers `V28` + `./mvnw -pl brica-client test` |
| **CA-02** | Acceso y servidor SPA | Servir React en el mismo origen sin CORS, recargar rutas profundas, CSRF y cierre de sesión al expirar | `feat/03-web-shell-auth` | `MockMvc` seguridad/SPA + Vitest `apiClient` |
| **CA-03** | Login e Inicio | Validación de acceso, mostrar/ocultar contraseña, barra lateral de `220px` y tarjetas de Inicio | `feat/03-web-shell-auth` | Vitest/RTL + Playwright |
| **CA-04** | Barra lateral y permisos | Menú y acciones filtrados según los permisos del usuario; indicador de conexión con el servidor | `feat/02-server-api-contracts` · `feat/03-web-shell-auth` | `MockMvc` por roles + Vitest `AppShell` + revisión manual |
| **CA-05** | Clientes | Búsqueda y paginación de clientes, contador y despliegue de obras y contactos en la fila | `feat/02-server-api-contracts` · `feat/04-web-clients` | Prueba API + Vitest/RTL |
| **CA-06** | Ficha de cliente | Apertura en modo visualización desde la fila (con botón *Editar*) y directo en edición desde *Editar* | `feat/04-web-clients` | Vitest/RTL + Playwright |
| **CA-07** | Ficha de cliente | Razón social con puntos y comas, contactos opcionales (0 o más) y aviso sin pérdida ante edición concurrente | `feat/02-server-api-contracts` · `feat/04-web-clients` | Prueba API + Vitest/RTL |
| **CA-08** | Ficha de cliente | Enlazar y desenlazar múltiples paquetes desde el cliente reflejándolo de inmediato en otros módulos | `feat/02-server-api-contracts` · `feat/04-web-clients` | Prueba API + Vitest (invalidación de caché) |
| **CA-09** | Obras | Búsqueda, filtro por cliente, paginación y marca `Doc. pendiente` solo sin contrato ni presupuesto activo | `feat/02-server-api-contracts` · `feat/05-web-works` | Prueba API + Vitest/RTL |
| **CA-10** | Obras | Acordeón de solo lectura con los 9 campos (MXN, IVA `16%`, fechas `DD/MM/YYYY`, número de obra) y adicionales | `feat/05-web-works` | Vitest/RTL + Playwright |
| **CA-11** | Registrar obra | Sincronización de los 5 pasos, recuperación de borrador tras recargar y cancelación sin obras fantasma | `feat/05-web-works` | Vitest `useWorkWizardDraft` + Playwright |
| **CA-12** | Registrar obra | Carga de contrato/presupuesto (≤ `10 MiB`), sugerencia de IVA `16%` y bloque dinámico de campos adicionales | `feat/02-server-api-contracts` · `feat/05-web-works` | Prueba API + Vitest/RTL |
| **CA-13** | Registrar / Editar obra | Paquetes listos filtrados por cliente, guardado seguro en Paso 5 y salto a `Generación documental` | `feat/05-web-works` | Vitest/RTL + Playwright |
| **CA-14** | Paquetes | Fijar paquetes al inicio de la lista y gestionar múltiples clientes enlazados sin duplicados | `feat/02-server-api-contracts` · `feat/06-web-documents` | Prueba API + Vitest/RTL |
| **CA-15** | Paquetes | Alta/edición de paquetes y plantillas con espacios y acentos, y alternancia *Vigente / No vigente* | `feat/02-server-api-contracts` · `feat/06-web-documents` | Prueba API + Vitest/RTL |
| **CA-16** | Paquetes | Alta de versión `.docx` en 1 paso validando marcadores y descarga de copia de trabajo sin alterar el servidor | `feat/02-server-api-contracts` · `feat/06-web-documents` | Python `unittest` + prueba API + Vitest |
| **CA-17** | Paquetes | Baja lógica del último paquete o la última versión mostrando un estado vacío guiado | `feat/02-server-api-contracts` · `feat/06-web-documents` | Prueba API + Vitest/RTL |
| **CA-18** | Catálogo documental | Búsqueda paginada por clave/etiqueta/descripción y bloqueo de borrado en campos del sistema | `feat/02-server-api-contracts` · `feat/06-web-documents` | Prueba API + Vitest/RTL |
| **CA-19** | Crear / Editar campo | Normalización automática a `{{CLAVE}}`, guardado de los 5 tipos de dato, etiqueta y descripción | `feat/02-server-api-contracts` · `feat/06-web-documents` | Prueba API + Vitest |
| **CA-20** | Generación documental | Bloqueo sin plantillas o con faltantes/errores, carrusel de errores y reemplazo limpio al cambiar paquete | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest `useGenerationWorkflow` |
| **CA-21** | Generación documental | Volver desde *Completar en registro* refrescando el borrador automáticamente con aviso de actualización | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Vitest/RTL + Playwright |
| **CA-22** | Previsualización documental | Sobrevivir a recargas, carrusel de pestañas, vista PNG del documento compilado y descarga de borrador | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest + Playwright |
| **CA-23** | Generación documental | Confirmación protegida contra dobles clics/fallos, registro inmutable y descarga `.docx` y `.zip` íntegro | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest/RTL |
| **CA-24** | Historial | Consulta global en solo lectura de emisiones confirmadas, filtro de obras dadas de baja, vista PNG y descargas | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest/RTL |
| **CA-25** | Configuraciones | Baja lógica en dos pasos para obras y clientes con resumen, conservación de historial y estado vacío | `feat/02-server-api-contracts` · `feat/07-web-generation-settings` | Prueba API + Vitest/RTL + Playwright |
| **CA-26** | Todas las pantallas (13) | Fidelidad visual frente a Stitch, fuentes locales, filas de `42px`, formato `es-MX`/MXN y cero desbordamiento | `chore/08-infra-docker-e2e-qa` | Playwright (`1280×800`, `1280×1024`) + revisión visual Windows |
| **CA-27** | Todas las pantallas (13) | Accesibilidad sin violaciones críticas/serias y navegación completa solo con teclado | `chore/08-infra-docker-e2e-qa` | `axe-core` + recorrido de teclado en Windows |
| **CA-28** | Integración con Word | Edición en Word de plantilla descargada, subida como nueva versión y apertura válida de borrador, definitivo y `.zip` | `chore/08-infra-docker-e2e-qa` | Recorrido manual en Windows + Microsoft Word |

## 4. Riesgos, salvaguardas y siguiente paso

- **Salvaguardas obligatorias en todas las ramas:** mantener `main` intacto; nunca editar migraciones `V1`–`V27`; nunca borrar volúmenes Docker persistentes; no subir secretos ni `.env`; ejecutar `./mvnw test` sobre `brica-server` y `brica-client` antes de integrar `01` y `02`; usar `BRICA_ALLOW_HTTP=true` exclusivamente en desarrollo y E2E local.
- **Integración final a `main`:** solo cuando los 8 issues estén integrados en `refactor/spec-004`, todas las verificaciones automáticas pasen y el responsable registre la aceptación manual (Windows + Word) en `review.md`.
- **Siguiente paso sujeto a autorización:** confirmar el commit base en `refactor/spec-004` (`spec.md`, `plan.md` y `stitch/`) y aprobar el inicio del **Issue 01** (`feat/01-base-v28-schema-compat`).
