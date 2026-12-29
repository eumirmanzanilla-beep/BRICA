package com.brica.documents.infrastructure;

import java.util.Properties;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.junit.jupiter.api.Assertions.*;

@Testcontainers
class ReactUiDomainAlignmentMigrationIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:18-alpine");

    private JdbcTemplate schemaJdbc(String schema) {
        var ds = new DriverManagerDataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
        var props = new Properties();
        props.setProperty("currentSchema", schema);
        ds.setConnectionProperties(props);
        return new JdbcTemplate(ds);
    }

    private Flyway flyway(String schema, String target) {
        var ds = new DriverManagerDataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
        var props = new Properties();
        props.setProperty("currentSchema", schema);
        ds.setConnectionProperties(props);
        return Flyway.configure()
                .dataSource(ds)
                .schemas(schema)
                .defaultSchema(schema)
                .target(target)
                .load();
    }

    @Test
    void shouldApplyV28OnCleanSchemaWithAllConstraintsDefaultsAndIndexes() {
        String schema = "v28_clean";
        var result = flyway(schema, "28").migrate();
        assertEquals("28", result.targetSchemaVersion);

        var jdbc = schemaJdbc(schema);
        assertEquals(1, jdbc.queryForObject("""
                SELECT count(*) FROM information_schema.tables
                WHERE table_schema = ? AND table_name = 'client_contacts'
                """, Integer.class, schema));
        assertEquals(1, jdbc.queryForObject("""
                SELECT count(*) FROM pg_indexes
                WHERE schemaname = ? AND tablename = 'client_contacts' AND indexname = 'idx_client_contacts_client'
                """, Integer.class, schema));
        assertEquals("NO", jdbc.queryForObject("""
                SELECT is_nullable FROM information_schema.columns
                WHERE table_schema = ? AND table_name = 'works' AND column_name = 'updated_at'
                """, String.class, schema));
        assertEquals(1, jdbc.queryForObject("""
                SELECT count(*) FROM information_schema.tables
                WHERE table_schema = ? AND table_name = 'document_package_clients'
                """, Integer.class, schema));
        assertEquals("NO", jdbc.queryForObject("""
                SELECT is_nullable FROM information_schema.columns
                WHERE table_schema = ? AND table_name = 'document_packages' AND column_name = 'pinned'
                """, String.class, schema));
        assertEquals(150, jdbc.queryForObject("""
                SELECT character_maximum_length FROM information_schema.columns
                WHERE table_schema = ? AND table_name = 'reference_fields' AND column_name = 'visible_name'
                """, Integer.class, schema));
        assertEquals("text", jdbc.queryForObject("""
                SELECT data_type FROM information_schema.columns
                WHERE table_schema = ? AND table_name = 'reference_fields' AND column_name = 'description'
                """, String.class, schema));

        Long packageId = jdbc.queryForObject("""
                INSERT INTO document_packages(client_id, name, state)
                VALUES (NULL, 'Paquete_Global', 'CONFIRMED')
                RETURNING id_package
                """, Long.class);
        assertNotNull(packageId);
        assertFalse(jdbc.queryForObject("SELECT pinned FROM document_packages WHERE id_package = ?", Boolean.class, packageId));

        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "INSERT INTO document_packages(client_id, name, state) VALUES (NULL, '   ', 'CONFIRMED')"));
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(
                "INSERT INTO document_packages(client_id, name, state) VALUES (NULL, NULL, 'CONFIRMED')"));

        assertThrows(DuplicateKeyException.class, () -> jdbc.update(
                "INSERT INTO document_packages(client_id, name, state) VALUES (NULL, 'Paquete_Global', 'CONFIRMED')"));
        jdbc.update("UPDATE document_packages SET deleted_at = now() WHERE id_package = ?", packageId);
        assertEquals(1, jdbc.update(
                "INSERT INTO document_packages(client_id, name, state) VALUES (NULL, 'Paquete_Global', 'CONFIRMED')"));

        String defaultDocType = jdbc.queryForObject("""
                INSERT INTO document_templates(name, state)
                VALUES ('Plantilla_Default', 'DRAFT')
                RETURNING document_type
                """, String.class);
        assertEquals("GENERAL", defaultDocType);

        assertEquals(1, jdbc.update("""
                INSERT INTO reference_fields(key, visible_name, data_type, origin, source_path, description)
                VALUES ('PLAZO_DIAS', 'Plazo en días', 'NUMBER', 'ADDITIONAL', 'PLAZO_DIAS', 'Número de días')
                """));
        assertEquals(1, jdbc.update("""
                INSERT INTO reference_fields(key, visible_name, data_type, origin, source_path)
                VALUES ('CORREO_CONTACTO', ?, 'EMAIL', 'ADDITIONAL', 'CORREO_CONTACTO')
                """, "E".repeat(150)));
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update("""
                INSERT INTO reference_fields(key, visible_name, data_type, origin, source_path)
                VALUES ('INVALID_WORK_NUM', 'Inválido', 'NUMBER', 'WORK', 'name')
                """));
    }

    @Test
    void shouldUpgradeFromV27BackfillingClientsAndPreservingExistingRows() {
        String schema = "v28_upgrade";
        flyway(schema, "27").migrate();
        var jdbc = schemaJdbc(schema);

        long clientId = jdbc.queryForObject("""
                INSERT INTO cliente(nombre, representante_legal)
                VALUES ('Constructora_Previa', 'Rep Legal')
                RETURNING id_cliente
                """, Long.class);
        long workId = jdbc.queryForObject("""
                INSERT INTO works(client_id, name, location, start_date)
                VALUES (?, 'Obra_Previa', 'Mérida', '2026-01-01')
                RETURNING id_work
                """, Long.class, clientId);
        long packageId = jdbc.queryForObject("""
                INSERT INTO document_packages(client_id, name, state)
                VALUES (?, 'Paquete_Existente', 'CONFIRMED')
                RETURNING id_package
                """, Long.class, clientId);
        long templateId = jdbc.queryForObject("""
                INSERT INTO document_templates(name, document_type, state)
                VALUES ('Plantilla_Previa', 'ACTA', 'CURRENT')
                RETURNING id_template
                """, Long.class);

        String workNameBefore = jdbc.queryForObject("SELECT name FROM works WHERE id_work = ?", String.class, workId);
        String templateTypeBefore = jdbc.queryForObject(
                "SELECT document_type FROM document_templates WHERE id_template = ?", String.class, templateId);

        var upgrade = flyway(schema, "28").migrate();
        assertEquals(1, upgrade.migrationsExecuted);
        assertEquals("28", upgrade.targetSchemaVersion);

        assertEquals(workNameBefore, jdbc.queryForObject("SELECT name FROM works WHERE id_work = ?", String.class, workId));
        assertNotNull(jdbc.queryForObject(
                "SELECT updated_at FROM works WHERE id_work = ?", java.time.OffsetDateTime.class, workId));
        assertEquals(templateTypeBefore, jdbc.queryForObject(
                "SELECT document_type FROM document_templates WHERE id_template = ?", String.class, templateId));

        assertEquals(1, jdbc.queryForObject("""
                SELECT count(*) FROM document_package_clients WHERE package_id = ? AND client_id = ?
                """, Integer.class, packageId, clientId));
        assertFalse(jdbc.queryForObject(
                "SELECT pinned FROM document_packages WHERE id_package = ?", Boolean.class, packageId));

        assertEquals(0, jdbc.queryForObject("""
                SELECT count(*) FROM pg_indexes
                WHERE schemaname = ? AND indexname = 'uq_package_client_name'
                """, Integer.class, schema));
        assertEquals(1, jdbc.queryForObject("""
                SELECT count(*) FROM pg_indexes
                WHERE schemaname = ? AND indexname = 'uq_package_active_name'
                """, Integer.class, schema));

        assertEquals(1, jdbc.update(
                "INSERT INTO document_packages(client_id, name, state) VALUES (NULL, 'Paquete_Sin_Cliente', 'CONFIRMED')"));
    }

    @Test
    void shouldFailOnDuplicateActivePackageNamesWithoutWorkIdAndAllowRetryAfterLogicalDelete() {
        String schema = "v28_duplicate_guard";
        flyway(schema, "27").migrate();
        var jdbc = schemaJdbc(schema);

        long client1 = jdbc.queryForObject("""
                INSERT INTO cliente(nombre, representante_legal)
                VALUES ('Cliente_Uno', 'Rep 1')
                RETURNING id_cliente
                """, Long.class);
        long client2 = jdbc.queryForObject("""
                INSERT INTO cliente(nombre, representante_legal)
                VALUES ('Cliente_Dos', 'Rep 2')
                RETURNING id_cliente
                """, Long.class);

        jdbc.update("INSERT INTO document_packages(client_id, name, state) VALUES (?, 'Paquete_Duplicado', 'CONFIRMED')", client1);
        long secondPkg = jdbc.queryForObject("""
                INSERT INTO document_packages(client_id, name, state)
                VALUES (?, 'Paquete_Duplicado', 'CONFIRMED')
                RETURNING id_package
                """, Long.class, client2);

        assertThrows(FlywayException.class, () -> flyway(schema, "28").migrate());
        assertEquals(2, jdbc.queryForObject(
                "SELECT count(*) FROM document_packages WHERE name = 'Paquete_Duplicado'", Integer.class));
        assertEquals(0, jdbc.queryForObject(
                "SELECT count(*) FROM flyway_schema_history WHERE version = '28'", Integer.class));

        jdbc.update("UPDATE document_packages SET deleted_at = now() WHERE id_package = ?", secondPkg);
        var retried = flyway(schema, "28").migrate();
        assertEquals(1, retried.migrationsExecuted);
        assertEquals(1, jdbc.queryForObject(
                "SELECT count(*) FROM flyway_schema_history WHERE version = '28'", Integer.class));
    }
}
