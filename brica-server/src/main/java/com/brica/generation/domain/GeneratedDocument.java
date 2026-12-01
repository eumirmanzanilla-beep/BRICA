package com.brica.generation.domain;

import java.time.OffsetDateTime;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "document_generation_documents")
public class GeneratedDocument {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_generation_document")
    private Long id;
    @Column(name = "generation_id", nullable = false, updatable = false)
    private Long generationId;
    @Column(name = "template_id", nullable = false, updatable = false)
    private Long templateId;
    @Column(name = "template_version", nullable = false, updatable = false)
    private Integer templateVersion;
    @Column(name = "template_file_id", nullable = false, updatable = false)
    private Long templateFileId;
    @Column(name = "template_name", nullable = false, length = 150, updatable = false)
    private String templateName;
    @Column(name = "version_name", nullable = false, length = 150, updatable = false)
    private String versionName;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "resolved_fields_json", nullable = false)
    private String resolvedFieldsJson;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "substitutions_json", nullable = false)
    private String substitutionsJson = "[]";
    @Column(name = "substitutions_reviewed", nullable = false)
    private boolean substitutionsReviewed;
    @Column(name = "output_file_id", unique = true)
    private Long outputFileId;
    @Column(name = "output_name", length = 255)
    private String outputName;
    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "output_sha256", length = 64)
    private String outputSha256;
    @Column(name = "rendered_at")
    private OffsetDateTime renderedAt;

    protected GeneratedDocument() { }

    public GeneratedDocument(Long generationId, Long templateId, Integer templateVersion, Long templateFileId,
            String templateName, String versionName, String resolvedFieldsJson) {
        this.generationId = positive("generationId", generationId);
        this.templateId = positive("templateId", templateId);
        this.templateVersion = positive("templateVersion", templateVersion);
        this.templateFileId = positive("templateFileId", templateFileId);
        this.templateName = required("templateName", templateName);
        this.versionName = required("versionName", versionName);
        this.resolvedFieldsJson = required("resolvedFieldsJson", resolvedFieldsJson);
    }

    public void recordOutput(Long fileId, String name, String sha256) {
        if (outputFileId != null) {
            throw new GenerationRuleException("GENERATED_DOCUMENT_IMMUTABLE", "La salida histórica no se puede reemplazar.");
        }
        outputFileId = positive("fileId", fileId);
        outputName = required("name", name);
        if (sha256 == null || !sha256.matches("[0-9a-f]{64}")) {
            throw new IllegalArgumentException("sha256 debe ser un SHA-256 hexadecimal.");
        }
        outputSha256 = sha256;
        renderedAt = OffsetDateTime.now();
    }

    public void replaceResolvedFields(String fields) {
        if (outputFileId != null) {
            throw new GenerationRuleException("GENERATED_DOCUMENT_IMMUTABLE", "La salida histórica no se puede modificar.");
        }
        resolvedFieldsJson = required("resolvedFieldsJson", fields);
    }

    public void replaceSubstitutions(String substitutions, boolean reviewed) {
        if (outputFileId != null) {
            throw new GenerationRuleException("GENERATED_DOCUMENT_IMMUTABLE", "La salida histórica no se puede modificar.");
        }
        substitutionsJson = required("substitutionsJson", substitutions);
        substitutionsReviewed = reviewed;
    }

    public void reviewSubstitutions() {
        if (outputFileId != null) {
            throw new GenerationRuleException("GENERATED_DOCUMENT_IMMUTABLE", "La salida histórica no se puede modificar.");
        }
        substitutionsReviewed = true;
    }

    public Long getId() { return id; }
    public Long getGenerationId() { return generationId; }
    public Long getTemplateId() { return templateId; }
    public Integer getTemplateVersion() { return templateVersion; }
    public Long getTemplateFileId() { return templateFileId; }
    public String getTemplateName() { return templateName; }
    public String getVersionName() { return versionName; }
    public String getResolvedFieldsJson() { return resolvedFieldsJson; }
    public String getSubstitutionsJson() { return substitutionsJson; }
    public boolean isSubstitutionsReviewed() { return substitutionsReviewed; }
    public Long getOutputFileId() { return outputFileId; }
    public String getOutputName() { return outputName; }
    public String getOutputSha256() { return outputSha256; }
    public OffsetDateTime getRenderedAt() { return renderedAt; }

    private static Long positive(String field, Long value) {
        if (value == null || value <= 0) { throw new IllegalArgumentException(field + " debe ser positivo."); }
        return value;
    }

    private static Integer positive(String field, Integer value) {
        if (value == null || value <= 0) { throw new IllegalArgumentException(field + " debe ser positivo."); }
        return value;
    }

    private static String required(String field, String value) {
        if (value == null || value.isBlank()) { throw new IllegalArgumentException(field + " es obligatorio."); }
        return value;
    }
}
