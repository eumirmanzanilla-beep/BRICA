# Plan por fases — Refactor de la interfaz JavaFX de BRICA

- **Fecha:** 2026-12-02
- **Estado:** F1 implementada; aceptación visual y funcional pendiente. F2–F7 pendientes.
- **Rama revisada:** `refactor/UI-client`, sincronizada con su remota y con el árbol limpio antes de crear este documento.

## Objetivo y alcance

Guiar al personal administrativo desde el registro de un cliente hasta la generación documental de una obra. Cada pantalla debe indicar el contexto, el paso actual y la acción siguiente. Los usuarios podrán entrar directamente a un cliente, una obra, un borrador o un resultado existente.

El trabajo se limita a la presentación y navegación de `brica-client`. Se conservan las operaciones disponibles, la API, la sesión y el CSRF, los permisos, las validaciones, la paginación, el trabajo asíncrono y los mecanismos de concurrencia, recuperación e idempotencia donde ya existen.

Usar [AGENTS.md](../AGENTS.md), [DESIGN.md](../DESIGN.md) y el código de la rama. Las specs [001](../specs/001/spec.md), [002](../specs/002/spec.md) y [003](../specs/003/spec.md) ayudan a entender los flujos. El seguimiento histórico de la Spec 003 es anterior a parte de la implementación actual: verificar las capacidades en el código antes de usarlo como inventario.

## Cómo avanzar

1. **Empezar por la primera fase pendiente autorizada.** Revisar `git status --short --branch`, identificar cambios ajenos y recorrer la pantalla actual. Anotar sus entradas, acciones, permisos y estados, incluidos carga, vacío, error y solo lectura donde correspondan.
2. **Editar solo el bloque de esa fase.** Mantener los flujos de las fases posteriores utilizables con su interfaz actual. Adoptar los estilos compartidos módulo por módulo; evitar sustituir globalmente estilos que usen pantallas aún pendientes. Cambiar juntos los FXML, controladores, recursos y pruebas afectados.
3. **Verificar antes de pasar a la siguiente fase.** Ejecutar `.\mvnw.cmd -pl brica-client test` y `git diff --check`. En Windows, abrir la pantalla por su entrada normal y ejecutar el recorrido de aceptación indicado. Comprobar teclado, foco visible y legibilidad al tamaño mínimo admitido.
4. **Entregar la fase para revisión.** Registrar el diff, los comandos y resultados, el recorrido manual y cualquier limitación en el seguimiento de este archivo. Si aparece una regla de negocio ambigua, detener el cambio afectado y consultar. Si falla un criterio de salida, corregirlo en la misma fase o dejarla bloqueada con el motivo. Esperar aprobación para pasar a la siguiente fase.

Cada fase produce una versión comprobable del cliente. La aprobación de una fase no autoriza commits, push, PR ni despliegues a un ambiente.

## Fases y criterios de salida

| Fase | Implementación acotada | Criterio de salida |
|---|---|---|
| **F1. Base visual, sesión e inicio** | Aplicar el diseño «Dossier de obra» en acceso, inicio y navegación principal (`auth`, `shell`, `styles/app.css`). Definir estilos reutilizables para acción primaria, secundaria y destructiva; estados con texto explícito de **Error**, **Advertencia**, **Confirmación** y **Éxito**; y foco visible. | Iniciar y cerrar sesión, comprobar conexión y llegar a las rutas habilitadas. Verificar error de inicio de sesión y un usuario con acceso restringido. Las pantallas pendientes conservan su funcionamiento. |
| **F2. Clientes** | Simplificar listado y formulario (`clients`). Destacar el registro; acercar edición y baja al cliente seleccionado; separar actualización y paginación. Tras guardar, ofrecer un acceso a Obras si el usuario tiene los permisos requeridos para registrar una obra. La creación sigue siendo una decisión explícita del usuario. | Crear, editar, consultar y dar de baja clientes de prueba; recorrer la paginación y comprobar la validación de nombre. Verificar la transición a Obras con permisos y su ausencia cuando no corresponda. |
| **F3. Obras y adjuntos** | Ordenar listado, detalle y asistente (`works`). Mostrar «Paso X de Y», qué debe hacerse y cuándo se guarda la obra. Mantener visibles y diferenciadas las entradas permitidas a extracción, configuración y generación. | Registrar una obra con cliente existente, con y sin adjuntos; volver entre pasos y cerrar antes y después de crear la obra. Comprobar edición, baja, acceso al historial disponible y manejo de conflicto de edición. |
| **F4. Extracción** | Ordenar `extraction` por fuentes, análisis, revisión y confirmación. Agrupar acciones de fragmentos, propuestas, presupuestos y mapeos junto al contenido afectado; conservar el acceso a intentos y a revisiones previas. | Analizar fuentes de prueba, guardar y retomar un borrador, revisar propuestas y presupuestos, confirmar los bloques autorizados y comprobar que cancelar no revierte bloques ya confirmados. |
| **F5. Configuración documental** | Ordenar `documents` por campos y valores, plantillas y versiones, y paquetes. Separar consulta, edición, registro de versiones, recuperación de operaciones y confirmación de paquetes. Conservar las entradas desde el catálogo y desde la obra. | Consultar campos y valores; registrar una versión DOCX y comprobar las rutas de recuperación y de consulta de bajas; guardar, retomar y confirmar un paquete. Verificar permisos de consulta y administración. |
| **F6. Generación final** | En `generation`, presentar selección de paquete y plantillas, revisión del borrador, confirmación y resultado. Dar acceso directo al historial y a la reanudación. Mostrar las acciones pertinentes según etapa, selección y permiso. | Preparar y reanudar un borrador con la misma versión fijada; revisar procedencia, faltantes, sustituciones y cambios de origen; abrir la vista previa y confirmar con el permiso correspondiente. Descargar y abrir un DOCX de prueba y comprobar el ZIP. Verificar errores recuperables y consulta autorizada del historial, incluida una obra dada de baja. |
| **F7. Recorrido completo** | Revisar la continuidad desde Inicio y Clientes hasta la descarga, además de los accesos directos a expedientes existentes. Ajustar solo inconsistencias encontradas en el recorrido. | `.\mvnw.cmd -pl brica-client verify` y `git diff --check` aprobados. En Windows, recorrer cliente → obra → preparación → generación → descarga con datos ficticios, comprobar teclado y permisos restringidos, y registrar qué escenarios quedaron pendientes y por qué. |

## Pautas para aplicar en cada pantalla

- Una acción primaria por pantalla o paso; las secundarias aparecen junto al registro o sección que afectan. Evitar un menú genérico como sustituto de una fila de botones.
- Numerar secuencias reales. Distinguir el paso actual, lo guardado y qué ocurre al volver o cerrar. Explicar cómo continuar en estados vacíos o bloqueados.
- Mantener Segoe UI, las superficies claras y el verde documental según `DESIGN.md`. Los estados deben reconocerse por texto, además del estilo. Las acciones destructivas conservan su confirmación.
- Si una fase cambia una vista, comprobar `fx:controller`, `fx:id`, handlers, rutas `FXMLLoader` y las pruebas de contrato aplicables. En recorridos con servidor, usar una instancia aislada y datos ficticios.

## Seguimiento

| Fase | Estado | Evidencia o bloqueo |
|---|---|---|
| F1 | Implementada; aceptación pendiente | `.\mvnw.cmd -pl brica-client test`: 43 pruebas aprobadas. `git diff --check`: sin errores. Pendiente abrir el cliente en Windows y verificar sesión, conexión, navegación, error de acceso, foco y permisos con servidor y usuarios de prueba aislados. |
| F2–F7 | Pendientes | Completar y revisar la fase anterior antes de iniciar la siguiente. |

### F1 — Registro de cambios

- Se conservaron las rutas del shell y la comprobación de conexión en la barra lateral; se retiraron del inicio los accesos duplicados a Obras y a la comprobación de conexión.
- Los accesos del inicio a Clientes y Obras indican cuándo falta el permiso de lectura. La autorización del servidor no cambia.
- Los mensajes de acceso y conexión distinguen explícitamente errores, advertencias y éxito; se añadieron estilos reutilizables de estado y contornos de foco para el shell y el acceso.
- La prueba de contratos FXML incluye ahora la pantalla de acceso. Estas pruebas no sustituyen la carga visual ni el recorrido manual.
