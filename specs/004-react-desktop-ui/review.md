# Seguimiento de implementación — Spec 004

**Inicio:** 2026-12-08 · **Última actualización:** 2026-12-08
**Rama observada:** `feat/01-base-v28-schema-compat`
**Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)

> Registro factual. Distingue código presente, verificación técnica y aceptación funcional. Añade entradas cronológicas; no borres fallos ni presentes tareas pendientes como completadas.

## 1. Estado general

**Estado:** En curso

**Issue 01** (`feat/01-base-v28-schema-compat`, desde `refactor/spec-004` en `f17364c`) **verificado técnicamente** tras configurar el entorno completo de pruebas en la VM (Temurin JDK 25, Python venv, LibreOffice, dependencias Maven y `postgres:18-alpine`), corregir 3 fallos detectados en la suite de servidor y completar `./mvnw --no-transfer-progress test` (`brica-server`: `280` pruebas, `0` fallos, `0` errores, `4` omitidas esperadas por `cgroup v2`; `brica-client`: `45` pruebas, `0` fallos, `0` errores), `python3 -m unittest` (`20/20`) y `git diff --check`. Listo para commit local e integración `--no-ff` a `refactor/spec-004` y posterior planificación del Issue 02. La aceptación global de Spec 004 queda pendiente hasta completar los Issues 02–08 y las verificaciones manuales en Windows + Word.

| Criterio/fase | Estado | Evidencia | Pendiente/bloqueo |
|---|---|---|---|
| Issue 01 · `CA-01` (Base `V28`, entidades, `v1.1.0`, Jackson `brica-client`) | Verificado técnicamente | Enmienda `v1.1.0` en `docs/constitution.md`, `V28__react_ui_domain_alignment.sql`, entidades JPA, `ClientRevision`, `ReferenceValue` y compatibilidad Jackson probados con `./mvnw --no-transfer-progress test` (`brica-server` `280` pruebas / `0` fallos / `0` errores / `4` omitidas `cgroup v2`, incluyendo `ReactUiDomainAlignmentMigrationIntegrationTest` `3/3` y `ClientRevisionTest` `2/2`; `brica-client` `45/45`), Python `unittest` (`20/20`) y `git diff --check` | Aceptación global de Spec 004 al finalizar Issues 02–08 y recorrido manual Windows + Word |
| Issue 02 · `CA-05`, `CA-07`–`CA-09`, `CA-12`–`CA-16`, `CA-18`–`CA-21`, `CA-23`–`CA-25` (Contratos API) | Pendiente | — | Requiere commit e integración de Issue 01 en `refactor/spec-004` |
| Issue 03 · `CA-02`, `CA-03`, `CA-04` (Shell React, SPA fallback, CSRF, permisos e Inicio) | Pendiente | — | Requiere cierre e integración de Issue 02 |
| Issue 04 · `CA-05`, `CA-06`, `CA-07`, `CA-08` (Clientes y Ficha de cliente) | Pendiente | — | Requiere Issue 03 |
| Issue 05 · `CA-09`–`CA-13` (Obras y asistente de 5 pasos) | Pendiente | — | Requiere Issue 03 |
| Issue 06 · `CA-14`–`CA-19` (Paquetes `.docx` en 1 paso y Catálogo documental) | Pendiente | — | Requiere Issue 03 |
| Issue 07 · `CA-20`–`CA-25` (Generación, Previsualización PNG, Historial y Configuraciones) | Pendiente | — | Requiere Issues 04, 05 y 06 |
| Issue 08 · `CA-26`, `CA-27`, `CA-28` (Dockerfile, E2E Playwright/`axe-core` y paridad Stitch) | Pendiente | — | Requiere Issue 07 y aceptación manual Windows + Word |

## 2. Autorizaciones y decisiones

| Fecha | ID | Decisión/alcance | Quién autorizó | Consecuencia |
|---|---|---|---|---|
| 2026-12-08 | `spec-004` / `f17364c` | Aprobación de `spec.md` y `plan.md` de Spec 004 sobre rama base `refactor/spec-004` (`main` intacto en `f9f42bc`) | Responsable | Habilita ejecución por issues atómicos; migración `V28`, dependencias, commits, push y PR quedan sujetos a autorización y verificación |
| 2026-12-08 | `I01-start` | Solicitud de iniciar implementación del plan de Spec 004 | Usuario | Inicio de Issue 01 en rama `feat/01-base-v28-schema-compat`; sin autorización para commit, push o PR |
| 2026-12-08 | `I01-redo` | Reversión completa del primer intento del Issue 01 y repetición limpia con registro formal en `review.md` | Usuario | Se revirtió el árbol de trabajo a `refactor/spec-004` (`f17364c`) y se re-implementó Issue 01 corrigiendo brechas detectadas |
| 2026-12-08 | `spec-004-cont` | Autorización para continuar el proceso de implementación hasta la última fase (Issue 08) | Usuario | Habilita el avance continuo por ramas atómicas desde Issue 01 hasta Issue 08 con verificación técnica por hito |
| 2026-12-08 | `vm-env-turbo` | Autorización para instalar y configurar el entorno de pruebas en la VM con modo Turbo activo | Usuario | Se instalaron Temurin JDK 25, venv Python `brica-docx`, `libreoffice-writer` + fuentes + `bubblewrap` + `tesseract-ocr` y `postgres:18-alpine`; caché Maven poblada |
| 2026-12-08 | `local-git-flow` | Autorización para crear commits locales en cada rama de issue e integraciones locales (`merge --no-ff`) en `refactor/spec-004` sin `git push` ni modificar `main` | Usuario | Permite consolidar cada issue verificado dentro de `refactor/spec-004` conservando `main` (`f9f42bc`) y el remoto intactos |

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
| 2026-12-08 | `./mvnw --no-transfer-progress test` (final post-correcciones) | **`BUILD SUCCESS`** (`brica-server`: `280` run / `0` fail / `0` err / `4` skipped `cgroup v2`; `brica-client`: `45/45`, `05:04 min`) | Cobertura completa unitaria y Testcontainers (incluye `ReactUiDomainAlignmentMigrationIntegrationTest` `3/3` y `ClientRevisionTest` `2/2`); `4` omitidas esperadas sin `cgroup v2` delegada |
| 2026-12-08 | `git diff --check` (post-correcciones de prueba) | Aprobado (`0` errores) | Cubre todos los archivos rastreados modificados previos al commit del Issue 01 |

## 5. Cierre de aceptación

- **Criterios aceptados con evidencia:** ninguno (aceptación final sujeta al cierre completo de Spec 004 y recorrido manual Windows + Word).
- **Criterios verificados técnicamente (pendientes de aceptación final):**
  - `CA-01`: verificado técnicamente en `feat/01-base-v28-schema-compat` mediante `ReactUiDomainAlignmentMigrationIntegrationTest` (`3/3`, BD vacía `V1`–`V28`, actualización desde `V27` y guarda contra duplicados), `ClientRevisionTest` (`2/2`), suite completa `brica-server` (`280` pruebas / `0` fallos / `0` errores / `4` omitidas esperadas por `cgroup v2`), `brica-client` (`45/45`) y Python `unittest` (`20/20`).
- **Criterios pendientes/diferidos/bloqueados y motivo:**
  - `CA-02`–`CA-28`: pendientes de implementación y verificación en Issues 02–08 (incluyendo aceptación manual visual en Windows + Microsoft Word para `CA-26`–`CA-28`).
- **Riesgos residuales y operación/despliegue no cubiertos:** pruebas de integración con delegación `cgroup v2` (`3` casos en `IsolatedSourceProcessorTest` y `1` caso en `ExtractionFlowIntegrationTest`) omitidas en este contenedor VM; validación `./mvnw verify` completa y E2E Playwright/`axe-core` programadas en Issues 02 y 08; integración a `main` pendiente hasta cierre total de Spec 004.
- **Confirmación del responsable y fecha, si aplica:** Pendiente.
