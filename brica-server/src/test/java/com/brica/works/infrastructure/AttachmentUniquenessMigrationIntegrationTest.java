package com.brica.works.infrastructure;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import static org.junit.jupiter.api.Assertions.*;

@Testcontainers
class AttachmentUniquenessMigrationIntegrationTest {
    @Container static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:18-alpine");

    @Test
    void migratesCleanSchemaAndRefusesExistingDuplicatesWithoutChangingThem() {
        var ds = new DriverManagerDataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
        Flyway.configure().dataSource(ds).schemas("direct_install").defaultSchema("direct_install").load().migrate();
        Flyway.configure().dataSource(ds).schemas("fresh_install").defaultSchema("fresh_install").target("21").load().migrate();
        var jdbc = new JdbcTemplate(ds);
        Integer referencesToDuplicate = jdbc.queryForObject("""
                SELECT count(*) FROM pg_constraint fk
                JOIN pg_constraint target ON fk.conindid = target.conindid
                JOIN pg_namespace ns ON ns.oid = target.connamespace
                WHERE ns.nspname = 'fresh_install' AND target.conname = 'uq_works_client_identity'
                  AND fk.contype = 'f'
                """, Integer.class);
        assertEquals(0, referencesToDuplicate, "La restricción V16 tiene claves foráneas dependientes");
        Flyway.configure().dataSource(ds).schemas("fresh_install").defaultSchema("fresh_install").load().migrate();
        assertEquals(1, jdbc.queryForObject("""
                SELECT count(*) FROM pg_constraint c JOIN pg_namespace ns ON ns.oid = c.connamespace
                WHERE ns.nspname = 'fresh_install' AND c.conname = 'uq_works_id_client'
                """, Integer.class));
        assertEquals(0, jdbc.queryForObject("""
                SELECT count(*) FROM pg_constraint c JOIN pg_namespace ns ON ns.oid = c.connamespace
                WHERE ns.nspname = 'fresh_install' AND c.conname = 'uq_works_client_identity'
                """, Integer.class));
        assertEquals(3, jdbc.queryForObject("""
                SELECT count(*) FROM pg_constraint c JOIN pg_namespace ns ON ns.oid = c.connamespace
                WHERE ns.nspname = 'fresh_install'
                  AND c.conname IN ('fk_template_work_client', 'fk_package_work_client', 'fk_extraction_work_client')
                """, Integer.class));
        Flyway.configure().dataSource(ds).target("20").load().migrate();
        Long client = jdbc.queryForObject("INSERT INTO cliente(nombre, representante_legal) VALUES ('Prueba', 'Prueba') RETURNING id_cliente", Long.class);
        Long work = jdbc.queryForObject("INSERT INTO works(client_id, name) VALUES (?, 'Obra') RETURNING id_work", Long.class, client);
        for (int i = 0; i < 2; i++) {
            jdbc.update("""
                    INSERT INTO work_attachments(work_id, kind, original_name, mime_type, relative_path, size_bytes, sha256, registered_at)
                    VALUES (?, 'CONTRACT', 'synthetic.pdf', 'application/pdf', ?, 1, ?, now())
                    """, work, "synthetic-" + i, "a".repeat(64));
        }
        assertThrows(FlywayException.class, () -> Flyway.configure().dataSource(ds).load().migrate());
        assertEquals(2, jdbc.queryForObject("SELECT count(*) FROM work_attachments WHERE work_id=? AND deleted_at IS NULL", Integer.class, work));
        jdbc.update("UPDATE work_attachments SET deleted_at=now() WHERE work_id=? AND relative_path='synthetic-0'", work);
        Flyway.configure().dataSource(ds).load().migrate();
        assertEquals(2, jdbc.queryForObject("SELECT count(*) FROM work_attachments WHERE work_id=?", Integer.class, work));
        assertEquals(1, jdbc.queryForObject("SELECT count(*) FROM work_attachments WHERE work_id=? AND deleted_at IS NULL", Integer.class, work));
        assertThrows(org.springframework.dao.DataIntegrityViolationException.class, () -> jdbc.update("""
                INSERT INTO work_attachments(work_id, kind, original_name, mime_type, relative_path, size_bytes, sha256, registered_at)
                VALUES (?, 'CONTRACT', 'another.pdf', 'application/pdf', 'synthetic-2', 1, ?, now())
                """, work, "a".repeat(64)));
    }
}
