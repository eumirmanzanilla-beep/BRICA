---
name: brica-refactor
description: "Ejecuta refactors que preservan el comportamiento en BRICA. Úsala al mover clases, dividir componentes React o servicios, extraer diálogos o reorganizar Clientes, Obras u otros módulos."
---

## Delimitar el cambio

- Lee AGENTS.md y el plan aprobado, si existe. Revisa la rama, el estado de Git y el código actual. Verifica las rutas en el checkout antes de usar notas de un refactor anterior.
- Identifica el flujo que debe conservarse y sus consumidores. En Clientes y Obras, revisa las operaciones, la paginación, los estados de la pantalla y el manejo de errores que correspondan. Si existe control optimista mediante ETag e If-Match, conserva el tratamiento del conflicto.
- Si la tarea requiere cambiar el comportamiento, identifica ese cambio como un requisito separado y aplica el flujo de aprobación de AGENTS.md.

## Ejecutar en pasos comprobables

1. Localiza la clase o componente y sus usos en Java (`brica-server`), TypeScript/React (`brica-web`) y pruebas. Distingue código compartido de código propio de una funcionalidad.
2. Extrae o mueve una responsabilidad a la vez. Ajusta paquetes, imports, rutas y consumidores en el mismo paso.
3. Conserva el contrato REST, la hidratación de sesión/CSRF, las validaciones, las `queryKeys` de TanStack Query y los estados de carga o error que ya espera el usuario.
4. Revisa el diff y el estado de Git. Confirma que cada archivo nuevo forma parte del cambio y que las rutas antiguas ya no se utilizan. Ejecuta las comprobaciones Maven y/o de `brica-web/` pertinentes del módulo afectado.
5. Si cambió la presentación, deja un caso concreto para abrir y recorrer la pantalla en el navegador. Registra por separado la compilación, las pruebas automatizadas y la verificación visual.
