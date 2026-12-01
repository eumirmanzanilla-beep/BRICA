# Seguimiento de implementación — Spec 003

**Inicio:** 2026-11-25 · **Última actualización:** 2026-11-25  
**Rama observada:** `docs/spec-003-integrated`
**Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)

## 1. Estado general

**Estado:** F0–F2 completadas; F3 en preparación. No se aceptó generación documental.

| Criterio/fase | Estado | Evidencia | Pendiente/bloqueo |
|---|---|---|---|
| F0 | Completada para diseño | Motor DOCX, esquema, permisos y almacenamiento existentes revisados; decisión T-001 y límites iniciales aprobados. | La prueba de fidelidad requiere un entorno con Python y LibreOffice locales. |
| F1 | Completada | V21 añade permisos, roles estándar, registros de generación, selección fijada y documentos de salida. | Sin bloqueo de F1. |
| F2 | Completada | Renderizador Python aislado, salida DOCX escapada y límites configurables añadidos. | La fidelidad de LibreOffice sigue pendiente para F5. |
| CA-001 a CA-019 / F3–F5 | Pendiente | Sin implementación ni pruebas de estas fases. | Diseño, autorización y verificaciones. |

## 2. Autorizaciones y decisiones

| Fecha | ID | Decisión/alcance | Quién autorizó | Consecuencia |
|---|---|---|---|---|
| 2026-11-25 | — | Crear documentación de spec 003 y nueva rama desde la rama actual. | Usuario | No autoriza implementación, migraciones, commits ni push. |
| 2026-11-25 | D-001 a D-007 | Permisos por rol, instantánea y revisión, vista previa y borradores, validaciones, concurrencia, historial y sustituciones justificadas. | Usuario | Reglas funcionales acordadas; implementación y detalles técnicos siguen pendientes. |
| 2026-11-25 | — | Trasladar las decisiones a `docs/spec-003-integrated` y eliminar la rama local `docs/spec-003-document-generation`. | Usuario | El trabajo continúa en la rama integrada; no autoriza commit ni push. |
| 2026-11-25 | D-008 a D-012 | Vista previa interna, ZIP completo, límites configurables, consulta diferenciada de bajas y retención sin eliminación automática; hacer efectiva la spec. | Usuario | Spec aprobada; selección técnica y plan de implementación pendientes de aprobación. |
| 2026-11-25 | T-001 y límites | Renderizar DOCX con `docxtpl` existente; convertir localmente con LibreOffice y rasterizar con PDFBox. Límite inicial de ZIP: 20 documentos / 50 MiB. | Usuario | Autoriza continuar con F1 sin añadir dependencias Maven o Python. |

## 3. Bitácora cronológica

### 2026-12-01 — Integración de historiales divergentes

- `origin/main` incorpora migraciones V21 y V22 distintas de las documentales creadas en el espacio anterior. En una copia temporal de la base local persistente se comprobó que su historial contiene las V21 y V22 documentales; la base original no se modificó.
- Para instalaciones nuevas y actualizaciones desde `main`, se copiaron los contenidos documentales a V23 y V24, sin alterar las migraciones históricas de `main` ni los archivos originales del otro espacio.
- `.\mvnw.cmd -pl brica-server "-Dtest=GenerationMigrationIntegrationTest,AttachmentUniquenessMigrationIntegrationTest" test` aprobó 2 pruebas con PostgreSQL efímero. Cubren instalación nueva, actualización desde V20/V21 y el rechazo transaccional de adjuntos duplicados.
- **Bloqueo:** la base local con historial documental V21/V22 no puede validar contra el historial de `main`. No se ha diseñado ni probado su reconciliación; no ejecutar el servidor ni `repair` contra ella con estas migraciones. La ruta de actualización de esa base y su aprobación específica siguen pendientes.

### 2026-11-25 — Propuesta documental

- **Objetivo y autorización:** redactar spec, plan y seguimiento, y crear rama desde `fix/spec-002-source-extraction`.
- **Rama/estado inicial:** se conservaron sin cambios `.impeccable/`, `.opencode/commands/impeccable.md` y `.opencode/skills/`, sin seguimiento.
- **Cambios:** nuevos `specs/003/spec.md`, `plan.md` y `review.md`; rama `docs/spec-003-document-generation`.
- **Decisiones/discrepancias:** propuestas sujetas a revisión; README del servidor indica V18 pero existen V19 y V20. El ERS contempla etapas que la spec 001 no exige.
- **Verificaciones:** lectura de plantillas, fuentes DOCX y código; `git diff --check` sin errores en archivos rastreados y revisión de espacios de `specs/003/*.md` con PowerShell, sin coincidencias salvo saltos Markdown deliberados. Los archivos nuevos no están incluidos en `git diff --check`.
- **Fallos e intentos corregidos:** `python` no estaba disponible en PATH; se consultaron párrafos relevantes de los DOCX con PowerShell y bibliotecas .NET, sin modificar los archivos.
- **Aceptación manual:** pendiente.
- **Riesgos y tareas abiertas:** decisiones de negocio y técnicas de la spec; revisión del plan.
- **Siguiente paso autorizado:** solicitar revisión de la propuesta; implementación no autorizada.

### 2026-11-25 — Decisiones funcionales

- **Objetivo y autorización:** resolver con el usuario las siete decisiones de la spec y reflejar sus respuestas.
- **Cambios:** actualización de `spec.md`, `plan.md` y `review.md`; no se modificó código ni esquema.
- **Decisiones:** D-001 a D-007 registradas en la spec; los permisos y los nombres de estados técnicos permanecen sujetos a diseño.
- **Verificaciones:** revisión documental; implementación, pruebas y aceptación manual pendientes.
- **Riesgos y tareas abiertas:** tecnología de vista previa, formato y límites de descarga múltiple, acceso a obras dadas de baja y política de retención.
- **Siguiente paso autorizado:** revisión del documento; no se autorizó implementación.

### 2026-11-25 — Traslado a rama integrada

- **Objetivo y autorización:** reflejar los acuerdos en `docs/spec-003-integrated` y eliminar la rama local anterior.
- **Estado inicial:** el árbol de trabajo de la rama integrada estaba limpio y ya contenía la propuesta anterior de la spec.
- **Cambios:** se actualizaron los tres documentos de `specs/003/` en el árbol de trabajo de la rama integrada, preservando la bitácora previa.
- **Aceptación manual:** pendiente; no se implementó la funcionalidad.

### 2026-11-25 — Cierre funcional de decisiones

- **Objetivo y autorización:** resolver los detalles restantes y hacer efectiva la spec por indicación del usuario.
- **Cambios:** se actualizaron spec, plan y seguimiento con D-008 a D-012; la spec se marca aprobada.
- **Límites:** tecnología de vista previa y valores iniciales de límites requieren evaluación; no se autorizaron implementación, migraciones ni dependencias.
- **Aceptación manual:** pendiente; aprobación de la spec no equivale a aceptación del producto.

### 2026-11-25 — F0: viabilidad y diseño técnico

- **Alcance:** revisar el motor documental, permisos, migraciones, almacenamiento y punto de entrada de Obras antes de modificar el esquema.
- **Resultado:** `docxtpl` ya está fijado en `requirements.txt` y el analizador vigente normaliza únicamente marcadores canónicos. Sus pruebas describen sustitución escapada en cuerpo, tabla, encabezado y pie. Se reutilizará para generar DOCX, manteniendo los originales inmutables.
- **Vista previa y límites:** el responsable aprobó LibreOffice local aislado para DOCX→PDF y PDFBox existente para rasterizar páginas de vista previa. Los ZIP se limitarán inicialmente a 20 salidas y 50 MiB totales, mediante configuración del servidor.
- **Restricciones comprobadas:** no hay intérprete Python ni LibreOffice disponibles en este entorno; la viabilidad de integración y fidelidad con esos procesos queda pendiente para F5. JavaFX no tiene un renderizador DOCX nativo, por lo que no se sustituirá la vista previa renderizada por texto o descarga.
- **Próxima fase:** F1 diseñará la persistencia de generaciones, la selección fijada y los permisos mediante una migración Flyway nueva.

### 2026-11-25 — F1: persistencia, selección fijada y permisos

- **Cambios:** se añadió la migración `V21__create_document_generations.sql`, sin modificar migraciones históricas. Registra permisos de consulta, elaboración, confirmación y descarga, y los asigna a los roles estándar acordados.
- **Persistencia:** `DocumentGeneration` fija clave idempotente, obra, paquete/revisión, selección serializada, huella de origen, autor, estado y revisión optimista. `GeneratedDocument` fija plantilla, versión, archivo fuente, valores resueltos y la futura salida inmutable.
- **Integridad:** las salidas solo pueden asociarse una vez y se vinculan con `document_files`; la migración conserva las relaciones aun si obra, paquete o plantilla se dan de baja lógica. No existe eliminación automática.
- **Verificación:** `.\mvnw.cmd -pl brica-server "-Dtest=DocumentGenerationTest" test` aprobó 3 pruebas. Docker Desktop no estaba disponible, por lo que la migración no se aplicó aún a un PostgreSQL de Testcontainers.
- **Próxima fase:** F2 extenderá el adaptador Python para renderizar el DOCX normalizado con la instantánea fijada, sin alterar el archivo de plantilla.

### 2026-11-25 — F2: renderizado DOCX aislado

- **Cambios:** `brica_docx.py` incorpora una operación de renderizado que reutiliza la normalización y solo admite exactamente los marcadores registrados y valores textuales. Genera en memoria con `autoescape=True`, conserva los bytes de plantilla sin cambios y limita el tamaño de salida.
- **Adaptador:** `DocxDocumentRenderer` ejecuta el mismo intérprete aislado (`-I`), limita concurrencia, entrada, salida y espera, y verifica el SHA-256 antes de aceptar el resultado. Los límites de salida, ZIP y cantidad de documentos se declararon en `application.yml`.
- **Pruebas:** se añadieron casos Python para sustitución escapada en cuerpo, encabezado y pie, además del rechazo de valores incompletos o no registrados. `.\mvnw.cmd -pl brica-server "-Dtest=DocumentGenerationTest" test` sigue aprobando 3 pruebas y compila los nuevos adaptadores.
- **Bloqueo:** `python -m unittest discover -s brica-server/src/test/python -v` no se pudo iniciar porque Windows no tiene Python disponible en PATH. No se marca F2 integrada ni se inicia F3 hasta ejecutar esas pruebas con `requirements.txt` instalado.

### 2026-11-25 — Entorno documental y verificación de F1–F2

- **Entorno:** se instaló Python 3.13 por usuario y se creó el entorno aislado `C:\Users\eumir\AppData\Local\Temp\opencode\brica-docx-venv`. Se instalaron exclusivamente las versiones fijadas en `brica-server/src/main/python/requirements.txt`; no se versionó el entorno ni se levantó el backend.
- **F2:** `python -m unittest discover -s brica-server/src/test/python -v` aprobó 13 pruebas. Con `BRICA_DOCUMENT_PYTHON` apuntando al entorno aislado, `PythonDocxAnalyzerTest`, `DocumentGenerationTest` y `DocxDocumentRendererTest` aprobaron 8 pruebas. El renderizador produjo un DOCX desde el fixture, verificó su hash y eliminó marcadores del XML de salida.
- **F1:** Docker Desktop 29.9.2 permitió ejecutar `GenerationMigrationIntegrationTest`. Flyway validó y aplicó las 21 migraciones, incluida V21, sobre PostgreSQL 18 efímero. La prueba confirmó ambas tablas y la matriz de permisos por rol.
- **Pendiente:** LibreOffice no se instaló ni comprobó en esta fase; la fidelidad de la vista previa se conserva para F5.

## 4. Verificación acumulada

| Fecha | Comando/escenario | Resultado | Alcance y límites |
|---|---|---|---|
| 2026-11-25 | `git status --short --branch` | Consultado | Identificó rama inicial y archivos ajenos sin seguimiento. |
| 2026-11-25 | `python` para leer DOCX | No ejecutable: Python no disponible en PATH | Lectura alternativa con PowerShell; no se ejecutaron pruebas Python. |
| 2026-11-25 | `git diff --check` | Sin errores | No incluye los archivos nuevos sin seguimiento; se revisaron espacios de estos por separado. |
| 2026-11-25 | Maven, Testcontainers y JavaFX | No ejecutados | Entrega documental; implementación y aceptación pendientes. |
| 2026-11-25 | `.\mvnw.cmd -pl brica-server "-Dtest=DocumentFixturesTest,ResolveReferenceValuesServiceTest,ServerDocumentFileStoreTest" test` | 9 pruebas aprobadas; 1 error ambiental | `ServerDocumentFileStoreTest#shouldRejectTraversalAndSymlinks` no pudo crear un enlace simbólico en Windows (`AccessDeniedException`); no indica una regresión de F0. |
| 2026-11-25 | `.\mvnw.cmd -pl brica-server "-Dtest=DocumentGenerationTest" test` | 3 pruebas aprobadas | Comprueba fijación de selección, ciclo borrador/procesando/finalizada, reintento tras error y validación de huella. |
| 2026-11-25 | `docker info --format '{{.ServerVersion}}'` | No disponible | Docker Desktop no estaba iniciado; no se ejecutaron migraciones ni pruebas Testcontainers. |
| 2026-11-25 | `python -m unittest discover -s brica-server/src/test/python -v` | No ejecutable | Windows informó que Python no está instalado ni disponible en PATH; F2 no cuenta con prueba real del procesador. |
| 2026-11-25 | `git diff --check` | Aprobado | Sin errores de espacios; Git advirtió únicamente conversión LF→CRLF según la configuración local. |
| 2026-11-25 | Entorno aislado Python 3.13 + `pip install -r brica-server/src/main/python/requirements.txt` | Aprobado | Entorno fuera del repositorio; no contiene datos ni credenciales. |
| 2026-11-25 | `python -m unittest discover -s brica-server/src/test/python -v` | 13 pruebas aprobadas | Incluye el nuevo renderizado y los rechazos de valores no registrados. |
| 2026-11-25 | `.\mvnw.cmd -pl brica-server "-Dtest=PythonDocxAnalyzerTest,DocumentGenerationTest,DocxDocumentRendererTest" test` | 8 pruebas aprobadas | Se configuró `BRICA_DOCUMENT_PYTHON` solo para el proceso Maven. |
| 2026-11-25 | `.\mvnw.cmd -pl brica-server "-Dtest=GenerationMigrationIntegrationTest" test` | 1 prueba aprobada | Flyway aplicó V1–V21 en PostgreSQL 18 de Testcontainers. |

## 5. Cierre de aceptación

- Criterios aceptados con evidencia: ninguno.
- Criterios implementados pero no aceptados: ninguno para esta spec.
- Criterios pendientes/diferidos/bloqueados y motivo: todos; decisiones y desarrollo pendientes.
- Riesgos residuales y operación/despliegue no cubiertos: ver plan.
- Confirmación del responsable y fecha: pendiente.
