# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Primary users are administrative and operations staff within a construction company. They manage client records, construction-work records, and the operational documents associated with those works.

## Product Purpose

BRICA centralizes the information, files, and document configuration used to operate a construction company. A construction work is the central record through which staff manage its client relationship, operational information, authorized source attachments, and associated document configuration.

## Positioning

BRICA is an intentionally minimal, interaction-first internal application. Its workflows guide staff through the next appropriate step, making routine record and document work feel intuitive, smooth, pleasant, and elegant rather than like a generic administrative system.

## Operating Context

Staff use the React desktop web application (`brica-web`, served same-origin by `brica-server`) with the Spring REST API to register and maintain clients and construction works; manage authorized source attachments; configure reference fields, DOCX templates, versions, and packages; preview and generate operational DOCX documents; and consult read-only generation history. The legacy JavaFX client (`brica-client`) remains temporarily during transition. Neither client connects directly to PostgreSQL.

## Capabilities and Constraints

- The available system includes authenticated, authorized operations for clients and construction works; soft deletion, concurrency controls (`ETag`/`If-Match`), and source attachment management are part of the established product behavior.
- Document configuration supports 5-type reference fields (`TEXT`, `DATE`, `AMOUNT`, `NUMBER`, `EMAIL`), DOCX templates, 1-step immutable `.docx` versions, M:N client-linked pinned packages, and resolved values. Source extraction requires human review before confirmation.
- Output-document draft preview (`LibreOfficeDocumentPreviewer` PNG), definitive confirmation, immutable history (`Solo lectura` with `output-preview`), and `.docx`/`.zip` downloads are implemented and gated by server-side permissions; final manual acceptance on Windows + Microsoft Word remains tracked in `specs/004-react-desktop-ui/review.md`.
- The server owns validation, authorization, persistence, and managed file storage.
- PostgreSQL schema evolution is owned by Flyway (`V1`–`V28`); historical document versions must not be silently overwritten.

## Brand Commitments

The BRICA name and the flat, calm *Technical Dossier System* desktop experience (`es-MX`, MXN, 16% VAT) are durable commitments.

## Evidence on Hand

- `README.md`, `specs/004-react-desktop-ui/spec.md`, and `specs/004-react-desktop-ui/review.md` document implemented capabilities, automated test evidence, and pending manual acceptance on Windows + Word.
- `docs/informative/` contains early ERS, DAS, and data-dictionary material that describes intent but does not guarantee present implementation.

## Product Principles

1. Keep the construction work as the understandable center of related operational information.
2. Make routine progress self-evident through clear, guided interaction rather than extra explanation.
3. Preserve human review, authorization, and traceability where operational data and documents change.
4. Prefer focused, calm workflows over administrative complexity.
