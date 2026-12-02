# Spec 003 — Generación documental a partir de datos de obra

**Estado:** Aprobado
**Fecha / actualización:** 2026-11-25  
**Issue:** pendiente  
**Plan:** [plan.md](plan.md) · **Seguimiento:** [review.md](review.md)

## Resultado esperado

Una persona autorizada puede elaborar documentos DOCX para una obra a partir de un paquete y plantillas configuradas, reutilizando los valores de referencia y conservando la procedencia y el historial de cada generación.

## 1. Contexto y fuentes

- **Problema y usuarios:** el personal interno ya puede administrar obras y configuración documental, pero no producir documentos finales desde las plantillas.
- **Fuentes consultadas:** ERS, DAS y Diccionario en `docs/informative/`; [spec 001](../001/spec.md); `docs/constitution.md`; README de ambos módulos; código documental, migraciones y plantilla de prueba `brica-server/src/test/resources/documents/acta-inicio-prototipo.docx`.
- **Estado comprobado:** existen campos, versiones, paquetes, análisis DOCX, selección y resolución de valores de obra/cliente. `DocumentSelectionService` comprueba revisión, elegibilidad e integridad; no es un motor de generación. No existen los módulos `generation` propuestos en los README ni generación/exportación final.
- **Discrepancias:** el ERS y el Diccionario contemplan paquetes por etapa, mientras la spec 001 y el código vigente no exigen etapas. El README del servidor indica V18 como última migración, pero en esta rama existen V19 y V20. Los árboles de los README son propuestas, no inventarios.

## 2. Alcance

### Incluye

- Selección para una obra de paquete aplicable y plantillas elegibles; fijación de sus versiones para cada ejecución.
- Resolución y revisión de valores de referencia, procedencia, presentación y faltantes, reutilizando las fuentes existentes.
- Generación de DOCX, conservación de historial y acceso autorizado a las salidas. Incluye borrador recuperable, vista previa renderizada y descarga individual o múltiple.
- Manejo de errores, permisos, concurrencia, integridad del archivo y pruebas con datos ficticios.

### No incluye

- Extracción adicional, cambios al CRUD de obras o administración general de plantillas y paquetes ya cubiertos por otras specs.
- Implementación de convenios, estimaciones, etapas, impuestos o reglas de vigencia futuras; tampoco PDF, conversión de formatos, despliegue ni integración con servicios externos.
- Cambiar por esta spec las fuentes de verdad de obra/cliente o modificar automáticamente datos de negocio al generar.

## 3. Actores, permisos y precondiciones

| Actor | Permiso necesario | Precondiciones / límites |
|---|---|---|
| Gerencial y Administrativo | Permisos de consulta, elaboración, confirmación y descarga de generación | Obra disponible y paquete aplicable listo; el servidor verifica la autorización. |
| Practicante | Permisos de consulta y elaboración de generación | Puede proponer sustituciones; no confirma ni descarga borradores o definitivos. |
| Invitado | Ningún permiso de generación por defecto | No consulta, elabora, confirma ni descarga generaciones. |
| Administrador documental | Permisos existentes de configuración | Configura previamente las plantillas y campos; esta spec no amplía sus facultades. |

La lectura actual de valores usa `DOCUMENT_VALUES_READ`; no autoriza por sí sola generar o descargar. Se proponen permisos separados `GENERATION_READ`, `GENERATION_DRAFT_WRITE`, `GENERATION_CONFIRM` y `GENERATED_DOCUMENT_DOWNLOAD`, sujetos al diseño técnico y a los permisos de obra y lectura de valores correspondientes. La asignación anterior es la acordada para roles estándar, no una afirmación sobre instalaciones existentes.

## 4. Reglas y datos

- **Reglas:** una ejecución pertenece a una obra y registra paquete, revisión y versión exacta de cada plantilla utilizada. Las nuevas selecciones reutilizan las reglas vigentes de elegibilidad y versión; los borradores conservan su selección fijada. La corrección de información se realiza en su fuente y una nueva generación no modifica las anteriores.
- **Validaciones y estados:** en borradores, conservar los campos faltantes como `{{CLAVE}}`; bloquear valores inválidos y marcadores no reconocidos. La confirmación exige resolver todos los campos, obligatorios u opcionales. Los valores resueltos se muestran en negritas. Admitir plantillas registradas explícitamente como estáticas sin alterar el original. Se proponen estados Borrador, Procesando, Finalizada y Error, sujetos a diseño.
- **Entradas/salidas y procedencia:** conservar una instantánea de los valores revisados y los efectivamente utilizados. Antes de confirmar, detectar cambios en el origen, mostrar diferencias y exigir actualización y nueva revisión; proteger también el intervalo entre revisión y confirmación.
- **Sustituciones:** el usuario que elabora, incluido Practicante, puede proponer un valor distinto solo para esa generación, sin cambiar obra o cliente. Mostrar original y propuesta; exigir motivo, registrar ambos valores, motivo y persona, y aplicar validaciones de tipo y obligatoriedad. El confirmante revisa expresamente las sustituciones. Si cambia el origen, advertir y exigir nueva revisión.
- **Persistencia e historial:** los archivos físicos corresponden al almacenamiento administrado por el servidor; los metadatos y relaciones se conservarán de acuerdo con el diseño aprobado. No sobrescribir salidas históricas; mantenerlas consultables por usuarios autorizados tras bajas lógicas mediante un filtro o sección diferenciada, en modo de solo lectura. Conservar archivos y metadatos indefinidamente, sin eliminación automática, hasta aprobar una política específica y un procedimiento de eliminación. Controlar revisión concurrente, reintentos y duplicados de confirmación.
- **Seguridad:** autorización en servidor, sesión y CSRF existentes, límites de procesamiento y validación de DOCX. No exponer rutas internas, secretos ni datos reales en pruebas o registros.

## 5. Requisitos funcionales

| ID | Requisito | Prioridad | Fuente |
|---|---|---|---|
| REQ-001 | Ofrecer paquetes y plantillas aplicables a la obra y verificar selección y revisión en servidor. | Must | Spec 001; `DocumentSelectionService` |
| REQ-002 | Fijar versión de cada plantilla al iniciar la ejecución y conservarla al reanudar. | Must | Constitución IV; DAS |
| REQ-003 | Resolver y mostrar campos, origen, estado, obligatoriedad y presentación usando información autorizada. | Must | ERS; resolver existente |
| REQ-004 | Identificar faltantes o inválidos y evitar confirmar con obligatorios pendientes. | Must | ERS |
| REQ-005 | Generar DOCX sustituyendo marcadores admitidos con valores resueltos y conservando la plantilla original. | Must | ERS; solicitud |
| REQ-006 | Guardar y retomar una elaboración parcial vinculada a la obra. | Must | ERS; DAS |
| REQ-007 | Mostrar revisión de campos y vista previa DOCX renderizada antes de confirmar; identificar los borradores descargados en nombre y contenido. | Must | ERS; decisión del responsable |
| REQ-008 | Consultar historial y descargar individualmente o en grupo, con autorización, incluso tras baja lógica, sin alterar documentos anteriores. | Must | ERS; Constitución IV; decisión del responsable |
| REQ-009 | Informar fallos sin declarar éxito si el archivo o sus metadatos no se guardaron correctamente. | Must | Constitución III–IV |
| REQ-010 | Detectar cambios de origen respecto de la instantánea revisada y exigir actualización y nueva revisión antes de confirmar. | Must | Decisión del responsable |
| REQ-011 | Permitir sustituciones justificadas y trazables para la generación, sin modificar el origen, y exigir su revisión por quien confirma. | Must | Decisión del responsable |
| REQ-012 | Mostrar la vista previa dentro de BRICA; comprobar su fidelidad con documentos representativos antes de seleccionar tecnología. | Must | Decisión del responsable |
| REQ-013 | Entregar descargas múltiples en un único ZIP solo si todos los documentos están disponibles y superan la verificación de integridad; informar fallos sin entregar un ZIP parcial. | Must | Decisión del responsable |
| REQ-014 | Localizar obras dadas de baja mediante filtro o sección diferenciada y permitir consultar su historial en solo lectura con autorización. | Must | Decisión del responsable |
| REQ-015 | Conservar archivos y metadatos sin eliminación automática hasta que se aprueben una política de retención y un procedimiento de eliminación. | Must | Decisión del responsable |

## 6. Historias y criterios de aceptación

### HU-001 — Preparar una generación

Como usuario autorizado, quiero seleccionar la configuración y revisar valores para comprobar qué documento se elaborará.

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| CA-001 | Una obra con paquete listo y plantilla elegible | Inicio la selección | Veo opciones aplicables y la versión que quedará fijada. |
| CA-002 | La selección o revisión del paquete cambió | Solicito iniciar con datos obsoletos | El servidor rechaza la selección y solicita actualizar opciones. |
| CA-003 | Hay valores faltantes o inválidos | Reviso los campos | Veo marcador, origen, estado y obligatoriedad; no puedo confirmar con obligatorios pendientes. |
| CA-004 | Una plantilla tiene marcadores repetidos y campos de distintos tipos | Resuelvo los valores | Cada aparición usa el valor y presentación aprobados; el origen es trazable. |

### HU-002 — Continuar y generar

Como usuario autorizado, quiero guardar y completar la elaboración para obtener documentos consistentes.

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| CA-005 | Una elaboración parcial guardada | La retomo después de registrar una versión nueva | Recupero la selección y versión fijadas; no se sustituye silenciosamente la plantilla. |
| CA-006 | Una plantilla representativa y valores válidos de prueba | Confirmo | Obtengo un DOCX con sustituciones verificables, sin modificar el original; se registra su procedencia. |
| CA-007 | Datos de obra corregidos tras una generación | Creo otra generación | La nueva usa los datos revisados vigentes y la anterior permanece accesible e inalterada. |
| CA-008 | Falla el renderizado o el almacenamiento | Confirmo | No se informa éxito ni queda una salida incompleta presentada como definitiva; se informa cómo recuperar o reintentar. |
| CA-009 | Dos sesiones o un reintento concurren sobre la misma elaboración | Guardan o confirman | Se rechaza la revisión obsoleta y no hay pérdida silenciosa ni duplicados inadvertidos. |
| CA-012 | Cambia un dato de origen después de la revisión | Solicito confirmar | Se muestran las diferencias y se exige actualizar y revisar nuevamente antes de confirmar. |
| CA-013 | Practicante propone sustituir un valor | Guarda y un responsable revisa el borrador | Se muestran valores y motivo; se registra la autoría y se revisa la sustitución sin modificar la obra. |
| CA-014 | Un campo está ausente o inválido, o hay un marcador desconocido | Solicito borrador o confirmación | El borrador conserva el ausente como `{{CLAVE}}`; todos los campos deben resolverse para confirmar. Los inválidos y marcadores desconocidos impiden generar. Los valores resueltos se muestran en negritas. |

### HU-003 — Consultar resultados

Como usuario autorizado, quiero revisar y obtener documentos previos para utilizarlos sin perder su historial.

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| CA-010 | Una generación finalizada | Consulto su historial y descargo una salida | Se identifica obra, versión y ejecución y se obtiene el archivo correspondiente. |
| CA-011 | Un usuario sin el permiso requerido | Consulta, modifica, confirma o descarga | El servidor rechaza la operación sin revelar contenido protegido. |
| CA-015 | Una obra, paquete o plantilla fue dada de baja lógica tras generar | Una persona autorizada consulta el historial | Las generaciones previas permanecen disponibles sin alterar sus salidas. |
| CA-016 | Existe un borrador o varias salidas | Una persona autorizada solicita vista previa o descarga | La vista previa se muestra; el borrador descargado lleva BORRADOR en nombre y contenido y las salidas pueden descargarse individualmente o en grupo. |
| CA-017 | Varios documentos seleccionados incluyen uno no disponible o con integridad incorrecta | Solicito el ZIP | No se entrega un paquete parcial y se informa el fallo. |
| CA-018 | Una obra dada de baja tiene historial | Una persona autorizada usa el filtro o sección de bajas | Encuentra la obra y consulta su historial en modo de solo lectura. |
| CA-019 | No existe una política de eliminación aprobada | Transcurre el tiempo o se da de baja una obra | Los archivos y metadatos se conservan sin eliminación automática. |

## 7. Requisitos no funcionales y restricciones

| ID | Requisito/restricción | Verificación |
|---|---|---|
| NFR-001 | Red y procesamiento no bloquean el hilo JavaFX. | Pruebas de cliente y recorrido visual en Windows. |
| NFR-002 | Mantener aislamiento, límites y validaciones del analizador DOCX; justificar cualquier dependencia nueva. | Pruebas de seguridad y revisión de configuración. |
| NFR-003 | Conservar historial y migraciones existentes; Flyway evoluciona el esquema si se aprueba. | Integración en base nueva y actualizada con datos ficticios. |
| NFR-004 | Verificar sustituciones, tablas, encabezados y pies admitidos, así como formato y marcadores pendientes. | Pruebas DOCX y apertura manual de salida de prueba. |
| NFR-005 | Mantener errores comprensibles y permisos aplicados por el servidor. | Pruebas API, seguridad y recorrido de errores. |
| NFR-006 | Limitar cantidad y tamaño total de descargas agrupadas mediante configuración; definir valores iniciales a partir de la configuración vigente y pruebas representativas. | Pruebas de límites y documentación de valores. |

## 8. Decisiones y detalles abiertos

| ID | Pregunta / alternativas | Impacto | Responsable / estado |
|---|---|---|---|
| D-001 | Permisos separados: Gerencial y Administrativo con todos; Practicante consulta/elabora; Invitado sin acceso. | Seguridad y migración de permisos. | Usuario / Decidido, 2026-11-25 |
| D-002 | Instantánea revisada, detección de cambios y nueva revisión antes de confirmar. | Reproducibilidad y concurrencia. | Usuario / Decidido, 2026-11-25 |
| D-003 | Vista previa renderizada y descarga de borradores marcados en nombre y contenido; descarga solo para Gerencial y Administrativo. | Renderizado y experiencia. | Usuario / Decidido, 2026-11-25 |
| D-004 | Reglas estrictas para inválidos y marcadores; opcional ausente vacío con advertencia; estáticos admitidos. | Contenido de salida. | Usuario / Decidido, 2026-11-25 |
| D-004a | Sustituye la salida vacía de D-004: conservar opcionales ausentes como `{{CLAVE}}` y mostrar valores resueltos en negritas. Se mantienen las validaciones y advertencias. | Contenido de salida. | Usuario / Aprobado, 2026-12-02 |
| D-004b | Sustituye D-004a en cuanto a campos faltantes: solo el borrador puede contener marcadores; la confirmación requiere resolver todos los campos. | Borrador y salida definitiva. | Usuario / Aprobado, 2026-12-02 |
| D-005 | Control optimista, confirmación sin duplicados y recuperación explícita ante fallos. | Persistencia y operación. | Usuario / Decidido, 2026-11-25 |
| D-006 | Descarga individual/múltiple e historial consultable tras baja lógica. | API y almacenamiento. | Usuario / Decidido, 2026-11-25 |
| D-007 | Sustitución por generación con motivo y trazabilidad; Practicante puede proponer y el confirmante revisa. | Precedencia y fuente de verdad. | Usuario / Decidido, 2026-11-25 |
| D-008 | Vista previa dentro de BRICA; elegir tecnología tras prueba de viabilidad y fidelidad, con aprobación antes de nuevas dependencias. | Renderizado y experiencia. | Usuario / Decidido, 2026-11-25 |
| D-009 | Descarga múltiple en ZIP completo; abortar y avisar si algún archivo falla o no está disponible. | Integridad de la descarga. | Usuario / Decidido, 2026-11-25 |
| D-010 | Límites configurables de cantidad y tamaño, con valores iniciales basados en revisión y pruebas. | Recursos y operación. | Usuario / Decidido, 2026-11-25 |
| D-011 | Filtro o sección diferenciada de obras dadas de baja y consulta histórica autorizada en solo lectura. | Acceso e interfaz. | Usuario / Decidido, 2026-11-25 |
| D-012 | Retención indefinida sin eliminación automática hasta política y procedimiento aprobados. | Almacenamiento y conservación. | Usuario / Decidido, 2026-11-25 |

La spec está aprobada como definición funcional; la tecnología concreta de vista previa, los valores iniciales de límites y el diseño técnico requieren evaluación y aprobación. Esto no autoriza implementación, migraciones ni dependencias.

## 9. Condición de aceptación

Con datos ficticios, una obra y un paquete configurado, una persona autorizada selecciona, revisa, guarda y retoma una elaboración, confirma la generación y descarga el DOCX; corrige un dato en su origen, genera otra salida y comprueba que la anterior permanece intacta. Se verifican faltantes, permisos, sustituciones, concurrencia, fallos e integridad según las decisiones registradas.

Las pruebas automáticas deben cubrir dominio, API, seguridad, persistencia y procesador documental en entornos aislados. La aceptación manual requiere Windows para JavaFX y apertura de DOCX en un editor compatible, incluyendo cuerpo, tablas, encabezados y pies cuando la plantilla los contenga. Registrar plantilla, versión, entorno, resultados y responsable en `review.md`; todo permanece pendiente hasta contar con evidencia.
