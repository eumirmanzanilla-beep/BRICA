DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM work_attachments
        WHERE deleted_at IS NULL
        GROUP BY work_id, kind HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Existen adjuntos activos duplicados por obra y tipo. Revise y resuelva los duplicados antes de aplicar V21; no se modificaron los datos.';
    END IF;
END $$;

CREATE UNIQUE INDEX uq_work_attachment_active_kind
    ON work_attachments (work_id, kind)
    WHERE deleted_at IS NULL;
