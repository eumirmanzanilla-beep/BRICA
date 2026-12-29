# Especificación de Requisitos de Software (ERS) — BRICA

**Versión:** 2.0.0 · **Estado:** En revisión · **Fecha:** 2026-12-29

---

## 1. Propósito y alcance

Esta especificación define los requisitos funcionales, no funcionales, restricciones y casos de uso del **producto final BRICA**, sistema web interno de una constructora para centralizar obras. El Sistema surge de la necesidad de automatizar la elaboración de documentación asociada con la ejecución de obras y la prestación de servicios, reduciendo la captura repetitiva de información que actualmente debe trasladarse entre contratos, presupuestos, estimaciones, actas, reportes y otros documentos administrativos

### 1.1 Definiciones del dominio

| Término | Definición |
|---|---|
| **Requisitos funcionales** | Condición o comportamiento asociado a una funcionalidad que el Sistema deberá proporcionar a sus usuarios. Su prefijo identificador será **RF**. |
| **Obra** | Eje central del sistema. Reúne datos generales, datos contractuales base (número de contrato, contratista, montos con IVA en MXN, fechas contractuales y fecha real), campos adicionales, adjuntos fuente y su presupuesto/convenios/generaciones. |
| **Adjunto fuente** | Archivo original de contrato (`.pdf`, `.docx`) o presupuesto base (`.xlsx`, `.xls`, `.pdf`) asociado a una obra (máx. `10 MiB`), descargable en todo momento y utilizable para extracción asistida. |
| **Presupuesto** | Estructura jerárquica de costos de una obra organizada en revisiones inmutables (`Budget` → `BudgetRevision` → `BudgetSection` → `BudgetItem`), con una revisión principal vigente. |
| **Convenio modificatorio** | Modificación formal a una obra con fecha de entrada en vigor (y archivo soporte opcional) que actualiza monto final/IVA, fecha de término, partidas del presupuesto u otros campos autorizados sin alterar generaciones históricas. |
| **Campo de referencia** | Dato reutilizable identificado por clave canónica `{{CLAVE}}` (`TEXT`, `DATE`, `AMOUNT`, `NUMBER`, `EMAIL`), predefinido del sistema (`CLIENT`/`WORK`) o adicional definido por el usuario. |
| **Plantilla documental** | Tipo de documento operativo perteneciente a un paquete, respaldado por versiones inmutables `.docx` con marcadores escalares planos `{{CLAVE}}`. |
| **Paquete documental** | Agrupación de plantillas configurable para clientes (M:N), para uso general o exclusivo de una obra, con fijado opcional (`pinned`) y etapa operativa opcional (`Inicio`, `Convenio`, `Cierre`, `General`). |
| **Generación documental** | Instancia de elaboración de documentos para una obra (`DRAFT` → `FINALIZED`) ligada a un paquete, versiones exactas de plantilla y valores resueltos, con previsualización PNG y salidas `.docx` inmutables. |
| **Solicitud de autorización** | Petición registrada por un usuario sin permiso directo (acción acotada) para que un usuario con permiso y mayor jerarquía la apruebe o rechace con trazabilidad. |

---

## 2. Actores del sistema

| Actor | Rol base sugerido | Descripción |
|---|---|---|
| **Dirección / Gerencial** | `Gerencial` (nivel 4) | Acceso operativo completo, administración de usuarios/roles (`USERS_ADMIN`), reapertura de obras cerradas y resolución de solicitudes jerárquicas. |
| **Personal Administrativo** | `Administrativo` (nivel 3) | Gestión operativa de clientes, obras, presupuestos, convenios, configuración documental, generación/exportación y resolución de solicitudes dentro de sus permisos. |
| **Practicante** | `Practicante` (nivel 2) | Consulta de catálogo operativo y armado de borradores o propuestas dentro del catálogo acotado de solicitudes de autorización. |
| **Invitado** | `Invitado` (nivel 1) | Acceso estrictamente de solo lectura según los permisos asignados. |
| **Cliente externo** | *(No interactúa)* | No accede al sistema; provee contratos, presupuestos y formatos `.docx`, y recibe los documentos generados. |

> **Regla de autorización:** Los permisos reales se evalúan en el servidor por clave de permiso (`Permission`), no únicamente por el nivel jerárquico del rol. El nivel jerárquico interviene además en el flujo de resolución de solicitudes (`CU-09`).

---

## 3. Requisitos funcionales (`RF`)

### 3.1 Clientes, Obras y Contrato base

- **RF-01 — Registro de obras:** El sistema deberá permitir registrar una obra asociada obligatoriamente a un cliente activo, capturando datos generales, datos contractuales base (número de contrato, contratista, montos con IVA sugerido al `16%` en MXN, fechas contractuales) y campos adicionales definidos en el catálogo.
- **RF-02 — Gestión de clientes y contactos:** El sistema deberá permitir registrar, consultar, listar, editar y dar de baja lógica clientes (incluyendo razón social, representante legal, denominación documental opcional, `0+` contactos con validación de correo y asociación M:N con paquetes documentales). Las obras históricas de un cliente dado de baja deberán conservarse identificando su estado (`clientDeleted`).
- **RF-03 — Fuente común de datos reutilizable:** El sistema deberá mantener la información vigente de Cliente y Obra como fuente única para resolver automáticamente los marcadores `{{CLAVE}}` en múltiples documentos sin recaptura repetitiva.
- **RF-05 — Edición y corrección de obra con concurrencia:** El sistema deberá permitir consultar, corregir y completar la información de una obra vigente mediante control de concurrencia optimista (`ETag`/`If-Match`) y baja lógica controlada, preservando intactas todas las generaciones documentales emitidas previamente.
- **RF-09 — Regeneración con datos actualizados:** Al actualizarse la información de una obra o cliente, el sistema deberá utilizar los nuevos valores únicamente en generaciones nuevas o borradores actualizados explícitamente, sin sobrescribir generaciones definitivas existentes.
- **RF-28 — Gestión de adjuntos fuente de obra:** El sistema deberá permitir adjuntar, listar, descargar en cualquier momento y retirar lógicamente archivos de contrato (`.pdf`, `.docx`) y presupuesto base (`.xlsx`, `.xls`, `.pdf`) de hasta `10 MiB` por archivo, indicando visualmente cuando una obra carezca de adjuntos vigentes (`Doc. pendiente`).

### 3.2 Extracción automática y Presupuestos

- **RF-04 — Extracción asistida de fuentes con revisión humana:** El sistema deberá analizar en un entorno aislado los adjuntos fuente seleccionados de una obra (`PDF`, `DOCX`, `XLS`, `XLSX`) para extraer fragmentos de evidencia, proponer valores para Obra/Cliente/Campos adicionales y proponer estructura de Presupuesto. Ningún valor extraído modificará los datos vigentes sin revisión y confirmación humana explícita por destino.
- **RF-29 — Gestión de presupuestos por partidas:** El sistema deberá mantener el presupuesto detallado de la obra mediante revisiones inmutables (`Budget` → `BudgetRevision` → `BudgetSection` → `BudgetItem`), permitiendo consultar secciones/partidas, crear revisiones confirmadas (desde extracción o edición/convenio) y seleccionar la revisión principal vigente con control `ETag`/`If-Match`.

### 3.3 Convenios y Cierre de obra

- **RF-21 — Registro de convenios modificatorios:** El sistema deberá permitir registrar convenios asociados a una obra vigente indicando título/identificador, descripción, archivo soporte opcional (`.pdf`/`.docx`), **fecha de entrada en vigor** y los cambios aplicados (monto contratado/subtotal/IVA, fecha de término, partidas/materiales del presupuesto u otros campos autorizados).
- **RF-22 — Aplicación y preservación temporal de convenios:** Al entrar en vigor un convenio (fecha efectiva igual o anterior a la operación actual), los nuevos valores pasarán a ser los vigentes de la obra (y generarán una nueva revisión inmutable de presupuesto si aplica), conservando el historial de convenios e impidiendo que se alteren las generaciones documentales emitidas antes de su vigencia.
- **RF-10 — Flujo de cierre de obra:** El sistema deberá permitir ejecutar el cierre formal de una obra, guiando la captura de la fecha real de terminación, la transición de estado a `COMPLETED` y la selección/emisión de su paquete de documentación de cierre.
- **RF-30 — Protección de obra cerrada:** Una vez marcada una obra como `COMPLETED`, el sistema restringirá las ediciones directas de sus datos generales/contractuales/presupuesto (manteniendo disponible consulta, historial, descarga y convenios/documentación de cierre según reglas), permitiendo su reapertura únicamente por un usuario con rol `Gerencial` y trazabilidad.

### 3.4 Catálogo de campos, Paquetes y Plantillas DOCX

- **RF-31 — Catálogo de campos de referencia:** El sistema deberá mantener los 17 campos fijos del sistema (`CLIENT` y `WORK`) protegidos contra eliminación y permitir administrar campos adicionales con clave canónica `{{CLAVE}}` (`[A-Z0-9_]{1,50}`), tipo (`TEXT`, `DATE`, `AMOUNT`, `NUMBER`, `EMAIL`), etiqueta visible (hasta `150` caracteres) y descripción.
- **RF-11 — Paquetes documentales M:N y por obra:** El sistema deberá soportar paquetes documentales configurables asociados a uno o múltiples clientes (`M:N`), paquetes generales o exclusivos de una obra, con fijado prioritario (`pinned`), control de disponibilidad (`ready`) y concurrencia (`ETag`/`If-Match`).
- **RF-12 — Clasificación opcional por etapa:** El sistema deberá permitir asignar opcionalmente una etapa operativa a cada paquete documental (`Inicio`, `Convenio`, `Cierre`, `General`) para facilitar su filtrado y selección durante el ciclo de vida de la obra.
- **RF-13 — Alta y mantenimiento de plantillas:** El sistema deberá permitir crear, editar y dar de baja lógica plantillas documentales dentro de un paquete, manteniendo unicidad de nombre activo en su ámbito.
- **RF-14 — Versionado inmutable de plantillas `.docx`:** El sistema deberá permitir registrar nuevas versiones `.docx` en un solo paso, analizar automáticamente sus marcadores escalares `{{CLAVE}}` contra el catálogo, rechazar con diagnóstico detallado archivos inválidos, macros o marcadores no reconocidos, renombrar versiones sin alterar el archivo binario, alternar disponibilidad (`CURRENT`/`NOT_CURRENT`) y descargar una copia del `.docx` fuente.
- **RF-15 — Composición y validación de paquetes:** El sistema deberá permitir configurar qué plantillas integran cada paquete y calcular automáticamente su estado de disponibilidad (`ready`) cuando cuente con al menos una plantilla activa con versión vigente.

### 3.5 Generación, Previsualización e Historial documental

- **RF-06 — Sustitución controlada de marcadores:** El sistema deberá sustituir los marcadores `{{CLAVE}}` de cada versión de plantilla seleccionada usando los valores vigentes de la obra/cliente, resaltando en negritas los valores resueltos en el `.docx` resultante y conservando el formato original de la plantilla.
- **RF-08 — Selección de paquete, plantillas y versiones:** Para generar documentación, el sistema deberá presentar únicamente paquetes listos disponibles para la obra/cliente y permitir seleccionar una o varias plantillas/versiones vigentes.
- **RF-16 — Previsualización compilada PNG:** Antes de confirmar una generación definitiva, el sistema deberá renderizar en servidor una vista previa por páginas (PNG) del documento compilado con los datos reales de la obra mediante LibreOffice, rechazando la previsualización si existen campos con formato inválido.
- **RF-17 — Conservación de borradores y trazabilidad:** El sistema deberá vincular cada generación con su obra, paquete, revisión de paquete y versión exacta de plantilla, conservando la selección al reanudar borradores (`DRAFT`) con clave de idempotencia (`creationKey`) y control `If-Match`.
- **RF-18 — Validación de campos faltantes e inválidos (`D-004b`):** Antes de emitir documentos definitivos, el sistema deberá detectar todos los marcadores faltantes o con formato inválido, mostrar alertas detalladas con ruta directa para *Completar en registro* y bloquear la confirmación definitiva mientras persista cualquier error.
- **RF-23 — Guardado parcial de borradores:** El sistema deberá permitir guardar parcialmente una generación como borrador (`DRAFT`) y retomarla o descartarla posteriormente antes de su confirmación definitiva.
- **RF-24 — Exportación e historial de solo lectura:** El sistema deberá permitir consultar el historial global de generaciones finalizadas (incluyendo filtro para obras dadas de baja), previsualizar salidas definitivas en PNG y descargar borradores marcados (`.docx`) o documentos definitivos individuales (`.docx`) y en lote (`.zip`).

### 3.6 Seguridad, Administración de Usuarios y Solicitudes Jerárquicas

- **RF-26 — Autenticación, roles y permisos:** El sistema deberá autenticar mediante sesión en servidor protegida contra CSRF, validar permisos granulares en cada caso de uso del servidor y administrar roles con niveles jerárquicos.
- **RF-32 — Administración de usuarios y roles en interfaz web:** El sistema deberá proveer una pantalla protegida (`USERS_ADMIN`, asignado inicialmente a `Gerencial`) para dar de alta usuarios, asignar o cambiar su rol, activar/desactivar cuentas, restablecer contraseñas cumpliendo la política vigente y consultar/ajustar permisos de roles, reservando la consola CLI únicamente para arranque inicial o recuperación de emergencia.
- **RF-27 — Solicitudes de autorización jerárquica:** El sistema deberá permitir que usuarios de roles menores sin permiso directo registren solicitudes dentro de un catálogo acotado (**confirmar generación documental**, **registrar/modificar datos o presupuesto de obra**, **registrar/aplicar convenio**) para que un usuario con el permiso requerido y mayor jerarquía pueda aprobarlas (ejecutando la acción de forma atómica) o rechazarlas con motivo registrado.

### 3.7 Requisitos históricos retirados del producto

- **`RF-07` `[RETIRADO]`:** Reutilización de datos en estimaciones posteriores (fuera de alcance junto con Estimaciones).
- **`RF-19` `[RETIRADO]`:** Captura de información por periodo de estimación.
- **`RF-20` `[RETIRADO]`:** Generación sucesiva de documentación de estimaciones.
- **`RF-25` `[RETIRADO]`:** Catálogo configurable de impuestos para documentación de cobro de estimaciones.

---

## 4. Requisitos no funcionales (`RNF`) y Restricciones (`RES`)

### 4.1 Requisitos no funcionales

| ID | Categoría | Especificación verificable |
|---|---|---|
| **RNF-01** | Consistencia de datos | Toda generación documental parte de la fuente única vigente en PostgreSQL; las emisiones definitivas conservan snapshot e inmutabilidad. |
| **RNF-02** | Usabilidad e idioma | Interfaz web localizada íntegramente a español de México (`es-MX`), moneda `MXN`, IVA sugerido `16%` y formato de fecha `DD/MM/YYYY`. |
| **RNF-03** | Retroalimentación clara | Toda operación informa éxito o error estructurado (`ProblemDetail` RFC 7807) con mensaje comprensible y sugerencia de acción, sin exponer trazas técnicas al usuario. |
| **RNF-04** | Integridad documental | Archivos físicos almacenados con verificación `SHA-256`, escritura atómica, prevención de path-traversal/symlinks y respaldo conjunto con PostgreSQL. |
| **RNF-05** | Seguridad de transporte y sesión | HTTPS obligatorio en producción (`BRICA_ALLOW_HTTP=false`), soporte para proxy inverso TLS (`ForwardedHeaders`), cookies `HttpOnly` + `SameSite=Strict` + `Secure`, expiración de sesión por inactividad, protección CSRF, límite contra fuerza bruta en login y `BCrypt` coste `10` (máx. `72` bytes UTF-8 sin truncamiento). |
| **RNF-06** | Seguridad de archivos | Protección contra XXE, zip-bombs (límites de entradas y tamaño expandido), macros (`macroEnabled` / `vbaProject`) y regiones OOXML no admitidas en plantillas `.docx` y fuentes extraídas. |
| **RNF-07** | Rendimiento y concurrencia | Límites de concurrencia (`Semaphore`) en renderizado Python y conversión LibreOffice para proteger memoria del servidor; tablas paginadas en servidor (`X-Total-Count`) y bloqueo optimista (`ETag`/`If-Match`). |
| **RNF-08** | Disponibilidad y diagnóstico | Endpoint de salud real verificando base de datos, almacenamiento y herramientas documentales, con registros de diagnóstico sanitizados en servidor. |
| **RNF-09** | Accesibilidad y escritorio | Cero desbordamiento horizontal en `1280×800` y `1280×1024`, navegación completa por teclado, contraste WCAG AA y `0` violaciones críticas/serias en `axe-core`. |
| **RNF-10** | Mantenibilidad | Separación modular acíclica en backend y frontend, código formateado/verificado automáticamente en CI y suites reproducibles (JUnit + Testcontainers, Python `unittest`, Vitest, Playwright). |

### 4.2 Restricciones

- **RES-01:** Los presupuestos fuente de entrada provienen comúnmente de hojas de cálculo Excel (`.xlsx`/`.xls`) o documentos PDF; las plantillas de salida son exclusivamente archivos Word (`.docx`) con marcadores escalares `{{CLAVE}}` (sin tablas dinámicas ni bucles Jinja).
- **RES-02:** El sistema debe respetar intacto el diseño visual y estructura de los formatos `.docx` proporcionados por cada cliente.
- **RES-03:** Modificar o versionar una plantilla no altera obras ni documentos emitidos con anterioridad.
- **RES-04:** La operación en producción corre en servidor propio de la empresa (Windows Server / Windows Pro o Linux con Docker) atendiendo navegadores de escritorio en computadoras Windows de la red interna.
- **RES-05:** El cliente web nunca accede directamente a PostgreSQL ni al sistema de archivos del servidor.
- **RES-06:** Los datos y archivos persistentes no deben destruirse en actualizaciones; la evolución del esquema utiliza exclusivamente nuevas migraciones Flyway (`V29+`).

---

## 5. Catálogo de Casos de Uso (`CU`)

| ID | Nombre | Actores | Estado en código actual |
|---|---|---|---|
| **CU-01** | Registrar obra (con adjuntos fuente) | Administrativo / Gerencial | Implementado (`brica-web` + `brica-server`) |
| **CU-02** | Consultar y actualizar información de obra | Administrativo / Gerencial | Implementado (`brica-web` + `brica-server`) |
| **CU-03** | Configurar paquete documental (M:N, etapa y fijado) | Admin. Documental | Implementado (falta atributo opcional *etapa*) |
| **CU-04** | Generar documentación de una obra | Administrativo / Gerencial | Implementado (`brica-web` + `brica-server`) |
| **CU-05** | Registrar y aplicar convenio modificatorio | Administrativo / Gerencial | Pendiente de diseño e implementación |
| **CU-06** | Cerrar obra y generar documentación de cierre | Administrativo / Gerencial | Parcial (existe estado `COMPLETED` y fecha real; falta flujo guiado de cierre y protección) |
| **CU-07** | Consultar historial y exportar documentación | Todos según permiso | Implementado (`brica-web` + `brica-server`) |
| **CU-08** | Configurar plantilla documental y versiones `.docx` | Admin. Documental | Implementado (`brica-web` + `brica-server`) |
| **CU-09** | Gestionar solicitudes de autorización jerárquica | Solicitante (menor) / Autorizador (mayor) | Pendiente de diseño e implementación |
| **CU-10** | `[RETIRADO]` Elaborar estimación de una obra | — | Excluido del producto |
| **CU-11** | Administrar clientes y catálogo de campos de referencia | Administrativo / Gerencial | Implementado (`brica-web` + `brica-server`) |
| **CU-12** | Administrar usuarios, roles y permisos en interfaz web | Usuario con `USERS_ADMIN` (`Gerencial`) | Parcial (solo CLI `security-admin` en backend; sin API/UI web) |
| **CU-13** | Extraer y revisar datos de documentos fuente | Administrativo / Gerencial | Parcial (motor backend en `extraction`; sin UI y con aislamiento frágil en Docker/Windows) |
| **CU-14** | Consultar y administrar presupuestos de obra | Administrativo / Gerencial | Parcial (tablas y API básica en `budgets`; sin UI ni vínculo con convenios) |

*(Las especificaciones detalladas paso a paso de los CU ya implementados en Spec 004 residen en [`specs/004-react-desktop-ui/spec.md`](../specs/004-react-desktop-ui/spec.md); los flujos de `CU-05`, `CU-06`, `CU-09`, `CU-12`, `CU-13` y `CU-14` se detallarán en sus respectivas specs `specs/005+` tras completar `docs/das.md` y `docs/data-dictionary.md`.)*

---

## 6. Matriz de Trazabilidad

| Requisitos (`RF`) | Caso(s) de uso | Módulo(s) responsable(s) | Estado actual |
|---|---|---|---|
| `RF-01`, `RF-03`, `RF-05`, `RF-09`, `RF-28` | `CU-01`, `CU-02` | `works`, `brica-web/works` | Implementado (requiere refactor de tamaño y limpieza legacy) |
| `RF-02` | `CU-11` | `clients`, `brica-web/clients` | Implementado |
| `RF-31`, `RF-11`, `RF-13`, `RF-14`, `RF-15` | `CU-03`, `CU-08`, `CU-11` | `documents`, `brica-web/documents` | Implementado (requiere retiro de endpoints 2-pasos legacy) |
| `RF-12` | `CU-03`, `CU-06` | `documents`, `brica-web/documents` | Pendiente (etapa opcional en paquetes) |
| `RF-06`, `RF-08`, `RF-16`, `RF-17`, `RF-18`, `RF-23`, `RF-24` | `CU-04`, `CU-07` | `generation`, `brica-web/generation` | Implementado (requiere `Semaphore`/logging en LibreOffice y refactor `GenerationService`) |
| `RF-26` | Todos | `server.security`, `brica-web/auth` | Implementado (requiere expiración de sesión, rate-limit y proxy TLS) |
| `RF-32` | `CU-12` | `server.security`, `brica-web/settings` | Pendiente (UI + API web de usuarios/roles) |
| `RF-04` | `CU-13` | `extraction`, `brica-web/works` | Parcial (sin UI, aislamiento incompatible con Docker/Windows actual) |
| `RF-29` | `CU-14` | `budgets`, `brica-web/works` | Parcial (sin UI, código comprimido) |
| `RF-21`, `RF-22` | `CU-05` | `agreements` (nuevo), `works`, `budgets` | Pendiente |
| `RF-10`, `RF-30` | `CU-06` | `works`, `generation`, `brica-web/works` | Parcial (falta flujo guiado de cierre y bloqueo de edición) |
| `RF-27` | `CU-09` | `approvals` / `security` (nuevo) | Pendiente |
| `RF-07`, `RF-19`, `RF-20`, `RF-25` | `CU-10` | — | `[RETIRADO]` |
