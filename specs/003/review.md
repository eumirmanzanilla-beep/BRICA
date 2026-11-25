# Seguimiento de implementación — Spec 003

**Inicio:** 2026-11-25 · **Última actualización:** 2026-11-25  
**Rama observada:** `docs/spec-003-integrated`
**Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md)

## 1. Estado general

**Estado:** No iniciado. La documentación está propuesta; no se implementó ni aceptó generación documental.

| Criterio/fase | Estado | Evidencia | Pendiente/bloqueo |
|---|---|---|---|
| F0 | Pendiente | Spec aprobada; decisiones D-001 a D-012 registradas. | Detalles técnicos y aprobación del plan. |
| CA-001 a CA-019 / F1–F5 | Pendiente | Sin implementación ni pruebas de esta spec. | Diseño, autorización y verificaciones. |

## 2. Autorizaciones y decisiones

| Fecha | ID | Decisión/alcance | Quién autorizó | Consecuencia |
|---|---|---|---|---|
| 2026-11-25 | — | Crear documentación de spec 003 y nueva rama desde la rama actual. | Usuario | No autoriza implementación, migraciones, commits ni push. |
| 2026-11-25 | D-001 a D-007 | Permisos por rol, instantánea y revisión, vista previa y borradores, validaciones, concurrencia, historial y sustituciones justificadas. | Usuario | Reglas funcionales acordadas; implementación y detalles técnicos siguen pendientes. |
| 2026-11-25 | — | Trasladar las decisiones a `docs/spec-003-integrated` y eliminar la rama local `docs/spec-003-document-generation`. | Usuario | El trabajo continúa en la rama integrada; no autoriza commit ni push. |
| 2026-11-25 | D-008 a D-012 | Vista previa interna, ZIP completo, límites configurables, consulta diferenciada de bajas y retención sin eliminación automática; hacer efectiva la spec. | Usuario | Spec aprobada; selección técnica y plan de implementación pendientes de aprobación. |

## 3. Bitácora cronológica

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

## 4. Verificación acumulada

| Fecha | Comando/escenario | Resultado | Alcance y límites |
|---|---|---|---|
| 2026-11-25 | `git status --short --branch` | Consultado | Identificó rama inicial y archivos ajenos sin seguimiento. |
| 2026-11-25 | `python` para leer DOCX | No ejecutable: Python no disponible en PATH | Lectura alternativa con PowerShell; no se ejecutaron pruebas Python. |
| 2026-11-25 | `git diff --check` | Sin errores | No incluye los archivos nuevos sin seguimiento; se revisaron espacios de estos por separado. |
| 2026-11-25 | Maven, Testcontainers y JavaFX | No ejecutados | Entrega documental; implementación y aceptación pendientes. |

## 5. Cierre de aceptación

- Criterios aceptados con evidencia: ninguno.
- Criterios implementados pero no aceptados: ninguno para esta spec.
- Criterios pendientes/diferidos/bloqueados y motivo: todos; decisiones y desarrollo pendientes.
- Riesgos residuales y operación/despliegue no cubiertos: ver plan.
- Confirmación del responsable y fecha: pendiente.
