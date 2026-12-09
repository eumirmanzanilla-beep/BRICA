---
name: BRICA
description: Technical Dossier System — interfaz web de escritorio en React para gestión constructora y documental.
colors:
  primary: "#26292C"
  primary-hover: "#3A3F45"
  primary-tint: "#ECEEF1"
  on-primary: "#FFFFFF"
  sidebar-bg: "#26292C"
  sidebar-hover: "#35393E"
  on-sidebar: "#F5F6F8"
  on-sidebar-muted: "#9BA3AE"
  accent-soft: "#DCE9F8"
  on-accent-soft: "#1E3A5F"
  accent-chart: "#7FB0E8"
  surface: "#F5F6F8"
  surface-card: "#FFFFFF"
  surface-hover: "#F0F2F5"
  surface-selected: "#ECEEF1"
  border-subtle: "#E4E7EC"
  border-strong: "#CBD2D9"
  on-surface: "#1C2024"
  on-surface-variant: "#5A6572"
  success: "#1E6B4B"
  success-tint: "#E8F5EE"
  warning: "#9A6700"
  warning-tint: "#FFF5DF"
  danger: "#A63A3A"
  danger-tint: "#FCECEC"
typography:
  headline:
    fontFamily: "Archivo, sans-serif"
    fontSize: "24px"
    fontWeight: 600
  body:
    fontFamily: "PT Sans, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  label:
    fontFamily: "PT Sans, sans-serif"
    fontSize: "13px"
    fontWeight: 700
  mono:
    fontFamily: "Source Code Pro, monospace"
    fontSize: "13px"
    fontWeight: 500
rounded:
  sm: "4px"
  base: "6px"
  md: "8px"
  lg: "12px"
spacing:
  sidebar: "220px"
  table-row: "42px"
  section: "32px"
---

# Design System: BRICA (Technical Dossier System)

## Overview

BRICA utiliza el sistema visual **Technical Dossier System** definido en `specs/004-react-desktop-ui/stitch/` e implementado en `brica-web/src/styles/tokens.css` (Tailwind CSS v4). La interfaz opera en modo plano con bordes `1px`, sin sombras pesadas ni degradados, diseñada para pantallas de escritorio (`1280×800` y `1280×1024` con `0` desbordamiento horizontal).

## Layout & Key Characteristics

- **Sidebar fija de `220px`** (`--color-sidebar-bg: #26292C`) con navegación filtrada por `AccountAccess.permissions`, indicador de conexión `/api/v1/health` y cierre de sesión con CSRF.
- **Tablas densas con filas de `42px`** (`min-h-[42px] h-[42px]`), alineación tabular (`tabular-nums`), acordeones expandibles bajo demanda y paginación en servidor (`X-Total-Count`).
- **Fuentes empaquetadas localmente** (`Archivo`, `PT Sans`, `Source Code Pro` y `Material Symbols Outlined`), sin llamadas externas en tiempo de ejecución.
- **Localización `es-MX`:** importes en MXN (`$485,000.00`), IVA sugerido al `16%`, fechas `DD/MM/YYYY` (`DD/MM/YYYY · HH:mm` en historial), sin `CIF`/`NIF`.
- **Estados semánticos explícitos:** `success` (`#1E6B4B`), `warning` (`#9A6700`) y `danger` (`#A63A3A`) siempre acompañados de texto/insignia (`StatusBadge`), nunca dependientes solo del color.
- **Accesibilidad:** contraste WCAG AA, `aria-invalid`/`role="alert"` en errores de captura, navegación completa con teclado y `0` violaciones críticas o serias en `axe-core`.
