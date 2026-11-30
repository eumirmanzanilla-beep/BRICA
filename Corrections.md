# Plan de correcciones — Spec 002

**Rama objetivo:** `integration/spec-002-visual`

**Propósito:** modularizar las correcciones para que puedan implementarse, verificarse y revisarse por hitos independientes.

**Estado:** propuesta de trabajo; no implica que las correcciones estén implementadas ni aceptadas.

## Objetivo

Dejar la rama en condiciones de integración mediante cambios pequeños, verificables y coherentes con la arquitectura actual. Las reglas de negocio deben tener una única fuente efectiva, conservar la autorización del servidor, proteger la integridad de los datos y mantener el comportamiento de la interfaz alineado con la API.

## Criterios globales de integración

La rama podrá proponerse para integrar cuando se cumplan todos estos puntos:

1. Cada decisión de este plan está resuelta, descartada expresamente o marcada como no aplicable.
2. `.\mvnw.cmd -pl brica-client verify` finaliza con **BUILD SUCCESS**.
3. `.\mvnw.cmd -pl brica-server test` finaliza con **BUILD SUCCESS**, sin fallos ni errores.
4. `.\mvnw.cmd test` y `.\mvnw.cmd verify` finalizan con **BUILD SUCCESS** en un entorno con las dependencias configuradas.
5. `git diff --check main..integration/spec-002-visual` termina sin advertencias.
6. Se completan los recorridos manuales definidos en los hitos de permisos, asistente, documentos y extracción.
7. La revisión final confirma que los artefactos añadidos para herramientas de desarrollo no son dependencias innecesarias del producto.
8. Toda migración nueva se verifica tanto desde una base limpia como desde el esquema anterior con datos representativos; no se alteran migraciones históricas.

Las pruebas automatizadas no sustituyen las comprobaciones manuales de JavaFX ni la verificación del aislamiento del worker en el entorno de despliegue.

---

## Hito 0 — Línea base, formato y alcance del merge

**Decisiones:** DEC-002-08, DEC-002-09, DEC-002-10, DEC-002-11

**Objetivo:** eliminar problemas mecánicos de integración y reducir el ruido ajeno a la aplicación antes de modificar comportamiento.

### Trabajo

- Eliminar los espacios finales identificados en `brica-client/src/main/resources/com/brica/client/styles/app.css` y `DESIGN.md`.
- Actualizar el README del cliente para reemplazar la referencia vigente a `WorkCaptureDialog` por `WorkCreationWizard`.
- Revisar los artefactos de herramientas visuales incorporados por el merge y decidir cuáles son necesarios para construir o ejecutar BRICA.
- Inspeccionar la unicidad de `(id_work, client_id)` creada en V12 y V16.
- Si la restricción de V16 es redundante, conservar una sola mediante una migración nueva; no modificar V12 ni V16.

### Criterios de salida

- `git diff --check main..integration/spec-002-visual` no produce advertencias.
- La búsqueda de `WorkCaptureDialog` no encuentra referencias que lo presenten como archivo vigente.
- Los archivos añadidos por el merge visual están clasificados como necesarios para el producto o excluidos/separados explícitamente.
- Si se retira una restricción redundante, la migración nueva conserva una restricción única equivalente y pasa las verificaciones de esquema aplicables.

---

## Hito 1 — Regla de confirmación de paquetes documentales

**Decisión:** DEC-002-01

**Objetivo:** aplicar una regla única en dominio/servicio/API y conservar la posibilidad de guardar paquetes vacíos.

### Regla esperada

- Se puede guardar un paquete sin plantillas vigentes.
- Se puede confirmar un paquete vacío.
- Si una plantilla está marcada como vigente, debe tener al menos una versión vigente y disponible para que el paquete pueda confirmarse o quedar listo.
- Las plantillas `DRAFT`, `UNAVAILABLE` o eliminadas no bloquean la operación, pero tampoco se ofrecen como elegibles para selección.
- Guardar un borrador no exige que las plantillas ya tengan versiones terminadas.

### Trabajo

- Centralizar la comprobación en `PackageReadiness`.
- Aplicarla en toda transición que confirme o marque como listo un paquete.
- Revisar la invalidación de `ready` ante cambios de estado de plantillas o versiones.
- Ajustar las pruebas de dominio, servicio e integración HTTP.

### Criterios de salida

Pruebas automatizadas demuestran que:

1. Guardar un paquete vacío se acepta.
2. Confirmar un paquete vacío se acepta.
3. Confirmar un paquete que contiene una plantilla `CURRENT` sin versión vigente se rechaza.
4. Confirmar un paquete con una plantilla `CURRENT` y versión vigente íntegra se acepta.
5. Una plantilla `UNAVAILABLE` o `DRAFT` no bloquea la confirmación, pero no aparece como opción elegible.
6. Retirar la vigencia o dar de baja la única versión vigente invalida la disponibilidad del paquete.
7. Restaurar una versión vigente válida permite volver a marcar el paquete como listo.
8. `DocumentConfigurationIntegrationTest` pasa en el entorno configurado.

---

## Hito 2 — Política de permisos para crear y completar obras

**Decisión:** DEC-002-02

**Objetivo:** evitar que la UI permita iniciar un flujo que no puede completar por falta de permisos.

### Política propuesta

Para mantener los endpoints, ETag y controles de acceso existentes, se propone requerir `CLIENTS_READ`, `WORKS_READ` y `WORKS_WRITE` para crear y completar obras desde el asistente.

Esta política debe confirmarse antes de implementarse: el plan actual afirma que `CLIENTS_READ + WORKS_WRITE` basta, mientras que el flujo existente consulta información protegida por `WORKS_READ`.

### Trabajo, una vez confirmada la política

- Alinear navegación, botones, mensajes y acciones con la matriz de permisos aprobada.
- Revisar las llamadas de carga de clientes y consulta de información inicial.
- Mantener la autorización efectiva en el servidor; ocultar controles no sustituye la autorización.

---

> Nota de transcripción: el contenido recibido a continuación comienza a mitad de un hito. No se proporcionaron el Hito 3 ni el encabezado y texto anterior del Hito 4.

- Nombre obligatorio, de hasta 255 caracteres.
- Debe comenzar con una letra.
- Permite letras Unicode, números posteriores, espacios, guion bajo y guion conforme al validador actual.
- Rechaza puntos, nombres compuestos solo por números y nombres que comiencen con un carácter distinto de letra.

### Trabajo

- Mantener la regla en cliente y servidor, corrigiendo discrepancias si las pruebas las encuentran.
- Actualizar `DocumentConfigurationIntegrationTest`.
- Alinear `refactor-plan.md` y las evidencias R1/R7 con la regla aprobada.
- Cubrir los casos positivos y negativos en pruebas unitarias y HTTP.

### Criterios de salida

- Acepta nombres válidos con acentos, espacios y números después de la letra inicial.
- Rechaza `123`, `_Nombre`, `A.B`, vacío, solo espacios y nombres de más de 255 caracteres.
- Cliente, request HTTP y dominio producen resultados compatibles.
- Pasan las pruebas de validación y controlador.
- No se añade migración de esquema.

---

## Hito 5 — Cierre seguro del asistente de obra

**Decisión:** DEC-002-05

**Objetivo:** evitar que el usuario crea que canceló una operación que sigue persistiendo en segundo plano.

### Trabajo

- Deshabilitar Cancelar y bloquear el cierre de ventana durante operaciones activas.
- Proteger la interfaz frente a respuestas tardías o ventanas cerradas.
- Indicar claramente en qué paso se persiste la obra y que cerrar el asistente no la elimina.
- No borrar automáticamente obras como compensación al cancelar: podrían contener adjuntos u otros datos ya válidos.

### Criterios de salida

- Las pruebas del asistente o harness existente demuestran que Cancelar/cerrar está bloqueado mientras hay una solicitud activa.
- Al finalizar o fallar la solicitud, el diálogo vuelve al estado interactivo esperado.
- Ninguna respuesta tardía actualiza controles de una ventana cerrada.
- Recorrido manual verifica creación, carga de adjunto y guardado.
- La UI diferencia claramente cerrar el asistente de eliminar una obra.

---

## Hito 6 — Disponibilidad operativa del worker de extracción

**Decisión:** DEC-002-06

**Objetivo:** diferenciar extracción segura de extracción operativa en un despliegue concreto.

### Trabajo

- Preparar el entorno Linux con cgroup v2 delegado por worker.
- Configurar `BRICA_EXTRACTION_CGROUP_ROOT` y verificar permisos y límites efectivos.
- Exponer un diagnóstico operativo si falta el aislamiento, sin intentar procesar fuentes.
- Mantener el requisito de JAR empaquetado para el worker Windows.
- Si un entorno no está preparado, declarar extracción deshabilitada en ese entorno.

### Criterios de salida para declarar extracción disponible en Linux

- El servidor inicia con cgroup delegado configurado.
- El worker se ejecuta dentro del cgroup esperado.
- Se verifican límites de memoria, procesos y tiempo.
- La ausencia de configuración bloquea el procesamiento y produce un diagnóstico accionable.
- Pruebas con archivos sintéticos cubren carga, lectura, revisión y recuperación.

### Criterios de salida para Windows

- Pasan las pruebas del worker empaquetado.
- Se verifica el aislamiento configurado.
- Se completa un recorrido manual con DOCX/XLSX sintéticos.

Una prueba unitaria del worker fuera del backend no es evidencia suficiente para aceptar el despliegue.

---

## Hito 7 — Suite reproducible y aceptación técnica

**Decisión:** DEC-002-07

**Objetivo:** obtener resultados reproducibles y separar defectos de código de limitaciones del entorno.

### Trabajo

- Preparar Python documental desde `brica-server/src/main/python/requirements.txt`.
- Configurar explícitamente `BRICA_DOCUMENT_PYTHON` y `BRICA_DOCUMENT_SCRIPT` para Maven.
- Investigar fallos de almacenamiento temporal que persistan después de preparar el entorno.
- Ejecutar pruebas focalizadas, pruebas por módulo y finalmente el reactor.

### Criterios de salida

- `.\mvnw.cmd -pl brica-client verify` → **BUILD SUCCESS**.
- `.\mvnw.cmd -pl brica-server test` → **BUILD SUCCESS**.
- `.\mvnw.cmd test` → **BUILD SUCCESS**.
- `.\mvnw.cmd verify` → **BUILD SUCCESS**, o limitaciones externas identificadas y aceptadas expresamente antes de integrar.
- Cero pruebas con fallos o errores; pruebas omitidas justificadas y enumeradas.
- Se registran las versiones de Java/Python y las variables de entorno usadas.

---

## Orden y dependencias

| Orden | Hito | Dependencia |
|---|---|---|
| 0 | Línea base y alcance del merge | Ninguna |
| 1 | Confirmación de paquetes | Ninguna |
| 2 | Permisos de obras | Confirmar la política de permisos |
| 3 | Adjuntos | Confirmar cardinalidad; requiere migración |
| 4 | Nombres de obra | Regla funcional ya confirmada |
| 5 | Cierre del asistente | Recomendado después de hitos 2 y 3 |
| 6 | Worker de extracción | Entorno de despliegue disponible |
| 7 | Suite y aceptación técnica | Correcciones funcionales resueltas |

Los hitos 0, 1 y 4 se pueden ejecutar por separado. El hito 3 requiere revisar el efecto de la migración sobre instalaciones existentes. El hito 7 es la puerta final y no debe convertir fallos funcionales conocidos en meras limitaciones ambientales.

## Registro de decisiones

| ID | Decisión | Resultado esperado |
|---|---|---|
| DEC-002-01 | Paquetes documentales | Se permite paquete vacío; cada plantilla vigente incluida requiere versión vigente y disponible para que el paquete quede listo. |
| DEC-002-02 | Permisos de creación | Pendiente confirmar la política; propuesta: `CLIENTS_READ + WORKS_READ + WORKS_WRITE`. |
| DEC-002-03 | Adjuntos por tipo | Pendiente confirmar cardinalidad; propuesta: máximo uno activo por tipo y obra, con historial lógico. |
| DEC-002-04 | Nombres de obra | Se conserva la regla que exige letra inicial y rechaza puntos y nombres solo numéricos. |
| DEC-002-05 | Cierre del asistente | No permitir cierre durante solicitudes activas; cerrar no elimina la obra ya persistida. |
| DEC-002-06 | Extracción | Falla cerrada sin aislamiento; aceptación requiere verificar el worker en el entorno objetivo. |
| DEC-002-07 | Verificación | Aceptación requiere suite reproducible sin errores ni fallos. |
| DEC-002-08 | Unicidad de esquema | Si se confirma redundancia, retirar una restricción con migración nueva, no editar migraciones aplicadas. |
| DEC-002-09 | Formato | `git diff --check` debe pasar sin advertencias. |
| DEC-002-10 | README | Las rutas documentadas deben corresponder al código vigente. |
| DEC-002-11 | Artefactos de herramientas | Mantener en la rama solo lo necesario para el producto o su construcción. |

## Seguimiento de ejecución — 2026-11-26

- Rama `integration/spec-002-visual`; este archivo permanece sin seguimiento y no se ha creado ningún commit.
- Hito 0 en curso: se corrigieron los espacios finales indicados en CSS y `DESIGN.md` y la referencia vigente del README del cliente. El diff histórico respecto de `main` también contiene advertencias en archivos de herramientas de `.opencode`; aún falta clasificarlos y resolverlas.
- V12 y V16 declaran restricciones únicas sobre las mismas columnas de `works`. Antes de retirar cualquiera es necesario verificar las dependencias de claves foráneas y probar la migración desde ambos estados; no se ha cambiado el esquema.
- `git diff --check` del árbol de trabajo terminó sin errores, con advertencias de conversión LF/CRLF. El comando que compara las referencias de rama sigue mostrando las advertencias de los commits existentes: no incluye cambios sin commit.
- `.\mvnw.cmd -pl brica-client verify`: BUILD SUCCESS, 33 pruebas, 0 fallos, 0 errores y 0 omitidas. Ejecutado con Java 27.0.1, que no sustituye la validación con Java 25 requerida por el proyecto.
- `.\mvnw.cmd -pl brica-server test`: BUILD FAILURE; 241 pruebas, 5 fallos, 21 errores y 4 omitidas. Entre los resultados se encuentran expectativas incompatibles en confirmación de paquetes y nombres de obra, `NameRulesTest` con un paquete sin cliente, fallos del analizador DOCX con Python no configurado y `AccessDenied` en `ServerDocumentFileStoreTest`. También aparecieron errores de conexión durante el cierre de contenedores de pruebas. Se requiere investigar las causas y enumerar las omisiones; no se consideran aceptadas como limitaciones ambientales.
- PostgreSQL y el servidor aparecen activos en Docker Compose; `GET http://localhost:8080/api/v1/health` devolvió `UP`. Esto no verifica que el contenedor ejecute los cambios locales.
- Hito 1 pendiente: el código actual asigna `CONFIRMED` al guardar aunque `confirm` sea falso, y `PackageReadiness` rechaza un paquete vacío. Es necesario revisar transiciones y pruebas antes de modificar la regla.
- `PackageReadiness` solo consulta la existencia de una versión vigente; la comprobación de integridad del archivo está en `DocumentSelectionService`. Por tanto, también debe unificarse esa comprobación sin presentar como disponible una versión cuyo archivo falte o esté dañado.
- Clasificación preliminar del merge visual: `.opencode/skills/impeccable`, `.opencode/skills/ui-ux-pro-max`, `.opencode/commands/impeccable.md` y `.impeccable/` son herramientas o configuración de desarrollo, no dependencias declaradas en los POM; `DESIGN.md` y `PRODUCT.md` son documentación de diseño, no código de ejecución. Falta decidir su separación o conservación explícita en el alcance de integración.
- Hitos 2 y 3 bloqueados por las decisiones de permisos y cardinalidad, respectivamente. El texto detallado del Hito 3 no se recibió.
- Hitos 4–7 pendientes; se requiere confirmar las condiciones del entorno objetivo y efectuar las pruebas manuales indicadas antes de declarar la rama integrable.
- Reanudación: se preparó Python 3.13.17 en `%LOCALAPPDATA%\Temp\opencode\brica-spec002-python` con `brica-server/src/main/python/requirements.txt`; las variables documentales se pasan solo al proceso Maven de pruebas.
- El comando Python directo `brica-server/src/test/python/test_brica_docx.py`, con ese entorno, pasó 11 pruebas; emitió una advertencia esperada de nombre duplicado en ZIP. Esto no sustituye la suite Maven ni la integración HTTP.
- Con Python y la ruta absoluta del script configurados, Maven ejecutó dos casos focalizados de `DocumentConfigurationIntegrationTest` y cuatro de `PythonDocxAnalyzerTest`: BUILD SUCCESS, 6 pruebas sin fallos ni omisiones. Como se añadieron cambios durante el arranque de esa ejecución, se está repitiendo la verificación contra el estado actual con toda la clase de integración.
- Hito 1 en implementación: `PackageReadiness` acepta el paquete vacío y comprueba la integridad de versiones vigentes; la selección utiliza la misma comprobación y elige la versión vigente íntegra más reciente. Las solicitudes explícitas de confirmación también aplican la regla. Se añadieron pruebas unitarias; las verificaciones están pendientes y el hito no se declara terminado.
- Repetición con `PackageReadinessTest,DocumentConfigurationIntegrationTest`: BUILD FAILURE; 33 pruebas, 4 fallos, 1 error, ninguna omitida. Las 3 pruebas unitarias nuevas pasaron. La integración detectó expectativas sobre nombres de obra, activación automática de plantillas `DRAFT`, elegibilidad de plantillas inactivas, composición confirmada y creación de paquetes sin cliente. Deben contrastarse con el plan antes de corregir código o expectativas; no se considera cumplido el Hito 1.
- `.\mvnw.cmd -pl brica-server '-Dtest=NameRulesTest,PackageReadinessTest' test`: BUILD SUCCESS, 4 pruebas sin fallos ni omisiones, después de corregir el cliente de prueba de `NameRulesTest`. No sustituye la integración documental completa.
- Sigue pendiente resolver la semántica de `DocumentPackage.edit`: actualmente guarda con estado `CONFIRMED` incluso cuando `confirm` es falso. El asistente documental guarda antes de invocar la confirmación de disponibilidad; cualquier cambio debe conservar ese flujo y cubrirse en pruebas.

## Trazabilidad de integración — 2026-11-30

- Issues creados: [#29](https://github.com/eumirmanzanilla-beep/BRICA/issues/29) línea base; [#30](https://github.com/eumirmanzanilla-beep/BRICA/issues/30) paquetes; [#31](https://github.com/eumirmanzanilla-beep/BRICA/issues/31) permisos; [#32](https://github.com/eumirmanzanilla-beep/BRICA/issues/32) adjuntos; [#33](https://github.com/eumirmanzanilla-beep/BRICA/issues/33) nombres; [#34](https://github.com/eumirmanzanilla-beep/BRICA/issues/34) asistente; [#35](https://github.com/eumirmanzanilla-beep/BRICA/issues/35) aislamiento; [#36](https://github.com/eumirmanzanilla-beep/BRICA/issues/36) aceptación técnica.
- Commits locales: `6c4e347` corrige documentación y formato del cliente (refs #29); `2eb28b1` aísla la prueba de nombres de la validación de cliente documental (refs #30).
- No se ha creado PR ni integrado la rama: los cambios documentales funcionales siguen sin completar y la última integración documental completa falló. No se ha efectuado push.
- El responsable solicitó preparar los commits y el PR a `main` al finalizar el proceso, vinculando los issues correspondientes. La fusión queda supeditada a las verificaciones y revisiones requeridas; no se deben presentar los hitos pendientes como aceptados.

## Decisiones confirmadas por el responsable

- DEC-002-02: el asistente de creación y captura de obras requiere `CLIENTS_READ`, `WORKS_READ` y `WORKS_WRITE`; se conserva la autorización efectiva de cada endpoint en el servidor.
- DEC-002-03: se admite como máximo un adjunto activo por tipo y obra, conservando el historial lógico. Ninguna migración debe modificar datos existentes silenciosamente; los duplicados deben identificarse y resolverse de forma explícita.
- Hito 1: `PackageReadinessTest`, `PackageAvailabilityTest` y la clase completa `DocumentConfigurationIntegrationTest` terminaron con BUILD SUCCESS: 35 pruebas, sin fallos, errores ni omisiones. Se usaron Java 27.0.1 y el entorno Python documental aislado; quedan pendientes la suite global y la comprobación con Java 25.
- La prueba focalizada de restauración de disponibilidad también terminó con BUILD SUCCESS (1 prueba); se observaron errores de conexión en el cierre del PostgreSQL de Testcontainers. Se añadió y está pendiente de ejecución la prueba HTTP de confirmación.
- Hito 2: el acceso al asistente comprueba los tres permisos aprobados tanto en botones como en handlers, sin cambiar la autorización del servidor. `.\mvnw.cmd -pl brica-client verify` terminó con BUILD SUCCESS: 34 pruebas sin fallos, errores ni omisiones. Falta el recorrido manual en Windows con cuentas de prueba.
- La prueba HTTP focalizada de confirmación de paquetes terminó con BUILD SUCCESS: 1 prueba sin fallos ni omisiones.
- Hito 3 en implementación: V21 impide duplicados activos por obra y tipo; si ya existen, detiene la migración sin modificar registros. La carga reemplaza lógicamente el anterior dentro de la transacción y serializa las cargas por obra. Las pruebas de actualización, instalación limpia y flujo HTTP están en ejecución; no se ha aplicado V21 a una base persistente.
- Hito 3: las pruebas focalizadas de migración y adjuntos terminaron con BUILD SUCCESS (2 pruebas). Testcontainers verificó instalación limpia, rechazo no destructivo de duplicados, actualización desde V20 tras resolver datos sintéticos y reemplazo HTTP con historial. El `verify` del cliente también pasó con 34 pruebas. Quedan pendientes pruebas de concurrencia y recorrido visual; V21 no se ha aplicado a una base persistente.
- Hito 4: pruebas focalizadas del cliente (2 pruebas) y del servidor (8 pruebas) terminaron con BUILD SUCCESS. Se actualizaron las expectativas HTTP y el plan conserva la evidencia histórica con una aclaración de la regla vigente.
- Hito 5 en implementación: el asistente bloquea cierre y controles durante creación, carga, eliminación y guardado; ignora respuestas después del cierre y explicita que la obra ya creada no se elimina. Si falla la consulta posterior a la creación, reintenta esa consulta en vez de crear otra obra. Una ejecución inicial de `brica-client verify` pasó 35 pruebas; falta repetirla después del último ajuste y realizar una prueba gráfica de los handlers y el recorrido manual.
- Tras el último ajuste, `.\mvnw.cmd -pl brica-client verify` volvió a pasar: 35 pruebas, sin fallos, errores ni omisiones. La prueba unitaria de estado no sustituye la verificación gráfica del cierre y de las respuestas tardías.
- Hito 6: WSL Ubuntu expone controladores cgroup v2, pero `BRICA_EXTRACTION_CGROUP_ROOT` no está definido en la sesión inspeccionada. No se verificó delegación por worker ni aislamiento en el entorno de despliegue; no se declara extracción operativa. El código y la guía existentes exigen aislamiento y reportan diagnóstico cuando falta.
- Entorno: WSL Ubuntu dispone de OpenJDK 25.0.5.1 y Docker 29.9.2. El checkout Windows presenta `mvnw` con CRLF y su ejecución directa en WSL falla con `bad interpreter`; se prepara una copia temporal con LF sin modificar el wrapper versionado. Python de WSL es 3.14.4 y carece de `venv`/`pip`; no se instalaron paquetes del sistema.
- Con la copia temporal LF del Maven Wrapper y OpenJDK 25.0.5.1 en WSL, `-pl brica-client verify` terminó con BUILD SUCCESS: 35 pruebas sin fallos, errores ni omisiones. No sustituye la comprobación gráfica de JavaFX en Windows.
- `.\mvnw.cmd -pl brica-server test`, con Python documental configurado y Java 27 en Windows: BUILD FAILURE; 246 pruebas, 0 fallos, 1 error y 4 omitidas. El error fue `AccessDenied` al crear un enlace simbólico en `ServerDocumentFileStoreTest`; las omisiones y los mensajes de cierre de conexiones de Testcontainers siguen por investigar.
- Las cuatro omisiones de esa ejecución fueron `packagedWindowsWorkerReadsXlsxFormulaCache`, `packagedWindowsWorkerReadsContract` y `windowsDispatcherPublishesContractEvidenceAndSuggestionsWithoutApplyingThem` (no se activó `brica.test.windows.packaged`), y `missingDelegatedCgroupFailsBeforeStartingAnyReaderOrInterpreter` (no aplicable a Windows). Deben ejecutarse en los entornos correspondientes para la aceptación operativa.
- Se preparó un Python 3.14.4 aislado en WSL sin instalar paquetes del sistema, con las versiones de `requirements.txt`; la suite Python directa pasó 11 pruebas. Se repetirá la suite del servidor con Java 25 y ese intérprete.
- La ejecución completa del servidor en WSL con Java 25 y Python documental no terminó dentro del límite de 30 minutos (interrumpida, código 143); no se puede declarar aprobada ni fallida la suite. Durante la ejecución aparecieron errores de conexión tras el cierre de contenedores de prueba; se requiere investigar la duración y el ciclo de vida de esos contextos.
- El registro de esa ejecución muestra `ContractControllerTest` con 655,3 segundos y se interrumpe durante `DocumentConfigurationIntegrationTest`; las clases que terminaron antes reportaron cero fallos y errores. No hay resumen final del proceso.
- En WSL con Java 25, `ServerDocumentFileStoreTest` pasó sus dos pruebas, incluida la protección frente a enlaces simbólicos. La prueba equivalente continúa sin ejecutarse correctamente en Windows debido al `AccessDenied` al crear el enlace.
- Se añadió `.gitattributes` para conservar LF en `mvnw` en futuros checkouts; `git check-attr text eol -- mvnw` confirma los atributos. No se reescribió el archivo existente del checkout actual; se mantuvo la copia temporal LF para WSL.
- En WSL con Java 25, `WorkAttachmentServiceTest` pasó y verificó que un fallo de almacenamiento no da de baja el adjunto previo. Se está ejecutando una prueba HTTP de cargas concurrentes sobre la misma obra y tipo.
- La prueba HTTP de dos reemplazos concurrentes del mismo tipo pasó en WSL con Java 25: ambas solicitudes terminaron y se conservó un adjunto activo y uno histórico. Se está comprobando en una base de Testcontainers si la restricción única redundante de V16 tiene claves foráneas dependientes.
- En un esquema sintético hasta V21, PostgreSQL confirmó que la restricción V16 no tiene claves foráneas dependientes y duplica la clave V12. Se añadió V22 para retirarla sin `CASCADE`; se está probando instalación limpia, actualización y conservación de las tres claves foráneas.
- La prueba de V21/V22 terminó con BUILD SUCCESS en PostgreSQL 18 de Testcontainers: instalación limpia hasta V22, actualización desde V20 con duplicados sintéticos y desde V21, preservando la clave V12 y las tres claves foráneas. No se alteraron migraciones históricas ni bases persistentes.
- Se inició una nueva ejecución `test` del reactor completo en WSL con Java 25 y Python documental aislado, con límite ampliado. El servidor existente seguía respondiendo `UP`; ese contenedor no contiene necesariamente los cambios locales.
- El proceso del reactor terminó con `Shell.NotFoundError` tras reiniciarse el entorno; no se dispone de resultado de Maven. No se declara aprobada la ejecución.
