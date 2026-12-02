ALTER TABLE document_generations
    ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE,
    ALTER COLUMN failure TYPE VARCHAR(1000);

ALTER TABLE document_generations
    ADD CONSTRAINT document_generations_deleted_state_check
        CHECK (deleted_at IS NULL OR state IN ('DRAFT', 'ERROR'));

CREATE INDEX document_generations_work_active_idx
    ON document_generations(work_id, created_at DESC, id_generation DESC)
    WHERE deleted_at IS NULL;
