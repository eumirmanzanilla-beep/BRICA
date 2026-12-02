package com.brica.generation.domain;

import java.time.OffsetDateTime;
import java.util.Objects;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "document_generations")
public class DocumentGeneration {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_generation")
    private Long id;
    @Column(name = "creation_key", nullable = false, updatable = false)
    private UUID creationKey;
    @Column(name = "work_id", nullable = false, updatable = false)
    private Long workId;
    @Column(name = "package_id", nullable = false, updatable = false)
    private Long packageId;
    @Column(name = "package_revision", nullable = false, updatable = false)
    private Long packageRevision;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "selection_json", nullable = false, updatable = false)
    private String selectionJson;
    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(name = "source_fingerprint", nullable = false, length = 64)
    private String sourceFingerprint;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private GenerationStatus state = GenerationStatus.DRAFT;
    @Column(name = "created_by", nullable = false, updatable = false)
    private Long createdBy;
    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();
    @Column(name = "confirmed_by")
    private Long confirmedBy;
    @Column(name = "confirmed_at")
    private OffsetDateTime confirmedAt;
    @Column(length = 1000)
    private String failure;
    @Column(name = "deleted_at")
    private OffsetDateTime deletedAt;
    @Version
    @Column(nullable = false)
    private Long revision;

    protected DocumentGeneration() { }

    public DocumentGeneration(UUID creationKey, Long workId, Long packageId, Long packageRevision,
            String selectionJson, String sourceFingerprint, Long createdBy) {
        this.creationKey = Objects.requireNonNull(creationKey);
        this.workId = positive("workId", workId);
        this.packageId = positive("packageId", packageId);
        this.packageRevision = Objects.requireNonNull(packageRevision);
        this.selectionJson = required("selectionJson", selectionJson);
        this.sourceFingerprint = fingerprint(sourceFingerprint);
        this.createdBy = positive("createdBy", createdBy);
    }

    public void beginRendering() {
        if (deletedAt != null) {
            throw new GenerationRuleException("GENERATION_DELETED", "La elaboración ya fue eliminada.");
        }
        if (state != GenerationStatus.DRAFT && state != GenerationStatus.ERROR) {
            throw new GenerationRuleException("GENERATION_NOT_RENDERABLE", "La elaboración no se puede procesar en su estado actual.");
        }
        failure = null;
        state = GenerationStatus.PROCESSING;
    }

    public void complete(Long actorId) {
        if (state != GenerationStatus.PROCESSING) {
            throw new GenerationRuleException("GENERATION_NOT_PROCESSING", "La elaboración no está en proceso.");
        }
        confirmedBy = positive("actorId", actorId);
        confirmedAt = OffsetDateTime.now();
        state = GenerationStatus.FINALIZED;
    }

    public void fail(String message) {
        if (state != GenerationStatus.PROCESSING) {
            throw new GenerationRuleException("GENERATION_NOT_PROCESSING", "La elaboración no está en proceso.");
        }
        failure = required("failure", message);
        state = GenerationStatus.ERROR;
    }

    public void refreshReviewedSource(String fingerprint) {
        if (deletedAt != null) {
            throw new GenerationRuleException("GENERATION_DELETED", "La elaboración ya fue eliminada.");
        }
        if (state != GenerationStatus.DRAFT && state != GenerationStatus.ERROR) {
            throw new GenerationRuleException("GENERATION_NOT_EDITABLE", "La elaboración confirmada es de solo lectura.");
        }
        sourceFingerprint = fingerprint(fingerprint);
        failure = null;
        state = GenerationStatus.DRAFT;
    }

    public void discard() {
        if (state != GenerationStatus.DRAFT && state != GenerationStatus.ERROR) {
            throw new GenerationRuleException("GENERATION_NOT_DELETABLE",
                    "Solo se pueden eliminar borradores o elaboraciones fallidas; las finalizadas forman parte del historial.");
        }
        if (deletedAt == null) {
            deletedAt = OffsetDateTime.now();
        }
    }

    @PreUpdate
    void updateTimestamp() { updatedAt = OffsetDateTime.now(); }

    public Long getId() { return id; }
    public UUID getCreationKey() { return creationKey; }
    public Long getWorkId() { return workId; }
    public Long getPackageId() { return packageId; }
    public Long getPackageRevision() { return packageRevision; }
    public String getSelectionJson() { return selectionJson; }
    public String getSourceFingerprint() { return sourceFingerprint; }
    public GenerationStatus getState() { return state; }
    public Long getCreatedBy() { return createdBy; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public Long getConfirmedBy() { return confirmedBy; }
    public OffsetDateTime getConfirmedAt() { return confirmedAt; }
    public String getFailure() { return failure; }
    public OffsetDateTime getDeletedAt() { return deletedAt; }
    public Long getRevision() { return revision; }

    private static Long positive(String field, Long value) {
        if (value == null || value <= 0) { throw new IllegalArgumentException(field + " debe ser positivo."); }
        return value;
    }

    private static String required(String field, String value) {
        if (value == null || value.isBlank()) { throw new IllegalArgumentException(field + " es obligatorio."); }
        return value;
    }

    private static String fingerprint(String value) {
        if (value == null || !value.matches("[0-9a-f]{64}")) {
            throw new IllegalArgumentException("sourceFingerprint debe ser un SHA-256 hexadecimal.");
        }
        return value;
    }
}
