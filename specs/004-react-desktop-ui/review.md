# Seguimiento de implementación — Spec 004

**Inicio:** 2026-12-08 · **Última actualización:** 2026-12-09
**Rama observada:** `chore/08-infra-docker-e2e-qa` (basada en `refactor/spec-004` `95a2e9c`)
**Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)

> Registro factual. Distingue código presente, verificación técnica y aceptación funcional. Añade entradas cronológicas; no borres fallos ni presentes tareas pendientes como completadas.

## 1. Estado general

**Estado:** Implementación completada y verificada técnicamente (pendiente de aceptación manual en Windows + Word antes de integrar a `main`)

Los **8 issues atómicos** de Spec 004 (`01`–`08`) quedaron implementados y verificados automáticamente en `refactor/spec-004`: `docker compose --env-file .env.example build brica-server` (Node 22 + SPA embebida en JAR + `LibreOffice 24.2.7.2` + fuentes + `HOME=/tmp` bajo `USER 10001:10001`), `./mvnw --no-transfer-progress verify` (`brica-server` `291/0/0/4`; `brica-client` `45/45`), Python `unittest` (`20/20`), `brica-web` (`typecheck`, `lint`, Vitest `9` archivos / `21/21`, `vite build`, Playwright + `axe-core` en las 13 vistas a `1280×800` y `1280×1024` con `0` overflow y `0` violaciones críticas/serias) y `git diff --check`. La rama `main` (`f9f42bc`) permanece intacta.

| Criterio/fase | Estado | Evidencia | Pendiente/bloqueo |
|---|---|---|---|
| Issue 01 · `CA-01` (Base `V28`, entidades, `v1.1.0`, Jackson `brica-client`) | Verificado técnicamente (integrado en `cd01784`) | Enmienda `v1.1.0` en `docs/constitution.md`, `V28__react_ui_domain_alignment.sql`, entidades JPA, `ClientRevision`, `ReferenceValue` y compatibilidad Jackson integrados (`b51e228` -> `cd01784`), verificados con `./mvnw verify` (`brica-server` `291/0/0/4`; `brica-client` `45/45`) y Python `unittest` (`20/20`) | Aceptación manual final en Windows + Word |
| Issue 02 · `CA-05`, `CA-07`–`CA-09`, `CA-12`–`CA-16`, `CA-18`–`CA-21`, `CA-23`–`CA-25` (Contratos API) | Verificado técnicamente (integrado en `e92f68b`) | Contratos ampliados en clientes, obras, paquetes M:N/pin, versiones `.docx` en 1 paso (`diagnostics[]`), catálogo 5 tipos (`GET /{id}`, `?q=`, protección `409`), historial global `/api/v1/generations` y `output-preview` PNG probados en `Spec004ApiContractsIntegrationTest` y `./mvnw verify` (`brica-server` `291/0/0/4`; `brica-client` `45/45`) | Aceptación manual final |
| Issue 03 · `CA-02`, `CA-03`, `CA-04` (Shell React, SPA fallback, CSRF, permisos e Inicio) | Verificado técnicamente (integrado en `0ea559b`) | `brica-web/`, `SpaForwardController`, `SecurityConfiguration`, `SpaForwardAndSecurityTest` (`3/3`), Vitest y Playwright + `axe-core` | Comprobación visual y teclado en Windows |
| Issue 04 · `CA-05`, `CA-06`, `CA-07`, `CA-08` (Clientes y Ficha de cliente) | Verificado técnicamente (integrado en `eccac49`) | `ClientsPage.tsx`, `ClientDetailPage.tsx`, `ClientsPages.test.tsx`, Playwright + `axe-core` | Comprobación visual en Windows |
| Issue 05 · `CA-09`–`CA-13` (Obras y asistente de 5 pasos) | Verificado técnicamente (integrado en `8eb09c6`) | `WorksPage.tsx`, `WorkWizardPage.tsx`, `useWorkWizardDraft.ts`, `WorksPages.test.tsx`, Playwright + `axe-core` | Comprobación visual en Windows |
| Issue 06 · `CA-14`–`CA-19` (Paquetes `.docx` en 1 paso y Catálogo documental) | Verificado técnicamente (integrado en `9766147`) | `PackagesPage.tsx`, `ReferenceCatalogPage.tsx`, `ReferenceFieldFormPage.tsx`, `DocumentsPages.test.tsx`, Playwright + `axe-core` | Comprobación visual y Word en Windows |
| Issue 07 · `CA-20`–`CA-25` (Generación, Previsualización PNG, Historial y Configuraciones) | Verificado técnicamente (integrado en `95a2e9c`) | `useGenerationWorkflow.ts`, `GenerationPage.tsx`, `PreviewPage.tsx`, `HistoryPage.tsx`, `SettingsPage.tsx`, `GenerationAndSettingsPages.test.tsx`, Playwright + `axe-core` | Comprobación visual y Word en Windows |
| Issue 08 · `CA-26`, `CA-27`, `CA-28` (Dockerfile, E2E Playwright/`axe-core` y documentación) | Verificado técnicamente | `brica-server/Dockerfile` (Node 22 + LibreOffice `24.2.7.2` + fuentes + `HOME=/tmp`), `.dockerignore`, `brica-web/e2e/` (`stitch-and-a11y.spec.ts` + `fullstack-smoke.spec.ts`), `AGENTS.md`, `DESIGN.md`, `PRODUCT.md`, `README.md`; Docker build, `./mvnw verify`, Python `20/20`, Vitest `21/21` y Playwright + `axe-core` (`3/3` en verde, `0` violaciones críticas/serias en 13 vistas) | Aceptación manual Windows + Microsoft Word (`CA-26`–`CA-28`) y decisión de push/PR hacia `main` |

## 2. Autorizaciones y decisiones

| Fecha | ID | Decisión/alcance | Quién autorizó | Consecuencia |
|---|---|---|---|---|
| 2026-12-08 | `spec-004` / `f17364c` | Aprobación de `spec.md` y `plan.md` de Spec 004 sobre rama base `refactor/spec-004` (`main` intacto en `f9f42bc`) | Responsable | Habilita ejecución por issues atómicos; migración `V28`, dependencias, commits, push y PR quedan sujetos a autorización y verificación |
| 2026-12-08 | `I01-start` | Solicitud de iniciar implementación del plan de Spec 004 | Usuario | Inicio de Issue 01 en rama `feat/01-base-v28-schema-compat`; sin autorización para commit, push o PR |
| 2026-12-08 | `I01-redo` | Reversión completa del primer intento del Issue 01 y repetición limpia con registro formal en `review.md` | Usuario | Se revirtió el árbol de trabajo a `refactor/spec-004` (`f17364c`) y se re-implementó Issue 01 corrigiendo brechas detectadas |
| 2026-12-08 | `spec-004-cont` | Autorización para continuar el proceso de implementación hasta la última fase (Issue 08) | Usuario | Habilita el avance continuo por ramas atómicas desde Issue 01 hasta Issue 08 con verificación técnica por hito |
| 2026-12-08 | `vm-env-turbo` | Autorización para instalar y configurar el entorno de pruebas en la VM con modo Turbo activo | Usuario | Se instalaron Temurin JDK 25, venv Python `brica-docx`, `libreoffice-writer` + fuentes + `bubblewrap` + `tesseract-ocr` y `postgres:18-alpine`; caché Maven poblada |
| 2026-12-08 | `local-git-flow` | Autorización para crear commits locales en cada rama de issue e integraciones locales (`merge --no-ff`) en `refactor/spec-004` sin `git push` ni modificar `main` | Usuario | Permite consolidar cada issue verificado dentro de `refactor/spec-004` conservando `main` (`f9f42bc`) y el remoto intactos |
| 2026-12-08 | `I03-push` | Solicitud de terminar el Issue 03, integrarlo y hacer `git push` | Usuario | Commit en `feat/03-web-shell-auth`, `merge --no-ff` en `refactor/spec-004` y push de `refactor/spec-004` y ramas `feat/01`–`feat/03` a `origin`; sin PR hacia `main` (el plan lo reserva al cierre de los 8 issues) ni cambios en `main` |

## 3. Bitácora cronológica

### 2026-12-08 — Reversión del primer intento del Issue 01

- **Objetivo y autorización:** revertir los cambios del primer intento sobre `feat/01-base-v28-schema-compat` por instrucción expresa del usuario y reiniciar desde `refactor/spec-004` (`f17364c`) llevando seguimiento formal en `specs/004-react-desktop-ui/review.md`.
- **Rama/estado inicial:** 16 archivos modificados y 2 archivos sin seguimiento (`ClientContact.java` y `V28__react_ui_domain_alignment.sql`) en `feat/01-base-v28-schema-compat`. Sin cambios ajenos al intento previo.
- **Cambios:** ejecución de `git checkout -- .`, eliminación de los 2 archivos sin seguimiento, cambio a `refactor/spec-004`, eliminación y recreación limpia de `feat/01-base-v28-schema-compat`.
- **Decisiones/discrepancias:** hallazgos identificados respecto al plan y código en el primer intento para corregir en la re-ejecución:
  1. Faltaba `specs/004-react-desktop-ui/review.md` basado en `specs/templates/review-template.md`.
  2. Faltaba la prueba Testcontainers de migración `V28` cubriendo BD limpia, actualización desde `V27` y guarda contra duplicados activos.
  3. Riesgo de `LazyInitializationException` en `Client.contacts` debido a `spring.jpa.open-in-view: false` en `application.yml` si no se inicializaba dentro de la transacción en `JpaClientStore`.
  4. `ReferenceFieldPersistenceIntegrationTest#shouldRejectBlankAndTooLongVisibleNamesInDatabase` seguía probando `"A".repeat(51)`, incompatible con `VARCHAR(150)` de `V28`.
  5. Faltaba el registro explícito de la enmienda `v1.1.0` en `Gobierno y enmiendas` de `docs/constitution.md`.
  6. `ClientRevision.etag` no toleraba `getContacts() == null` (mocks) y `ReferenceValue` requería validación explícita para tipos numéricos no finitos (`Double.NaN`/infinito) y caracteres de control/longitud en `EMAIL`.
  7. El bloque `DO $$` de `V28` con `SELECT ... INTO` podía fallar ante múltiples restricciones coincidentes; se reemplazó por bucle `FOR ... IN (...) LOOP`.
- **Verificaciones:** `git status --short --branch` confirmó árbol de trabajo limpio en `refactor/spec-004` (`f17364c`) antes de recrear `feat/01-base-v28-schema-compat`.
- **Fallos e intentos corregidos:** los listados en *Decisiones/discrepancias* quedaron incorporados en el plan de re-ejecución.
- **Aceptación manual:** No aplica (paso de reversión).
- **Riesgos y tareas abiertas:** continuar con la re-implementación limpia del Issue 01.
- **Siguiente paso autorizado:** re-implementar Issue 01 sobre `feat/01-base-v28-schema-compat`.

### 2026-12-08 — Issue 01: Enmienda constitucional v1.1.0, migración V28, dominio y compatibilidad Jackson en `brica-client`

- **Objetivo y autorización:** ejecutar los entregables del Issue 01 (`CA-01`) sobre la rama limpia `feat/01-base-v28-schema-compat` sin realizar commits, push, PR ni modificaciones en `main` ni en migraciones `V1`–`V27`.
- **Rama/estado inicial:** `feat/01-base-v28-schema-compat` limpia en `f17364c` (`refactor/spec-004` intacto).
- **Cambios:**
  - `docs/constitution.md`: enmienda a `v1.1.0` (Principios II y V actualizados para React en mismo origen servido por `brica-server` conservando temporalmente `brica-client`, más registro en `Gobierno y enmiendas`).
  - `brica-server/src/main/resources/db/migration/V28__react_ui_domain_alignment.sql`: nueva migración Flyway con `client_contacts` + `idx_client_contacts_client`, `works.updated_at`, `document_package_clients` (con *backfill* desde `document_packages.client_id`), `document_packages.pinned`, retirada mediante `FOR ... LOOP` del `CHECK` anónimo de `V7` + `ck_package_confirmed_name`, guarda contra duplicados activos con `work_id IS NULL` + `uq_package_active_name` (reemplazando `uq_package_client_name`), default `'GENERAL'` en `document_templates.document_type`, `reference_fields.description`, `visible_name VARCHAR(150)` y tipos `NUMBER`/`EMAIL` en `ck_reference_fields_source`.
  - `brica-server/src/main/java/com/brica/clients/domain/ClientContact.java` y `Client.java`: nueva entidad `ClientContact` y asociación `@OneToMany` con `@BatchSize(size = 50)`, `getContacts()` y `replaceContacts(...)`.
  - `brica-server/src/main/java/com/brica/clients/infrastructure/JpaClientStore.java`: inicialización transaccional `initializeContacts(...)` en `save`, `findById`, `findForUpdate` y `list` para operar de forma segura con `open-in-view: false` sin joins incompatibles con `FOR UPDATE` o `Pageable`.
  - `brica-server/src/main/java/com/brica/clients/application/ClientRevision.java`: inclusión de contactos en `etag(Client)` con prefijos de longitud y manejo seguro de `null` en mocks; con 0 contactos conserva idéntico ETag.
  - `brica-server/src/main/java/com/brica/works/domain/Work.java`: `updatedAt` con `@PrePersist`, `@PreUpdate`, `touchUpdatedAt()` y `getUpdatedAt()`.
  - `brica-server/src/main/java/com/brica/documents/domain/DocumentPackage.java`: campos `pinned` y `linkedClientIds` (`document_package_clients`) con sus accesores, conservando sin alterar `edit()`/`markReady()` hasta Issue 02.
  - `brica-server/src/main/java/com/brica/documents/domain/DocumentTemplate.java`: normalización de `documentType` nulo o en blanco a `'GENERAL'`.
  - `brica-server/src/main/java/com/brica/documents/domain/DocumentFile.java`: agregado `getRegisteredAt()`.
  - `brica-server/src/main/java/com/brica/documents/domain/ReferenceDataType.java`, `ReferenceField.java`, `ReferenceValue.java`: agregados `NUMBER` y `EMAIL`, ampliación de `visibleName` a `150`, campo `description` con `changeDescription(...)`, y validación/resolución segura para `NUMBER` y `EMAIL`.
  - `brica-client/src/main/java/com/brica/client/{clients,works,documents,generation}/api/*ApiClient.java`: configurado `DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES = false`.
  - Pruebas añadidas/actualizadas: `ReferenceFieldTest.java`, `ReferenceFieldPersistenceIntegrationTest.java`, `TypedReferenceValueTest.java`, `DocumentTemplateTest.java`, `ClientRevisionTest.java`, `ReactUiDomainAlignmentMigrationIntegrationTest.java` y `DocumentsApiClientTest.java`.
- **Decisiones/discrepancias:**
  - La lógica de `DocumentPackage.edit()` y `markReady()` permanece sin cambios en Issue 01 para no romper `DocumentConfigurationIntegrationTest` y `PackageAvailabilityTest` antes del Issue 02.
  - `WorkRevision.etag(Work)` no se modifica en Issue 01 (`updatedAt` es metadato de auditoría/listado).
  - La actualización de `AGENTS.md` tras la enmienda constitucional queda programada en Issue 08 según `plan.md` y el registro de `docs/constitution.md`.
- **Verificaciones:** `git diff --check` sin errores; verificación de espacios finales y fin de línea en archivos nuevos sin seguimiento sin defectos; `./mvnw test` y `mvn -o test` bloqueados por entorno (detalle en tabla de sección 4).
- **Fallos e intentos corregidos:**
  - `./mvnw test` falló al intentar descargar `apache-maven-3.8.7-bin.zip` desde `repo.maven.apache.org` (sin conectividad externa).
  - `mvn -o test` falló al resolver `org.springframework.boot:spring-boot-dependencies:pom:4.1.1` porque no está en `~/.m2/repository`.
  - El entorno dispone de OpenJDK 21 (`pom.xml` requiere `<java.version>25</java.version>`) y no tiene imágenes Docker cacheadas (`docker images` vacío) para ejecutar Testcontainers (`postgres:18-alpine`) offline.
- **Aceptación manual:** Pendiente (en conjunto con el resto de la spec y comprobaciones técnicas).
- **Riesgos y tareas abiertas:** no se ha compilado ni ejecutado la suite Java/Testcontainers contra las ediciones del Issue 01; cualquier error de compilación o de restricción PostgreSQL en `V28` solo se detectará al correr `./mvnw test` en un entorno con JDK 25, dependencias Maven resueltas y Docker operativo.
- **Siguiente paso autorizado:** validar Issue 01 en un entorno con JDK 25, `~/.m2` poblado y Docker (`./mvnw test` + `ReactUiDomainAlignmentMigrationIntegrationTest`), revisar y aprobar integración a `refactor/spec-004` antes de iniciar el Issue 02 (`feat/02-server-api-contracts`).

### 2026-12-08 — Configuración del entorno de pruebas en VM, corrección de 3 pruebas y verificación completa del Issue 01

- **Objetivo y autorización:** habilitar el entorno de ejecución y pruebas en la VM tras la activación de modo Turbo (`vm-env-turbo`), resolver los fallos detectados en la suite Java, completar la verificación integral del Issue 01 (`CA-01`) y dejarlo listo para commit local e integración `--no-ff` en `refactor/spec-004` sin tocar `main` (`local-git-flow`, `spec-004-cont`).
- **Rama/estado inicial:** `feat/01-base-v28-schema-compat` con cambios locales sin confirmar de Issue 01 (`f17364c`).
- **Cambios:**
  - **Entorno de pruebas configurado en la VM:**
    - Eclipse Temurin JDK `25.0.5.1+2-LTS` en `/home/antigravity/.local/jdk-25`.
    - Entorno virtual Python `/home/antigravity/.venvs/brica-docx` con dependencias de `brica-server/src/main/python/requirements.txt` (`docxtpl==0.20.2`, `python-docx==1.2.0`, `Jinja2==3.1.6`, `lxml==6.0.2`, `MarkupSafe==3.0.3`, `typing_extensions==4.15.0`).
    - Paquetes del sistema instalados (`apt-get`): `libreoffice-writer` (`24.2.7.2`), `fonts-liberation`, `fonts-dejavu-core`, `fontconfig`, `bubblewrap`, `libseccomp2`, `tesseract-ocr`, `tesseract-ocr-eng` y `tesseract-ocr-spa`.
    - Imagen Docker descargada: `postgres:18-alpine`; caché `~/.m2/repository` poblada; Node `v22.23.5`, `npm 12.2.2` y navegadores Playwright disponibles.
  - **Correcciones en pruebas (`brica-server`):**
    - `brica-server/src/test/java/com/brica/documents/infrastructure/DocumentConfigurationIntegrationTest.java` (líneas 693 y 724): reemplazo del literal `"Draft"` por `uniqueName("Draft_")` para evitar colisión entre pruebas con el índice único global `uq_package_active_name` introducido en `V28` (`work_id IS NULL AND deleted_at IS NULL`), manteniendo intactas las aserciones de unicidad exacta (`"Paquete"`, `"paquete"`, `" Paquete "`).
    - `brica-server/src/test/java/com/brica/generation/application/GenerationServiceTest.java` (líneas 205–220): asignación de `id = 1L` vía `ReflectionTestUtils` al mock `generations.add(any())` con `when(generations.documents(1L))` y reemplazo de `"fp"` por `"a".repeat(64)` para satisfacer las invariantes de `GeneratedDocument`/`DocumentGeneration` en pruebas unitarias ya rotas desde `main` (`f9f42bc`).
    - `brica-server/src/test/java/com/brica/documents/infrastructure/ReferenceFieldPersistenceIntegrationTest.java` (líneas 198–232): uso de `Executors.newVirtualThreadPerTaskExecutor()` en lugar de `ForkJoinPool.commonPool()` en `shouldTranslateConcurrentDuplicateKeyAndKeepOneDefinition`, evitando deadlock en hosts de 2 vCPU (`parallelism = 1`).
- **Decisiones/discrepancias:**
  - En `GenerationServiceTest`, las dos pruebas fallaron por defectos preexistentes en `main` (`f9f42bc`), no introducidos por `V28`; se corrigieron únicamente las configuraciones de prueba sin alterar `GenerationService` ni el dominio de generación.
  - Se observó que en el clon actual de la VM solo existe localmente la rama `refactor/spec-004` (además de `feat/01-base-v28-schema-compat`), estando el commit base `main` (`f9f42bc`) como ancestro intacto de `refactor/spec-004`.
- **Verificaciones:**
  - `/home/antigravity/.venvs/brica-docx/bin/python -m unittest discover -s brica-server/src/test/python -v`: `20/20` aprobadas (`1.276 s` post-ajustes; `1.337 s` en la primera corrida).
  - `./mvnw -pl brica-server --no-transfer-progress -Dtest=DocumentConfigurationIntegrationTest,GenerationServiceTest,ReferenceFieldPersistenceIntegrationTest test`: `48/48` aprobadas (`33 + 6 + 9`, `0` fallos, `0` errores, `02:19 min`).
  - `./mvnw --no-transfer-progress test` final tras las correcciones: **`BUILD SUCCESS`** (`05:04 min`): `brica-server` (`280` pruebas, `0` fallos, `0` errores, `4` omitidas esperadas por `cgroup v2`: `3` en `IsolatedSourceProcessorTest` y `1` en `ExtractionFlowIntegrationTest`, incluyendo `ReactUiDomainAlignmentMigrationIntegrationTest` `3/3`, `ClientRevisionTest` `2/2`, `ReferenceFieldPersistenceIntegrationTest` `9/9`, `DocumentConfigurationIntegrationTest` `33/33`, `GenerationServiceTest` `6/6`, `ReferenceFieldTest` `10/10`, `TypedReferenceValueTest` `4/4`, `DocumentTemplateTest` `3/3`); `brica-client` (`45` pruebas, `0` fallos, `0` errores, incluyendo `DocumentsApiClientTest` `7/7`).
  - `git diff --check` sin errores y validación Python de fin de línea/espacios en archivos sin seguimiento aprobada.
- **Fallos e intentos corregidos:**
  - La primera ejecución de `./mvnw --no-transfer-progress test` en `brica-server` con el entorno ya habilitado produjo `280` pruebas: `1` fallo (`ReferenceFieldPersistenceIntegrationTest#shouldTranslateConcurrentDuplicateKeyAndKeepOneDefinition` línea 204 por `ForkJoinPool.commonPool()` en 2 vCPU) y `4` errores (`DocumentConfigurationIntegrationTest` líneas 693 y 724 por `uq_package_active_name` sobre `"Draft"`, y `GenerationServiceTest` líneas 207 y 218 preexistentes desde `f9f42bc`), todos corregidos y revalidados con la suite completa en verde.
- **Aceptación manual:** Pendiente (se ejecutará en conjunto al completar Issues 02–08 en Windows + Microsoft Word).
- **Riesgos y tareas abiertas:** ninguno abierto para Issue 01; resta confirmar commit local en `feat/01-base-v28-schema-compat`, fusionar `--no-ff` en `refactor/spec-004` y planificar e implementar Issues 02–08.
- **Siguiente paso autorizado:** crear commit local de Issue 01 en `feat/01-base-v28-schema-compat`, fusionar localmente con `--no-ff` hacia `refactor/spec-004` y planificar Issue 02 (`feat/02-server-api-contracts`).

### 2026-12-08 — Cierre Issue 01 e implementación y verificación del Issue 02 (`feat/02-server-api-contracts`)

- **Objetivo y autorización:** integrar Issue 01 localmente hacia `refactor/spec-004` y ejecutar Issue 02 (`CA-05`, `CA-07`–`CA-09`, `CA-12`–`CA-16`, `CA-18`–`CA-21`, `CA-23`–`CA-25`) exponiendo los contratos API en `brica-server` sin romper `brica-client` ni alterar `V1`–`V28` (`spec-004-cont`, `local-git-flow`).
- **Rama/estado inicial:** commit local en `feat/01-base-v28-schema-compat` (`b51e228`), merge `--no-ff` hacia `refactor/spec-004` (`cd01784`) y creación de la rama limpia `feat/02-server-api-contracts`.
- **Cambios:**
  - **Validación compartida, errores y límites documentales:**
    - `brica-server/src/main/java/com/brica/server/shared/validation/domain/InputRules.java`: `VALID_NAME` admite espacios internos, acentos, `ñ`, dígitos con al menos una letra y guiones; `VALID_CLIENT_NAME` admite además `.` y `,`.
    - `brica-server/src/main/resources/application.yml` y `PythonDocxAnalyzer.java`: límites alineados a `10 MiB` (`10485760`) y `80 MiB` descomprimido (`83886080`).
    - `DocumentException.java` y `ApiExceptionHandler.java`: `INVALID_TEMPLATE` adjunta `diagnostics[]` al `ProblemDetail` y `uq_package_active_name` mapea a `409 PACKAGE_NAME_IN_USE`.
  - **Clientes (`com.brica.clients`):** `ClientContactRequest.java`, `ClientView.java`, `RegisterClientRequest.java`, `UpdateClientRequest.java`, `ClientStore.java`, `JpaClientStore.java` (validación positiva de `linkedPackageIds`, invariante de plantilla por cliente en enlace M:N y `OPTIMISTIC_FORCE_INCREMENT` al cambiar contactos), `ListClientsService.java` (`search`), `ConsultClientService.java` (`getView`), `RegisterClientService.java` / `UpdateClientService.java` (control de `DOCUMENT_CONFIG_ADMIN` cuando se envía `linkedPackageIds`, contactos en `ETag`), `ClientResponse.java` y `ClientController.java` (`?q=`, `X-Total-Count`, `ETag`).
  - **Obras (`com.brica.works`):** `WorkView.java`, `WorkStore.java`, `JpaWorkStore.java` (`search` con `JOIN FETCH`, búsqueda por nombre/cliente/`id`, filtro `clientId`, conteo total y consulta batch sin N+1 de `hasPendingDocs`), `WorkAttachmentService.java` (actualización de `updatedAt` en carga y baja de adjuntos), `ListWorksService.java`, `ConsultWorkService.java`, `CorrectWorkService.java`, `DocumentInformationService.java`, `WorkResponse.java` (`clientName`, `clientDeleted`, `status`, `updatedAt`, `hasPendingDocs`) y `WorkController.java` (`X-Total-Count` y `ETag` en `POST /works`).
  - **Documentos (`com.brica.documents`):** `DocumentPackage.java`, `DocumentConfigurationStore.java`, `JpaDocumentConfigurationStore.java` (consultas M:N `:client MEMBER OF p.linkedClientIds`, orden `pinned DESC, name ASC, id ASC` y `?q=`), `PackageReadiness.java` (recalculo automático de `ready` en `CONFIRMED`), `DocumentPackageService.java` (`pin`, `updateClients`, `createTemplate` con `clientId=null, workId=null` en paquetes M:N), `DocumentPackageController.java` (`PUT /{id}/pin`, `PUT /{id}/clients`, `X-Total-Count`, `?q=`), `DocumentSelectionService.java`, `TemplateManagementService.java` (`registeredAt`), `RegisterTemplateVersionService.java` (`registerDirect` en 1 paso con recuperación idempotente de `PENDING`, verificación de `COMPLETED` y `400 INVALID_TEMPLATE` con `diagnostics[]`), `TemplateController.java` (`POST /versions/direct`, `documentType` opcional), `ReferenceFieldStore.java`, `JpaReferenceFieldStore.java` (`search`/`count` por `{{CLAVE}}`, `visibleName` y `description`), `ListReferenceFieldsService.java` (`get`/`search`), `RegisterReferenceFieldService.java`, `UpdateReferenceFieldService.java` (protección `409 SYSTEM_REFERENCE_FIELD_PROTECTED` en `WORK`/`CLIENT` y edición de descripción) y `ReferenceFieldController.java` (`X-Total-Count`, `?q=`, `GET /{id}`, `systemDefined`, `@Size(150)`).
  - **Generación e historial (`com.brica.generation`):** `GenerationStore.java` y `JpaGenerationStore.java` (`listFinalizedHistory`, `countFinalizedHistory` y carga batch `documentsForGenerations`), `GenerationService.java` (`validFor` ampliado a `NUMBER` y `EMAIL`, `listHistory`, `outputPreview` leyendo bytes inmutables dentro de TX y renderizando PNG con LibreOffice fuera de TX sin `DraftDocumentLabeler`), `GenerationHistoryController.java` (`GET /api/v1/generations?page=&size=&includeDeleted=` con `X-Total-Count`) y `DocumentGenerationController.java` (`GET /{id}/documents/{documentId}/output-preview`).
  - **Pruebas actualizadas y nuevas (`brica-server/src/test/java`):** actualizadas `NameRulesTest.java`, `ClientValidationTest.java`, `ClientControllerTest.java`, `WorkControllerTest.java`, `ReferenceFieldServicesTest.java`, `DocumentGenerationControllerTest.java`, `GenerationServiceTest.java`, `ReferenceFieldPersistenceIntegrationTest.java` y `DocumentConfigurationIntegrationTest.java`; añadida la suite integral `Spec004ApiContractsIntegrationTest.java` con Testcontainers PostgreSQL 18, sesiones HTTP reales, Python y LibreOffice.
- **Decisiones/discrepancias:**
  - En `UpdateReferenceFieldService.delete(id)`, la protección `SYSTEM_REFERENCE_FIELD_PROTECTED` (`WORK`/`CLIENT`) se evalúa antes de intentar la eliminación en BD (`REFERENCE_FIELD_IN_USE`), por lo que el bloqueo histórico de vínculos (`template_version_fields_field_id_fkey`) aplica sobre campos `ADDITIONAL` vinculados a versiones.
- **Verificaciones:**
  - `./mvnw -pl brica-server --no-transfer-progress test-compile`: `BUILD SUCCESS` (`188` fuentes main + `71` test, `11.390 s`).
  - `/home/antigravity/.venvs/brica-docx/bin/python -m unittest discover -s brica-server/src/test/python -v`: `20/20 OK` (`1.800 s`).
  - `./mvnw -pl brica-server --no-transfer-progress -Dtest=NameRulesTest,...,Spec004ApiContractsIntegrationTest test` (primera corrida focalizada): `86` pruebas (`84` aprobadas, `100%` en `Spec004ApiContractsIntegrationTest`; `2` fallos heredados en `DocumentConfigurationIntegrationTest` corregidos).
  - `./mvnw -pl brica-server --no-transfer-progress -Dtest=DocumentConfigurationIntegrationTest test` (post-corrección): `33/33 OK` (`01:14 min`).
  - `./mvnw --no-transfer-progress verify`: **`BUILD SUCCESS`** (`06:01 min`): `brica-server` (`289` pruebas, `0` fallos, `0` errores, `4` omitidas esperadas por `cgroup v2`), `brica-client` (`45` pruebas, `0` fallos, `0` errores).
  - `git diff --check`, verificación de ausencia de cambios en `db/migration/V1..V28` y revisión Python de fin de línea/espacios en archivos nuevos: aprobados (`0` errores).
- **Fallos e intentos corregidos:**
  - `DocumentConfigurationIntegrationTest#shouldAppendSeveralTemplatesBeforeAndAfterConfirmationWithoutReplacingExistingOnes` (línea 329) falló con `412 STALE_PACKAGE` porque al registrar la primera versión de la tercera plantilla, `PackageReadiness.recalculate` actualizó `ready` de `false` a `true` incrementando la revisión del paquete; se recargó el paquete tras registrar la versión afirmando `refreshed.ready()`.
  - `DocumentConfigurationIntegrationTest#shouldRegisterImmutableVersionsReplayOriginalResponseAndProtectLinkedFields` (línea 606) esperó `REFERENCE_FIELD_IN_USE` al intentar borrar un campo del sistema (`NOMBRE_OBRA`/`NOMBRE_CLIENTE`); se actualizó a `SYSTEM_REFERENCE_FIELD_PROTECTED` (manteniendo la prueba SQL de FK inmediatamente anterior y la cobertura HTTP de `REFERENCE_FIELD_IN_USE` sobre campos `ADDITIONAL` en la línea 464).
- **Aceptación manual:** Pendiente (en conjunto con Issues 03–08 en Windows + Word).
- **Riesgos y tareas abiertas:** ninguno abierto para Issue 02; pendiente confirmar commit local en `feat/02-server-api-contracts`, integrar `--no-ff` en `refactor/spec-004` e iniciar planificación de Issue 03 (`feat/03-web-shell-auth`).
- **Siguiente paso autorizado:** confirmar commit local de Issue 02, fusionar localmente `--no-ff` en `refactor/spec-004` y continuar con Issue 03 (`feat/03-web-shell-auth`).

### 2026-12-08 — Integración del Issue 02 e implementación y verificación del Issue 03 (`feat/03-web-shell-auth`)

- **Integración previa:** Issue 02 confirmado en `e1ccdf1` e integrado `--no-ff` en `refactor/spec-004` (`e92f68b`). `feat/03-web-shell-auth` nace de `e92f68b`.
- **Servidor (`brica-server`):**
  - `SpaForwardController` reenvía a `index.html` las rutas de la SPA (`/`, `/login`, `/inicio`, `/clientes[/{id}]`, `/obras[/{id}[/{section}]]`, `/paquetes`, `/historial`, `/catalogo[/{id}[/{action}]]`, `/configuraciones`); los patrones excluyen segmentos con punto para no capturar recursos estáticos.
  - `SecurityConfiguration` permite `GET` anónimo sobre `/`, `/index.html`, `favicon.*`, `/assets/**` y las rutas SPA antes de `denyAll()`; `/api/v1/**` conserva autenticación por sesión, CSRF y `SecureTransportFilter`.
  - `SpaForwardAndSecurityTest` (con `src/test/resources/static/index.html`) cubre reenvío, rutas desconocidas/no `GET` denegadas, API protegida y rechazo HTTP sin TLS.
- **Cliente web (`brica-web/`, nuevo módulo npm):** Vite + React + TypeScript; tokens Stitch y fuentes locales (`@fontsource/*`, `material-symbols`); núcleo HTTP (`apiClient` con `ProblemDetail`, `queryClient`, `serverHealthClient`, `serverSession` con hidratación/rotación CSRF), navegación (`permissions`, `ProtectedRoute`), componentes UI base, utilidades compartidas, APIs/DTOs tipados de autenticación, clientes, obras, documentos y generación; `LoginPage`, `AppShell`, `HomePage` y 13 rutas con marcadores para Issues 04–07. `.gitignore` excluye `node_modules/`, `dist/`, `test-results/` y `playwright-report/`.
- **Verificación:**
  - `./mvnw -pl brica-server --no-transfer-progress -Dtest=SpaForwardAndSecurityTest,HealthEndpointTest test`: `3/3 OK` (`27.713 s`).
  - `./mvnw -pl brica-server --no-transfer-progress test`: **`BUILD SUCCESS`** (`291` pruebas, `0` fallos, `0` errores, `4` omitidas esperadas por `cgroup v2`, `05:58 min`).
  - En `brica-web/`: `npm run typecheck`, `npm run lint`, `npm test` (`5` archivos, `9/9` pruebas, `7.61 s`) y `npm run build` (`108` módulos, `2.87 s`): aprobados.
  - `git diff --check` y `git diff --cached --check` sobre archivos nuevos: aprobados; sin cambios en `V1`–`V28`.
- **Fallos e intentos corregidos:**
  - `SpaForwardAndSecurityTest` esperaba `426` para HTTP sin TLS; el servidor responde `400` con `code: "HTTPS_REQUIRED"` (comportamiento vigente de `SecureTransportFilter`); se ajustó la aserción.
  - `npm install` falló (`ETARGET`) con `globals@^26.0.0`, inexistente; se fijó `^16.0.0`.
  - `tsc` falló (`TS2307`) por ruta relativa errónea en `src/shared/formatters.ts`; corregida.
  - `AppShellAndHome.test.tsx` tuvo 2 fallos por coincidencias ambiguas de enlaces (barra lateral y tarjetas de Inicio); se acotaron con `within(navigation)`.
- **No verificado:** comprobación visual en Windows del shell React y E2E Playwright/`axe-core` (Issue 08). `brica-client` no se modificó en este issue, por lo que no se volvió a ejecutar su suite.
- **Aceptación manual:** Pendiente.
- **Siguiente paso autorizado:** commit en `feat/03-web-shell-auth`, `merge --no-ff` en `refactor/spec-004`, push a `origin` (`I03-push`) y continuar con Issue 04 (`feat/04-web-clients`).

### 2026-12-09 — Implementación y verificación del Issue 04 (`feat/04-web-clients`)

- **Base:** ramificado desde `refactor/spec-004` (`310830f`).
- **Cambios:**
  - `brica-web/src/clients/presentation/ClientsPage.tsx`: búsqueda en servidor (`?q=`), contador y paginación `X-Total-Count`, filas `42px` con acordeón expandible (chevron o fila) cargando obras registradas bajo demanda + contactos, clic en nombre abre Ficha en *Modo visualización*, acciones *Editar* y *Paquetes* filtradas por permiso.
  - `brica-web/src/clients/presentation/ClientDetailPage.tsx`: alta y consulta/edición (`?modo=editar`), razón social con `.`/`,`, bloque plegable opcional `documentName` preservando valor previo, obras registradas, contactos `0+` con validación de correo, visualización de `linkedPackages` sin requerir `DOCUMENT_CONFIG_ADMIN`, enlace M:N atómico `linkedPackageIds` al guardar con invalidación de caché (`clients`/`packages`/`works`/`generations`), recuperación `412` conservando captura y retorno `?returnTo=`.
  - `brica-web/src/App.tsx`: montadas rutas `/clientes`, `/clientes/nuevo` y `/clientes/:id`.
  - `brica-web/src/test/ClientsPages.test.tsx`: cobertura Vitest + RTL para `CA-05`–`CA-08`.
- **Verificación:** `npm run typecheck && npm run lint && npm test && npm run build` (`6` archivos / `12/12` pruebas, `118` módulos) y `git diff --check`: aprobados.
- **Fallos corregidos:** estrechamiento de tipos TS en cierre de prueba `ClientsPages.test.tsx`, coincidencia de URL `?page=0&size=50&clientId=10` y regex exacto `/^Enlazar paquete$/i` en prueba.
- **Siguiente paso:** commit en `feat/04-web-clients`, `merge --no-ff` en `refactor/spec-004` y continuar con Issue 05 (`feat/05-web-works`).

### 2026-12-09 — Integración del Issue 04 e implementación y verificación del Issue 05 (`feat/05-web-works`)

- **Integración previa:** Issue 04 confirmado en `4b22f71` e integrado `--no-ff` en `refactor/spec-004` (`eccac49`). `feat/05-web-works` nace de `eccac49`.
- **Cambios:**
  - `brica-web/src/works/application/useWorkWizardDraft.ts`: persistencia textual de borrador en `localStorage` con advertencia explícita de re-adjunto tras recarga y archivos `File` en memoria hasta Paso 5 (sin obras fantasma).
  - `brica-web/src/works/presentation/WorksPage.tsx`: buscador en servidor, filtro por cliente (buscable si `>50`), paginación `X-Total-Count`, insignias `Doc. pendiente`, `Cancelada` y `Cliente dado de baja` (deshabilitando *Exportar*), acordeón lazy-fetch de los 9 campos (MXN, IVA efectivo `16% ($...)`, `DD/MM/YYYY`, número `#id`) y campos adicionales (sin llamar `/reference-fields` si falta `DOCUMENT_CONFIG_ADMIN`).
  - `brica-web/src/works/presentation/WorkWizardPage.tsx`: *stepper* horizontal y acordeón de 5 pasos sincronizados, `Cliente*` solo lectura en edición, adjuntos ≤ `10 MiB`, IVA sugerido `16%`, bloque plegable *"Campos documentales opcionales"* preservando `amountBeforeTax`/`actualEndDate`/`documentName`, bloque dinámico *"Campos adicionales"*, Paso 4 con soporte `0` paquetes listos, guardado atómico recuperable (`POST /works` con `ETag` → `PUT /information` → `PUT /document-name` → `POST /attachments`, `If-Match` en edición) y retorno `?step=3&returnTo=`.
  - `brica-web/src/App.tsx` y `brica-web/src/test/WorksPages.test.tsx`.
- **Verificación:** `npm run typecheck && npm run lint && npm test && npm run build` (`7` archivos / `15/15` pruebas, `124` módulos) y `git diff --check`: aprobados sin fallos.
- **Siguiente paso:** commit en `feat/05-web-works`, `merge --no-ff` en `refactor/spec-004` y continuar con Issue 06 (`feat/06-web-documents`).

### 2026-12-09 — Integración del Issue 05 e implementación y verificación del Issue 06 (`feat/06-web-documents`)

- **Integración previa:** Issue 05 confirmado en `392bb2c` e integrado `--no-ff` en `refactor/spec-004` (`8eb09c6`). `feat/06-web-documents` nace de `8eb09c6`.
- **Cambios:**
  - `brica-web/src/documents/presentation/PackagesPage.tsx`: maestro-detalle con paginación `X-Total-Count`, fijado (`push_pin`) con `If-Match`, chips M:N de clientes (protegiendo paquetes legacy `workId != null`), alta/edición inline de paquetes (`CONFIRMED`) y plantillas (`Vigente`/`No vigente`), subida `.docx` en 1 paso con listado de `diagnostics[]`, renombrado inmutable sin archivo, descarga/*Guardar como* `.docx` fuente y bajas lógicas a estado vacío guiado.
  - `brica-web/src/documents/presentation/ReferenceCatalogPage.tsx`: buscador en servidor, tabla 4 columnas con `X-Total-Count`, protección de campos del sistema y baja en dos pasos para campos adicionales.
  - `brica-web/src/documents/presentation/ReferenceFieldFormPage.tsx`: recarga directa en edición (`GET /reference-fields/{id}`), normalización `{{CLAVE}}`, 5 tipos de dato, `key`/`type` de solo lectura en edición y etiqueta ≤ `150` caracteres.
  - `brica-web/src/App.tsx` y `brica-web/src/test/DocumentsPages.test.tsx`.
- **Verificación:** `npm run typecheck && npm run lint && npm test && npm run build` (`8` archivos / `17/17` pruebas, `129` módulos) y `git diff --check`: aprobados.
- **Fallos corregidos:** acceso indexado seguro bajo `noUncheckedIndexedAccess` en `PackagesPage.tsx`/`DocumentsPages.test.tsx` y regex exacto `/^Enlazar cliente$/i` en prueba.
- **Siguiente paso:** commit en `feat/06-web-documents`, `merge --no-ff` en `refactor/spec-004` y continuar con Issue 07 (`feat/07-web-generation-settings`).

### 2026-12-09 — Integración del Issue 06 e implementación y verificación del Issue 07 (`feat/07-web-generation-settings`)

- **Integración previa:** Issue 06 confirmado en `bbb2c6a` e integrado `--no-ff` en `refactor/spec-004` (`9766147`). `feat/07-web-generation-settings` nace de `9766147`.
- **Cambios:**
  - `brica-web/src/generation/application/useGenerationWorkflow.ts`: detección de borrador activo (`DRAFT`/`ERROR`), descarte con `If-Match` al cambiar paquete/plantillas, bloqueo in-flight, evaluación de conflictos `D-004b` y refresco automático (`GET`/`PUT .../review`) tras volver de *Completar en registro*.
  - `brica-web/src/generation/presentation/GenerationPage.tsx`: estado vacío con `0` paquetes listos, selección múltiple de plantillas, carrusel `Error X de N` enrutando *Completar en registro* por `origin` (`CLIENT` vs `WORK`/`ADDITIONAL`), confirmación idempotente y descargas `.docx`/`.zip` condicionadas por `GENERATED_DOCUMENT_DOWNLOAD`.
  - `brica-web/src/generation/presentation/PreviewPage.tsx`: supervivencia a recarga sin `?generationId`, carrusel de pestañas deseleccionable a estado vacío, visor PNG compilado, manejo `409 GENERATION_VALUES_INVALID` y descarga de borrador.
  - `brica-web/src/generation/presentation/HistoryPage.tsx`: maestro-detalle estrictamente `Solo lectura`, paginación global `X-Total-Count` (`FINALIZED`), filtro `includeDeleted`, visor PNG `output-preview` accesible a `Practicante` y descargas `.docx`/`.zip` según permiso.
  - `brica-web/src/settings/presentation/SettingsPage.tsx`: banner informativo descartable, selectores buscables, tarjetas filtradas por `WORKS_WRITE`/`CLIENTS_WRITE` y bajas lógicas en dos pasos (`If-Match` en cliente) sin `CIF`/`NIF`.
  - `brica-web/src/App.tsx` (13 rutas montadas sin placeholders) y `brica-web/src/test/GenerationAndSettingsPages.test.tsx`.
- **Verificación:** `npm run typecheck && npm run lint && npm test && npm run build` (`9` archivos / `21/21` pruebas, `136` módulos) y `git diff --check`: aprobados sin fallos.
- **Siguiente paso:** commit en `feat/07-web-generation-settings`, `merge --no-ff` en `refactor/spec-004` y continuar con Issue 08 (`chore/08-infra-docker-e2e-qa`).

### 2026-12-09 — Integración del Issue 07 e implementación y verificación del Issue 08 (`chore/08-infra-docker-e2e-qa`)

- **Integración previa:** Issue 07 confirmado en `fbd3e5f` e integrado `--no-ff` en `refactor/spec-004` (`95a2e9c`). `chore/08-infra-docker-e2e-qa` nace de `95a2e9c`.
- **Cambios:**
  - `brica-server/Dockerfile` y `.dockerignore`: etapa `node:22-bookworm-slim` (`web-build`) compilando `brica-web/dist` hacia `brica-server/src/main/resources/static`, instalación de `libreoffice-writer`, `fonts-liberation`, `fonts-dejavu-core` y `fontconfig` (`--no-install-recommends` + `fc-cache -f`) y `ENV HOME=/tmp` para ejecución bajo `USER 10001:10001`.
  - `brica-web/`: instalación de `@playwright/test` y `@axe-core/playwright`, script `test:e2e`, exclusión de `e2e/**` en Vitest (`vite.config.ts`), `playwright.config.ts`, `e2e/stitch-and-a11y.spec.ts` (auditoría de las 13 vistas a `1280×800` y `1280×1024`: `0` overflow horizontal, sidebar `220px`, filas `≥ 42px`, foco por teclado y `0` violaciones críticas/serias en `axe-core`) y `e2e/fullstack-smoke.spec.ts` (ejecutable contra servidor real con `BRICA_E2E_LIVE=true`).
  - Correcciones de accesibilidad detectadas por `axe-core` en `brica-web/src/generation/presentation/HistoryPage.tsx`: extracción del botón de descarga `.docx` fuera de `role="tablist"` (`aria-required-children`) y sustitución de `aria-label` divergente por `title` (`label-content-name-mismatch`, WCAG 2.5.3).
  - Documentación operativa actualizada: `AGENTS.md`, `DESIGN.md`, `PRODUCT.md` y `README.md` (incluyendo paso opcional de copia de `brica-web/dist` a `static/` para `spring-boot:run` fuera de Docker sin Vite).
- **Verificación integral:**
  - `docker compose --env-file .env.example build brica-server`: **Image `brica-dev-brica-server:latest` Built**; verificado en contenedor `uid=10001`, `HOME=/tmp`, `LibreOffice 24.2.7.2` y `BOOT-INF/classes/static/index.html` + fuentes locales dentro de `/app/app.jar`.
  - `./mvnw --no-transfer-progress verify`: **`BUILD SUCCESS`** (`06:30 min`) — `brica-server`: `291` pruebas, `0` fallos, `0` errores, `4` omitidas esperadas por `cgroup v2`; `brica-client`: `45/45 OK`.
  - `/home/antigravity/.venvs/brica-docx/bin/python -m unittest discover -s brica-server/src/test/python -v`: `20/20 OK` (`2.104 s`).
  - En `brica-web/`: `npm run typecheck && npm run lint && npm test` (`9` archivos / `21/21`), `npm run build` (`136` módulos) y `npm run test:e2e` (`3/3` aprobados en `1.0m`, `1` live smoke omitido sin `BRICA_E2E_LIVE=true`).
  - `git diff --check`: `0` errores; `0` migraciones `V1`–`V28` modificadas.
- **Siguiente paso:** commit en `chore/08-infra-docker-e2e-qa`, `merge --no-ff` en `refactor/spec-004` y presentar lista de verificación manual Windows + Microsoft Word para aceptación del responsable (y confirmación antes de `git push` o PR hacia `main`).

## 4. Verificación acumulada

| Fecha | Comando/escenario | Resultado | Alcance y límites |
|---|---|---|---|
| 2026-12-08 | `git status --short --branch` (post-reversión) | Aprobado | Confirmó limpieza completa del primer intento antes de recrear `feat/01-base-v28-schema-compat` desde `f17364c` |
| 2026-12-08 | `git diff --check` | Aprobado (0 errores) | Cubre todos los archivos rastreados modificados en `feat/01-base-v28-schema-compat`; no cubre compilación ni archivos sin seguimiento |
| 2026-12-08 | Revisión Python de espacios finales y `\n` en archivos nuevos sin seguimiento | Aprobado (`trailing_ws_lines=[]`, `ends_with_nl=True`) | Cubre `V28__react_ui_domain_alignment.sql`, `ClientContact.java`, `ClientRevisionTest.java`, `ReactUiDomainAlignmentMigrationIntegrationTest.java` y `review.md` |
| 2026-12-08 | `./mvnw test` | Bloqueado por entorno | `wget` no pudo descargar `apache-maven-3.8.7-bin.zip` sin salida a `repo.maven.apache.org` |
| 2026-12-08 | `mvn -o test` | Bloqueado por entorno | Faltó `org.springframework.boot:spring-boot-dependencies:pom:4.1.1` en `~/.m2/repository`; además la VM tiene OpenJDK 21 frente a Java 25 en `pom.xml` |
| 2026-12-08 | `ReactUiDomainAlignmentMigrationIntegrationTest` / `./mvnw -pl brica-client test` | No ejecutado (bloqueado) | Pendiente de JDK 25, caché/acceso Maven e imagen Docker `postgres:18-alpine` |
| 2026-12-08 | `/home/antigravity/.venvs/brica-docx/bin/python -m unittest discover -s brica-server/src/test/python -v` | Aprobado (`20/20 OK`, `1.276 s`) | Suite Python documental tras configurar entorno aislado `brica-docx` |
| 2026-12-08 | `./mvnw --no-transfer-progress test` (primera ejecución tras configurar entorno VM) | Fallido (`brica-server`: `280` run, `1` failure, `4` errors, `4` skipped; `brica-client`: `45/45` OK) | Detectó colisión `"Draft"` con `uq_package_active_name` (`2`), `GenerationServiceTest` preexistente (`2`) y deadlock `commonPool` en 2 vCPU (`1`) |
| 2026-12-08 | `./mvnw -pl brica-server --no-transfer-progress -Dtest=DocumentConfigurationIntegrationTest,GenerationServiceTest,ReferenceFieldPersistenceIntegrationTest test` | Aprobado (`48/48`, `0` fallos, `0` errores, `02:19 min`) | Validó las 3 clases corregidas con Testcontainers PostgreSQL 18 |
| 2026-12-08 | `./mvnw --no-transfer-progress test` (final post-correcciones Issue 01) | **`BUILD SUCCESS`** (`brica-server`: `280` run / `0` fail / `0` err / `4` skipped `cgroup v2`; `brica-client`: `45/45`, `05:04 min`) | Cobertura completa unitaria y Testcontainers (incluye `ReactUiDomainAlignmentMigrationIntegrationTest` `3/3` y `ClientRevisionTest` `2/2`); `4` omitidas esperadas sin `cgroup v2` delegada |
| 2026-12-08 | `git diff --check` (post-correcciones de prueba Issue 01) | Aprobado (`0` errores) | Cubre todos los archivos rastreados modificados previos al commit `b51e228` |
| 2026-12-08 | `/home/antigravity/.venvs/brica-docx/bin/python -m unittest discover -s brica-server/src/test/python -v` (Issue 02) | Aprobado (`20/20 OK`, `1.800 s`) | Suite Python documental vigente con contratos de Issue 02 |
| 2026-12-08 | `./mvnw -pl brica-server --no-transfer-progress -Dtest=NameRulesTest,...,Spec004ApiContractsIntegrationTest test` (Issue 02) | Fallido (`86` run, `1` failure, `1` error, `03:21 min`) | Detectó 2 aserciones heredadas en `DocumentConfigurationIntegrationTest` (línea 329 revisión tras `ready=true` automático y línea 606 código `SYSTEM_REFERENCE_FIELD_PROTECTED`) |
| 2026-12-08 | `./mvnw -pl brica-server --no-transfer-progress -Dtest=DocumentConfigurationIntegrationTest test` | Aprobado (`33/33`, `0` fallos, `0` errores, `01:14 min`) | Confirma corrección completa de la suite `DocumentConfigurationIntegrationTest` |
| 2026-12-08 | `./mvnw --no-transfer-progress verify` (Issue 02 completo) | **`BUILD SUCCESS`** (`brica-server`: `289` run / `0` fail / `0` err / `4` skipped `cgroup v2`, `05:51 min`; `brica-client`: `45/45`, `10.162 s`; total `06:01 min`) | Verificación integral de ambos módulos con Testcontainers PostgreSQL 18, Python, LibreOffice y empaquetado Maven |
| 2026-12-08 | `git diff --check` + revisión de migraciones y archivos sin seguimiento (Issue 02) | Aprobado (`0` errores, `NO_MIGRATIONS_MODIFIED`, `HYGIENE_OK 5`) | Verifica formato limpio, ausencia de ediciones en `V1`–`V28` y cierre con salto de línea |
| 2026-12-08 | `./mvnw -pl brica-server --no-transfer-progress -Dtest=SpaForwardAndSecurityTest,HealthEndpointTest test` (Issue 03, primera ejecución) | Fallido (`1` fallo) | Aserción `426` frente a `400 HTTPS_REQUIRED` vigente; corregida la prueba |
| 2026-12-08 | `./mvnw -pl brica-server --no-transfer-progress -Dtest=SpaForwardAndSecurityTest,HealthEndpointTest test` (Issue 03) | Aprobado (`3/3`, `27.713 s`) | Reenvío SPA, seguridad de rutas estáticas/API y transporte |
| 2026-12-08 | `./mvnw -pl brica-server --no-transfer-progress test` (Issue 03) | **`BUILD SUCCESS`** (`291` run / `0` fail / `0` err / `4` skipped `cgroup v2`, `05:58 min`) | Suite completa del servidor con Testcontainers PostgreSQL 18; `brica-client` sin cambios en este issue |
| 2026-12-08 | `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` en `brica-web/` (Issue 03) | Aprobado (Vitest `5` archivos / `9/9`; build `108` módulos) | Tras corregir `globals`, ruta de `formatters.ts` y 2 pruebas ambiguas; no sustituye la comprobación visual ni E2E |
| 2026-12-08 | `git diff --check` / `git diff --cached --check` (Issue 03) | Aprobado (`0` errores) | Archivos rastreados y nuevos del Issue 03; sin cambios en `V1`–`V28` |
| 2026-12-08 | `git push origin refactor/spec-004 feat/01-… feat/02-… feat/03-…` (tras `git fetch`, avance rápido confirmado) | Fallido (`403 Permission denied`) | La cuenta tiene permiso `push` en el repositorio, pero la credencial conectada a la VM no permite escritura; ramas conservadas en local (`refactor/spec-004` `ahead 7`) |
| 2026-12-09 | `git push origin refactor/spec-004 feat/01-… feat/02-… feat/03-…` (tras reinstalar la app de GitHub) | Aprobado | `refactor/spec-004` `f17364c..f272e72`; ramas `feat/01`–`feat/03` creadas en `origin`; `main` sin cambios |
| 2026-12-09 | `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + `git diff --check` (Issue 04) | Aprobado (Vitest `6` archivos / `12/12`; build `118` módulos) | Cubre `CA-05`–`CA-08` (`ClientsPage`, `ClientDetailPage`) tras ajustar 2 selectores de prueba |
| 2026-12-09 | `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + `git diff --check` (Issue 05) | Aprobado (Vitest `7` archivos / `15/15`; build `124` módulos) | Cubre `CA-09`–`CA-13` (`WorksPage`, `WorkWizardPage`, `useWorkWizardDraft`) |
| 2026-12-09 | `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + `git diff --check` (Issue 06) | Aprobado (Vitest `8` archivos / `17/17`; build `129` módulos) | Cubre `CA-14`–`CA-19` (`PackagesPage`, `ReferenceCatalogPage`, `ReferenceFieldFormPage`) |
| 2026-12-09 | `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` + `git diff --check` (Issue 07) | Aprobado (Vitest `9` archivos / `21/21`; build `136` módulos) | Cubre `CA-20`–`CA-25` (`useGenerationWorkflow`, `GenerationPage`, `PreviewPage`, `HistoryPage`, `SettingsPage`) |
| 2026-12-09 | `npm run test:e2e` en `brica-web/` (Issue 08, intentos 1 y 2) | Fallido (`2` violaciones `axe-core` en `09 Historial`) | Detectó `aria-required-children` en `role="tablist"` y `label-content-name-mismatch` (WCAG 2.5.3); ambos corregidos en `HistoryPage.tsx` |
| 2026-12-09 | `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e` (Issue 08 final) | Aprobado (Vitest `9/9` / `21/21`; Playwright + `axe-core` `3/3` en `1.0m`, `1` live smoke omitido) | 13 rutas auditadas en `1280×800` y `1280×1024`: `0` overflow, sidebar `220px`, filas `≥ 42px`, teclado `Tab` y `0` violaciones críticas/serias `axe-core` |
| 2026-12-09 | `docker compose --env-file .env.example build brica-server` + inspección runtime contenedor (Issue 08) | Aprobado (`brica-dev-brica-server:latest`) | Confirmó SPA en `BOOT-INF/classes/static/index.html`, `LibreOffice 24.2.7.2`, `HOME=/tmp` y `uid=10001` |
| 2026-12-09 | `./mvnw --no-transfer-progress verify` + Python `unittest` + `git diff --check` (Issue 08 final) | **`BUILD SUCCESS`** (`brica-server` `291/0/0/4`; `brica-client` `45/45`, `06:30 min`; Python `20/20`, `2.104 s`) | Cierre técnico completo del monorepo sin ediciones en `V1`–`V28` |

## 5. Cierre de aceptación

- **Criterios aceptados con evidencia:** ninguno todavía (sujeto a recorrido manual Windows + Microsoft Word por el responsable).
- **Criterios verificados técnicamente (`CA-01`–`CA-27` en capa automatizada):**
  - `CA-01` (Issue 01): migración `V28` (BD vacía y desde `V27`), entidades, `ClientRevision`, `ReferenceValue` 5 tipos y compatibilidad `brica-client` (`45/45`).
  - `CA-02`–`CA-04` (Issue 03): SPA mismo origen, fallback multi-segmento, sesión/CSRF en login/recarga `F5`/logout, matriz de permisos y salud del servidor.
  - `CA-05`–`CA-08` (Issues 02 y 04): Clientes y Ficha de cliente (visualización/edición, contactos `0+`, `documentName`, M:N atómico, `If-Match` `412`, `X-Total-Count`).
  - `CA-09`–`CA-13` (Issues 02 y 05): Obras y Asistente de 5 pasos (`Doc. pendiente`, `Cancelada`, `clientDeleted`, acordeón lazy-fetch 9 campos + IVA `16%` MXN, borrador local y guardado atómico recuperable con `ETag`/`If-Match`).
  - `CA-14`–`CA-19` (Issues 02 y 06): Paquetes (fijado `push_pin`, M:N, `.docx` en 1 paso con `diagnostics[]`, renombrado inmutable, descarga/*Guardar como* fuente) y Catálogo documental (`5` tipos, `{{CLAVE}}`, `key`/`type` solo lectura en edición, protección `409`).
  - `CA-20`–`CA-25` (Issues 02 y 07): Generación (`D-004b`, carrusel *Completar en registro* por `origin`, auto-refresco), Previsualización PNG compilada (`409 INVALID`), Historial global `Solo lectura` (`includeDeleted`, `output-preview`, descargas condicionadas) y Configuraciones (bajas lógicas en 2 pasos con `If-Match`).
  - `CA-26`–`CA-27` (Issue 08, automatizado): Docker multi-etapa (Node 22 + LibreOffice `24.2.7.2` + `HOME=/tmp`), 13 vistas a `1280×800` y `1280×1024` con `0` overflow, sidebar `220px`, filas `≥ 42px` y `0` violaciones críticas/serias `axe-core`.
- **Lista de verificación manual pendiente (Windows + Chromium/Edge + Microsoft Word):**
  1. Levantar `docker compose up -d --build brica-server` (con `BRICA_ALLOW_HTTP=true` solo local), crear cuentas `Gerencial`, `Administrativo`, `Practicante` e `Invitado` vía `security-admin` y recorrer permisos por rol (`CA-04`).
  2. Validar visualmente las 13 vistas en `1280×800` y `1280×1024` contrastando contra `specs/004-react-desktop-ui/stitch/` y navegación completa solo con teclado (`CA-26`, `CA-27`).
  3. Ciclo Word (`CA-28`): descargar copia `.docx` fuente desde `/paquetes` (*Guardar como*), editar en Microsoft Word conservando marcadores `{{CLAVE}}`, subir como nueva versión en 1 paso, previsualizar PNG, confirmar generación y abrir borrador, `.docx` definitivo y `.zip` en Word verificando sustitución íntegra (incluidos campos adicionales) y ausencia de marcadores pendientes en definitivos.
- **Riesgos residuales y operación/despliegue no cubiertos:** pruebas con delegación `cgroup v2` (`3` casos en `IsolatedSourceProcessorTest` y `1` en `ExtractionFlowIntegrationTest`) omitidas en este contenedor VM; `e2e/fullstack-smoke.spec.ts` listo para ejecutarse con `BRICA_E2E_LIVE=true` contra contenedor levantado; integración a `main` (`f9f42bc`) pendiente de aceptación manual del responsable.
- **Confirmación del responsable y fecha, si aplica:** Pendiente.
