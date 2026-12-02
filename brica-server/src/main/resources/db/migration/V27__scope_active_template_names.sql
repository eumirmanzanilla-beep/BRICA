-- Preserve exact, case-sensitive names and release a name on logical deletion.
DROP INDEX uq_document_templates_exact_name;

CREATE UNIQUE INDEX uq_document_templates_work_name
    ON document_templates (work_id, name COLLATE "C")
    WHERE work_id IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX uq_document_templates_client_name
    ON document_templates (client_id, name COLLATE "C")
    WHERE work_id IS NULL AND client_id IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX uq_document_templates_global_name
    ON document_templates (name COLLATE "C")
    WHERE work_id IS NULL AND client_id IS NULL AND deleted_at IS NULL;
