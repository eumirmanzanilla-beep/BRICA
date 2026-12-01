ALTER TABLE document_generation_documents
    DROP CONSTRAINT document_generation_documents_substitutions_reviewed_check;

ALTER TABLE document_generation_documents
    ADD CONSTRAINT document_generation_documents_substitutions_reviewed_check
        CHECK (output_file_id IS NULL OR substitutions_reviewed OR substitutions_json = '[]'::jsonb);
