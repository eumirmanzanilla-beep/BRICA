# Plan de implementación — Spec 003

**Funcionalidad:** generación documental desde datos de obra  
**Fecha:** 2026-11-25  
**Estado:** F0–F2 completadas; F3 en preparación
**Spec:** [spec.md](spec.md) · **Seguimiento:** [review.md](review.md)  
**Autorización / límites:** el usuario confirmó las decisiones funcionales D-001 a D-012 y solicitó hacer efectiva la spec en `docs/spec-003-integrated`. El plan de implementación, las dependencias, migraciones, commits, push y despliegue requieren autorización posterior.

## 1. Resultado, alcance y fuentes

- **Resultado:** elaborar DOCX para una obra con valores resueltos y versiones fijadas, conservando historial y acceso autorizado.
- **Incluido / excluido:** véase alcance de `spec.md`; borradores, revisión renderizada, sustituciones y descarga individual/múltiple están incluidos. Estimaciones, etapas, PDF y extracción adicional quedan excluidos.
- **Fuentes:** ERS, DAS, Diccionario, Constitución, spec 001, README de módulos, código de `documents`, analizador Python y migraciones. Los README documentan árboles objetivo, no garantizan implementación.
- **Rama/estado observado:** `docs/spec-003-integrated`, basada en `integration/spec-002-visual`, tenía el árbol de trabajo limpio antes de incorporar los acuerdos. La propuesta inicial se elaboró en `docs/spec-003-document-generation`; en aquel árbol se preservaron `.impeccable/`, `.opencode/commands/impeccable.md` y `.opencode/skills/`, sin seguimiento y ajenos al cambio. No se conoce issue.

## 2. Diagnóstico del repositorio

| Área/ruta | Situación comprobada | Impacto en el plan |
|---|---|---|
| `brica-server/.../documents/application/ResolveReferenceValuesService.java` | Resuelve campos para obra mediante catálogo y fuente; requiere `DOCUMENT_VALUES_READ`. | Reutilizar la resolución y conservar origen/estado, sin deducir autorización de generación. |
| `DocumentSelectionService.java` | Comprueba paquete, revisión, plantilla, versión más reciente elegible e integridad del archivo. | Integrar y comprobar selección antes de fijarla; diseñar reanudación histórica aparte. |
| `documents/infrastructure/ServerDocumentFileStore.java` | Hay almacenamiento documental existente. | Evaluar reutilización segura y recuperación coordinada con metadatos; no asumir transacción atómica de disco y BD. |
| `src/main/python/brica_docx.py` | Analiza y normaliza marcadores DOCX con restricciones; no se ha comprobado que genere salidas. | Evaluar extensión o adaptador; no presentar el análisis como renderizado. |
| Cliente `documents/` y `works/` | Configuración documental y flujo de obras existen; no se ha comprobado módulo de generación. | Integrar desde obra mediante API, sin acceso directo a persistencia. |
| `db/migration/` | Existen V19 y V20 posteriores a V18, citada como última por el README. | Contrastar esquema y entidades al implementar; nueva versión única solo si se aprueba. |
| ERS/DAS/Diccionario y spec 001 | Fuentes iniciales describen etapas y periodos; spec 001 no exige etapas. | No incorporar etapas ni capacidades futuras sin decisión explícita. |

## 3. Decisiones técnicas y de negocio

| ID | Decisión / alternativa | Pros y riesgos | Estado / aprobador / fecha |
|---|---|---|---|
| D-001 | Permisos separados; Gerencial y Administrativo todos, Practicante consulta/elabora, Invitado sin acceso. | Menor privilegio; requiere asignaciones y pruebas. | Decidido / usuario / 2026-11-25 |
| D-002 | Instantánea revisada y nueva revisión ante cambios en origen. | Trazabilidad; requiere control concurrente. | Decidido / usuario / 2026-11-25 |
| D-003 | Vista previa renderizada; descarga de borradores identificados, restringida al permiso de descarga. | Fidelidad; requiere solución visual y manejo seguro. | Decidido / usuario / 2026-11-25 |
| D-004 | Reglas estrictas para inválidos/marcadores; opcionales vacíos advertidos y estáticos admitidos. | Evita errores; puede requerir corrección en origen. | Decidido / usuario / 2026-11-25 |
| D-005 | Revisión optimista, prevención de duplicados y recuperación explícita. | Protege integridad; exige diseño transaccional. | Decidido / usuario / 2026-11-25 |
| D-006 | Descarga individual/múltiple e historial tras baja lógica. | Usabilidad y trazabilidad; formato, límites y retención pendientes. | Decidido / usuario / 2026-11-25 |
| D-007 | Sustitución justificada para generación, incluida propuesta de Practicante; revisión al confirmar. | Flexibilidad con trazabilidad; puede diferir de la fuente. | Decidido / usuario / 2026-11-25 |
| D-008 | Vista previa interna; seleccionar tecnología tras prueba de viabilidad y fidelidad. | Conserva flujo y evita anticipar dependencias; requiere evaluación. | Decidido / usuario / 2026-11-25 |
| D-009 | ZIP completo o fallo sin entrega parcial. | Protege integridad; un fallo bloquea esa descarga. | Decidido / usuario / 2026-11-25 |
| D-010 | Límites de cantidad y tamaño configurables, con valores determinados mediante pruebas. | Protege recursos; requiere evidencia para valores iniciales. | Decidido / usuario / 2026-11-25 |
| D-011 | Filtro o sección de obras dadas de baja; historial autorizado en solo lectura. | Permite consulta histórica; requiere interfaz y consultas. | Decidido / usuario / 2026-11-25 |
| D-012 | Retención indefinida sin eliminación automática hasta aprobar política y procedimiento. | Preserva historial; aumenta necesidades de almacenamiento. | Decidido / usuario / 2026-11-25 |
| T-001 | Reutilizar `docxtpl` y las restricciones actuales para producir DOCX; usar LibreOffice local aislado para convertir la salida a PDF y PDFBox, ya presente, para rasterizar la vista previa interna. | No incorpora dependencias Maven/Python nuevas; exige instalar y configurar LibreOffice en el entorno del servidor y comprobar fidelidad antes de aceptación. | Decidido / usuario / 2026-11-25 |

## 4. Diseño y cambios previstos

- **Flujo entre módulos/capas:** JavaFX solicita selección y resolución al servidor; una aplicación de generación valida permisos y selección, fija versiones, gestiona elaboración y delega renderizado/almacenamiento a puertos. `documents` continúa siendo dueño de configuración y resolución.
- **Contratos API/UI:** operaciones para iniciar, consultar, guardar, revisar, confirmar, listar y descargar, incluidos origen/sustitución/motivo y control de revisión; vista previa interna, ZIP completo y acceso histórico de solo lectura por filtro o sección diferenciada. DTO propios y errores compatibles con `ProblemDetail`. No fijar rutas, verbos ni estados HTTP sin diseño aprobado.
- **Entidades y migraciones Flyway:** evaluar registros de ejecución, selección, valores necesarios y archivos, incluyendo revisión y restricciones. Comparar V20, entidades y datos existentes; si procede, migración nueva sin editar históricas, validando instalación nueva y actualización.
- **Archivos/rutas previstos:** nombres ilustrativos, no archivos existentes ni orden de creación:
  - Servidor `brica-server/src/main/java/com/brica/generation/{api,application,application/port,domain,infrastructure}/`: controladores/DTO, servicios de borrador y confirmación, puertos de contexto y renderizado, modelo y adaptadores.
  - Servidor `brica-server/src/main/java/com/brica/documents/`: integrar las interfaces de selección, valores y archivos existentes; revisar consumidores antes de modificarlas.
  - Procesador `brica-server/src/main/python/brica_docx.py` y `requirements.txt`: evaluar extensión segura del analizador y pruebas en `src/test/python/`; sin adoptar nuevas dependencias por anticipado.
  - Cliente `brica-client/src/main/java/com/brica/client/generation/{api,application,presentation}/`: cliente HTTP, estado de elaboración y pantallas; integrar acceso con `works/` según patrón real.
  - Recursos `brica-client/src/main/resources/com/brica/client/generation/` si se necesitan FXML; pruebas Java correspondientes en ambos módulos y fixtures ficticios en `brica-server/src/test/resources/documents/`.
- **Seguridad, autorización, privacidad y límites:** decisiones explícitas de permisos; sesión/CSRF, límites y validación DOCX del servidor; sin datos reales ni rutas internas expuestas.
- **Compatibilidad, idempotencia, concurrencia, rollback/recuperación:** conservar API y migraciones existentes; diseñar recuperación ante fallos entre disco y BD, reintentos y revisión concurrente según D-005. No sobrescribir historial ni prometer rollback transaccional del sistema de archivos.

## 5. Fases y criterios de salida

| Fase | Entrega | Archivos/áreas | Pruebas/evidencia | Dependencias / aprobación |
|---|---|---|---|---|
| F0 | Detallar matriz de campos y contrato; revisar esquema, permisos, vista previa, límites y plantillas representativas. | Spec, configuración, obra y archivos | Motor DOCX existente revisado; DOCX→PDF local por LibreOffice aprobado; límites iniciales: 20 documentos y 50 MiB por ZIP. La prueba de fidelidad queda pendiente de disponer de LibreOffice y Python. | Completada para diseño; la evidencia operativa se verifica en F5. |
| F1 | Diseñar persistencia, selección fijada y permisos. | `generation`, `documents`, Flyway si procede | Migración V21 verificada contra PostgreSQL 18 efímero; entidades de generación con selección y huella de origen fijadas, control optimista e idempotencia de creación. | Completada. |
| F2 | Resolver contexto y generar DOCX sin alterar originales. | Servidor, adaptador y Python | 13 pruebas Python y 8 pruebas Java aprobadas, incluida la ejecución aislada del renderizador con el DOCX representativo. | Completada. |
| F3 | Elaboración recuperable, confirmación e historial/descarga. | API, almacenamiento y persistencia | Integración, reintentos, concurrencia y fallo parcial. | F1–F2 y diseño técnico aprobado. |
| F4 | Flujo JavaFX accesible desde obra. | Cliente, FXML si aplica | Pruebas de contrato y recorrido visual en Windows. | Contratos aprobados y F3. |
| F5 | Validación integral y aceptación. | Ambos módulos y seguimiento | Maven, Python, DOCX abierto y evidencia manual. | F0–F4; responsable de aceptación. |

## 6. Verificación

| Comprobación | Comando/recorrido | Entorno | Criterio de éxito |
|---|---|---|---|
| Pruebas | `./mvnw.cmd test` | Windows, Java 25; Docker si corresponde | Pruebas pertinentes exitosas. |
| Integración/empaquetado | `./mvnw.cmd verify` | Docker/Testcontainers y entorno Python según configuración | Suites y empaquetado correctos; migraciones nueva y actualizada verificadas. |
| Procesador | `python -m unittest discover -s brica-server/src/test/python -v` | Python y dependencias del proyecto | Pruebas documentales exitosas. |
| Diff | `git diff --check` y revisión de archivos nuevos | Raíz | Sin errores de espacios ni cambios incidentales. |
| Manual | Flujo de obra, faltantes, borrador, generación y apertura DOCX | Windows, editor compatible y datos ficticios | Criterios de spec y presentación verificados; evidencia registrada. |

## 7. Riesgos, bloqueos y próximos pasos

- **Riesgos:** discrepancia entre configuración actual y requisitos históricos; pérdida de formato; cambios de valores o versiones durante la elaboración; persistencia parcial entre archivo y BD; filtración de datos.
- **Datos/instancias:** no consultar datos reales, eliminar volúmenes ni alterar migraciones históricas; usar fixtures y bases aisladas.
- **Bloqueos:** aprobación del plan; diseño de contratos y permisos, selección técnica de vista previa, valores iniciales de límites y aprobación de cualquier dependencia o migración. La eliminación física queda fuera hasta aprobar una política y procedimiento específicos.
- **Próximo paso sujeto a autorización:** revisar los acuerdos, concretar detalles técnicos y aprobar el plan; ninguna fase de implementación se inicia por la existencia de este documento.
