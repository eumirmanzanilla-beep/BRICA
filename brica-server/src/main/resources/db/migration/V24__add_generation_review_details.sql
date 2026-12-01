ALTER TABLE document_generation_documents
    ADD COLUMN substitutions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN substitutions_reviewed BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE document_generation_documents
    ADD CONSTRAINT document_generation_documents_substitutions_reviewed_check
        CHECK (substitutions_reviewed OR substitutions_json = '[]'::jsonb);
