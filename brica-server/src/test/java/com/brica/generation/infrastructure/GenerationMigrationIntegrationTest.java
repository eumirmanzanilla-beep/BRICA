package com.brica.generation.infrastructure;

import java.util.Map;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.junit.jupiter.api.Assertions.*;

@Testcontainers
class GenerationMigrationIntegrationTest {
    @Container
    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:18-alpine");

    @Test
    void shouldCreateGenerationHistoryAndGrantOnlyTheApprovedStandardPermissions() {
        var dataSource = new DriverManagerDataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
        Flyway.configure().dataSource(dataSource).load().migrate();
        var jdbc = new JdbcTemplate(dataSource);

        assertEquals(2, jdbc.queryForObject("""
                select count(*) from information_schema.tables
                where table_schema = 'public'
                  and table_name in ('document_generations', 'document_generation_documents')
                """, Integer.class));
        assertEquals(2, jdbc.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema = 'public'
                  and table_name = 'document_generation_documents'
                  and column_name in ('substitutions_json', 'substitutions_reviewed')
                """, Integer.class));

        Map<String, Integer> granted = Map.of(
                "Gerencial", 4,
                "Administrativo", 4,
                "Practicante", 2,
                "Invitado", 0);
        granted.forEach((role, count) -> assertEquals(count, jdbc.queryForObject("""
                select count(*)
                from role_permissions rp
                join roles r on r.id_role = rp.role_id
                join permissions p on p.id_permission = rp.permission_id
                where r.name = ?
                  and p.key in ('GENERATION_READ', 'GENERATION_DRAFT_WRITE',
                                'GENERATION_CONFIRM', 'GENERATED_DOCUMENT_DOWNLOAD')
                """, Integer.class, role)));

        String checkDef = jdbc.queryForObject("""
                select pg_get_constraintdef(oid)
                from pg_constraint
                where conname = 'document_generation_documents_substitutions_reviewed_check'
                """, String.class);
        assertNotNull(checkDef);
        assertTrue(checkDef.contains("output_file_id IS NULL"), checkDef);

        assertEquals(1, jdbc.queryForObject("""
                select count(*) from information_schema.columns
                where table_schema = 'public'
                  and table_name = 'document_generations'
                  and column_name = 'deleted_at'
                """, Integer.class));
        assertEquals(1000, jdbc.queryForObject("""
                select character_maximum_length from information_schema.columns
                where table_schema = 'public'
                  and table_name = 'document_generations'
                  and column_name = 'failure'
                """, Integer.class));
        String deletedCheck = jdbc.queryForObject("""
                select pg_get_constraintdef(oid)
                from pg_constraint
                where conname = 'document_generations_deleted_state_check'
                """, String.class);
        assertNotNull(deletedCheck);
        assertTrue(deletedCheck.contains("deleted_at IS NULL"), deletedCheck);
    }
}
