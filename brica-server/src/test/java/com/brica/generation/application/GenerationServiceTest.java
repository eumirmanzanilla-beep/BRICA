package com.brica.generation.application;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import com.brica.documents.application.DocumentException;
import com.brica.documents.application.DocumentHashes;
import com.brica.documents.application.DocumentSelectionService;
import com.brica.documents.application.port.DocumentConfigurationStore;
import com.brica.documents.application.port.DocumentFileStore;
import com.brica.documents.application.port.DocxAnalyzer;
import com.brica.documents.domain.DocumentFile;
import com.brica.documents.domain.DocxAnalysis;
import com.brica.documents.domain.ReferenceDataType;
import com.brica.documents.domain.ReferenceOrigin;
import com.brica.documents.domain.ResolutionStatus;
import com.brica.generation.application.port.DocumentPreviewer;
import com.brica.generation.application.port.DocumentRenderer;
import com.brica.generation.application.port.DraftDocumentLabeler;
import com.brica.generation.application.port.GenerationStore;
import com.brica.generation.domain.DocumentGeneration;
import com.brica.generation.domain.GeneratedDocument;
import com.brica.server.security.application.AccountAccess;
import com.brica.server.security.application.AccessPolicy;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class GenerationServiceTest {
    @Mock private GenerationStore generations;
    @Mock private DocumentSelectionService selection;
    @Mock private DocumentConfigurationStore documents;
    @Mock private DocumentFileStore files;
    @Mock private DocxAnalyzer analyzer;
    @Mock private DocumentRenderer renderer;
    @Mock private DocumentPreviewer previewer;
    @Mock private DraftDocumentLabeler draftLabeler;
    @Mock private AccessPolicy access;

    private GenerationService service;

    @BeforeEach
    void setUp() {
        PlatformTransactionManager txManager = new PlatformTransactionManager() {
            @Override public TransactionStatus getTransaction(TransactionDefinition definition) {
                return new SimpleTransactionStatus();
            }
            @Override public void commit(TransactionStatus status) { }
            @Override public void rollback(TransactionStatus status) { }
        };
        service = new GenerationService(generations, selection, documents, files, analyzer,
                renderer, previewer, draftLabeler, access, JsonMapper.builder().build(), txManager, 20, 52428800);
    }

    @Test
    void draftRendersMissingRequiredAndOptionalFieldsAsEmptyRendererValues() {
        var generation = mock(DocumentGeneration.class);
        var document = mock(GeneratedDocument.class);
        byte[] source = "template".getBytes(StandardCharsets.UTF_8);
        when(generations.generation(2L, false)).thenReturn(generation);
        when(generation.getWorkId()).thenReturn(7L);
        when(generation.getId()).thenReturn(2L);
        when(generations.documents(2L)).thenReturn(List.of(document));
        when(document.getId()).thenReturn(3L);
        when(document.getOutputFileId()).thenReturn(null);
        when(document.getTemplateFileId()).thenReturn(99L);
        when(document.getTemplateName()).thenReturn("Acta");
        when(document.getTemplateVersion()).thenReturn(1);
        when(document.getResolvedFieldsJson()).thenReturn("""
                [{"key":"OBRA","type":"TEXT","textValue":null,"presentationValue":null,"origin":"WORK","required":true,"status":"MISSING"},
                 {"key":"LOCALIDAD","type":"TEXT","textValue":null,"presentationValue":null,"origin":"WORK","required":false,"status":"MISSING"}]
                """);
        when(document.getSubstitutionsJson()).thenReturn("[]");
        when(documents.file(99L)).thenReturn(new DocumentFile("acta.docx", "acta.docx", source.length, DocumentHashes.sha256(source)));
        when(files.read("acta.docx")).thenReturn(source);
        when(renderer.render(eq(source), any())).thenReturn(new DocumentRenderer.RenderedDocument(source, DocumentHashes.sha256(source)));
        when(draftLabeler.label(source)).thenReturn(source);

        service.downloadDraft(7L, 2L, 3L);

        verify(renderer).render(source, java.util.Map.of("OBRA", "", "LOCALIDAD", ""));
    }

    @Test
    void confirmationRejectsMissingOptionalField() {
        var generation = mock(DocumentGeneration.class);
        var document = mock(GeneratedDocument.class);
        var field = new DocumentSelectionService.ResolvedField("{{LOCALIDAD}}", "LOCALIDAD", ReferenceDataType.TEXT,
                null, null, ReferenceOrigin.WORK, false, ResolutionStatus.MISSING);
        var resolved = new DocumentSelectionService.ResolvedDocument(10L, "Acta", 1, "v1", 99L, false, List.of(field));
        var snapshot = new GenerationService.DocumentSnapshot(10L, "Acta", 1, "v1", 99L, false,
                List.of(new GenerationService.FieldSnapshot("LOCALIDAD", "TEXT", null, null, "WORK", false, "MISSING")));
        var mapper = JsonMapper.builder().build();
        when(generations.generation(2L, true)).thenReturn(generation);
        when(generation.getWorkId()).thenReturn(7L);
        when(generation.getId()).thenReturn(2L);
        when(generation.getRevision()).thenReturn(0L);
        when(generation.getSourceFingerprint()).thenReturn(DocumentHashes.sha256(mapper.writeValueAsString(List.of(snapshot))));
        when(generations.documents(2L)).thenReturn(List.of(document));
        when(document.getTemplateId()).thenReturn(10L);
        when(document.getTemplateVersion()).thenReturn(1);
        when(document.getTemplateName()).thenReturn("Acta");
        when(document.getResolvedFieldsJson()).thenReturn(mapper.writeValueAsString(snapshot.fields()));
        when(document.getSubstitutionsJson()).thenReturn("[]");
        when(selection.administrativeValues(7L, 10L, 1)).thenReturn(resolved);

        var error = assertThrows(DocumentException.class, () -> service.confirm(7L, 2L, "\"0\"", false));

        assertEquals("GENERATION_VALUES_INVALID", error.code());
        assertTrue(error.getMessage().contains("LOCALIDAD (faltante)"));
        verifyNoInteractions(renderer);
    }

    @Test
    void shouldRejectStartingDraftWhenTemplateHasUnsupportedMarkerDiagnostics() {
        UUID key = UUID.randomUUID();
        byte[] content = "fake-docx-bytes".getBytes(StandardCharsets.UTF_8);
        String sha = DocumentHashes.sha256(content);
        var selectionItem = new DocumentSelectionService.Selection(10L, 1);
        var resolvedDoc = resolvedDocument(10L, "02_Acta_Ocupacion", 1, 99L, "NOMBRE_OBRA");

        when(generations.byCreationKey(eq(key), anyBoolean())).thenReturn(Optional.empty());
        when(selection.resolve(7L, 3L, 2L, List.of(selectionItem))).thenReturn(List.of(resolvedDoc));
        when(documents.file(99L)).thenReturn(new DocumentFile("02.docx", "files/02.docx", content.length, sha));
        when(files.read("files/02.docx")).thenReturn(content);
        when(analyzer.analyze(content)).thenReturn(new DocxAnalysis(
                List.of(new DocxAnalysis.Occurrence("NOMBRE_OBRA", "{{NOMBRE_OBRA}}", "word/document.xml:p1")),
                List.of(new DocxAnalysis.Diagnostic("INVALID_MARKER", "word/document.xml:t1:r1:c1:p3", "}",
                        "El carácter '}' no tiene una llave de apertura '{' correspondiente.")),
                false));

        DocumentException error = assertThrows(DocumentException.class,
                () -> service.start(7L, key, 3L, 2L, List.of(selectionItem)));

        assertEquals(409, error.status());
        assertEquals("GENERATION_RENDER_REJECTED", error.code());
        assertTrue(error.getMessage().contains("Plantilla «02_Acta_Ocupacion» (v1)"));
        assertTrue(error.getMessage().contains("cuerpo, tabla 1, fila 1, col. 1, «}»"));
        assertTrue(error.getMessage().contains("El carácter '}' no tiene una llave de apertura '{' correspondiente."));
        verify(generations, never()).add(any());
    }

    @Test
    void shouldRejectStartingDraftWhenTemplateMarkersDoNotMatchRegisteredFields() {
        UUID key = UUID.randomUUID();
        byte[] content = "mismatch-docx".getBytes(StandardCharsets.UTF_8);
        String sha = DocumentHashes.sha256(content);
        var selectionItem = new DocumentSelectionService.Selection(10L, 1);
        var resolvedDoc = resolvedDocument(10L, "Acta", 1, 99L, "NOMBRE_OBRA");

        when(generations.byCreationKey(eq(key), anyBoolean())).thenReturn(Optional.empty());
        when(selection.resolve(7L, 3L, 2L, List.of(selectionItem))).thenReturn(List.of(resolvedDoc));
        when(documents.file(99L)).thenReturn(new DocumentFile("acta.docx", "files/acta.docx", content.length, sha));
        when(files.read("files/acta.docx")).thenReturn(content);
        when(analyzer.analyze(content)).thenReturn(new DocxAnalysis(
                List.of(
                        new DocxAnalysis.Occurrence("NOMBRE_OBRA", "{{NOMBRE_OBRA}}", "word/document.xml:p1"),
                        new DocxAnalysis.Occurrence("EXTRA_KEY", "{{EXTRA_KEY}}", "word/document.xml:p2")),
                List.of(),
                false));

        DocumentException error = assertThrows(DocumentException.class,
                () -> service.start(7L, key, 3L, 2L, List.of(selectionItem)));

        assertEquals(409, error.status());
        assertEquals("GENERATION_RENDER_REJECTED", error.code());
        assertTrue(error.getMessage().contains("faltan: EXTRA_KEY"));
        verify(generations, never()).add(any());
    }

    @Test
    void shouldCreateDraftWhenTemplatePassesValidation() {
        UUID key = UUID.randomUUID();
        byte[] content = "valid-docx".getBytes(StandardCharsets.UTF_8);
        String sha = DocumentHashes.sha256(content);
        var selectionItem = new DocumentSelectionService.Selection(10L, 1);
        var resolvedDoc = resolvedDocument(10L, "02Acta_Ocupacion", 1, 99L, "NOMBRE_OBRA");

        when(generations.byCreationKey(eq(key), anyBoolean())).thenReturn(Optional.empty());
        when(selection.resolve(7L, 3L, 2L, List.of(selectionItem))).thenReturn(List.of(resolvedDoc));
        when(documents.file(99L)).thenReturn(new DocumentFile("02.docx", "files/02.docx", content.length, sha));
        when(files.read("files/02.docx")).thenReturn(content);
        when(analyzer.analyze(content)).thenReturn(new DocxAnalysis(
                List.of(new DocxAnalysis.Occurrence("NOMBRE_OBRA", "{{NOMBRE_OBRA}}", "word/document.xml:p1")),
                List.of(),
                false));
        when(access.current()).thenReturn(new AccountAccess(1L, "admin", "Admin", 1L, "Gerencial", true, Set.of()));
        doAnswer(invocation -> {
            if (invocation.getArgument(0) instanceof DocumentGeneration generation && generation.getId() == null) {
                ReflectionTestUtils.setField(generation, "id", 1L);
            }
            return null;
        }).when(generations).add(any());
        when(generations.documents(1L)).thenReturn(List.of());

        var view = service.start(7L, key, 3L, 2L, List.of(selectionItem));

        assertEquals(7L, view.workId());
        assertEquals(3L, view.packageId());
        verify(analyzer, times(1)).analyze(content);
        verify(generations, times(2)).add(any());
    }

    @Test
    void shouldReturnExistingIdempotentGenerationWithoutReanalyzingTemplate() {
        UUID key = UUID.randomUUID();
        var existing = new DocumentGeneration(key, 7L, 3L, 2L, "[]", "a".repeat(64), 1L);
        when(generations.byCreationKey(key, false)).thenReturn(Optional.of(existing));
        when(generations.documents(isNull())).thenReturn(List.of());

        var view = service.start(7L, key, 3L, 2L, List.of(new DocumentSelectionService.Selection(10L, 1)));

        assertEquals(7L, view.workId());
        verifyNoInteractions(analyzer, files, selection);
    }

    @Test
    void shouldValidateNumberAndEmailSubstitutionsInReview() {
        var generation = mock(DocumentGeneration.class);
        var document = mock(GeneratedDocument.class);
        var mapper = JsonMapper.builder().build();
        var fields = List.of(
                new GenerationService.FieldSnapshot("FOLIO", "NUMBER", null, null, "ADDITIONAL", false, "MISSING"),
                new GenerationService.FieldSnapshot("CORREO", "EMAIL", null, null, "ADDITIONAL", false, "MISSING"));
        var resolvedNum = new DocumentSelectionService.ResolvedField("{{FOLIO}}", "FOLIO", ReferenceDataType.NUMBER,
                null, null, ReferenceOrigin.ADDITIONAL, false, ResolutionStatus.MISSING);
        var resolvedEmail = new DocumentSelectionService.ResolvedField("{{CORREO}}", "CORREO", ReferenceDataType.EMAIL,
                null, null, ReferenceOrigin.ADDITIONAL, false, ResolutionStatus.MISSING);
        var resolvedDoc = new DocumentSelectionService.ResolvedDocument(10L, "Acta", 1, "v1", 99L, false,
                List.of(resolvedNum, resolvedEmail));
        var snapshots = List.of(new GenerationService.DocumentSnapshot(10L, "Acta", 1, "v1", 99L, false, fields));
        String fingerprint = DocumentHashes.sha256(mapper.writeValueAsString(snapshots));

        when(generations.generation(2L, true)).thenReturn(generation);
        when(generation.getWorkId()).thenReturn(7L);
        when(generation.getId()).thenReturn(2L);
        when(generation.getRevision()).thenReturn(0L);
        when(generation.getState()).thenReturn(com.brica.generation.domain.GenerationStatus.DRAFT);
        when(generation.getSourceFingerprint()).thenReturn(fingerprint);
        when(generations.documents(2L)).thenReturn(List.of(document));
        when(document.getId()).thenReturn(3L);
        when(document.getTemplateId()).thenReturn(10L);
        when(document.getTemplateVersion()).thenReturn(1);
        when(document.getResolvedFieldsJson()).thenReturn(mapper.writeValueAsString(fields));
        when(document.getSubstitutionsJson()).thenReturn("[]");
        when(selection.administrativeValues(7L, 10L, 1)).thenReturn(resolvedDoc);
        when(access.current()).thenReturn(new AccountAccess(1L, "admin", "Admin", 1L, "Gerencial", true, Set.of()));

        assertThrows(DocumentException.class, () -> service.review(7L, 2L, "\"0\"", false,
                List.of(new GenerationService.SubstitutionRequest(3L, "FOLIO", "no-numero", "motivo"))));
        assertThrows(DocumentException.class, () -> service.review(7L, 2L, "\"0\"", false,
                List.of(new GenerationService.SubstitutionRequest(3L, "CORREO", "sin-arroba", "motivo"))));
        assertThrows(DocumentException.class, () -> service.review(7L, 2L, "\"0\"", false,
                List.of(new GenerationService.SubstitutionRequest(3L, "CORREO", "user@brica.mx\n", "motivo"))));

        var updated = service.review(7L, 2L, "\"0\"", false, List.of(
                new GenerationService.SubstitutionRequest(3L, "FOLIO", " 12.50 ", "ajuste"),
                new GenerationService.SubstitutionRequest(3L, "CORREO", "obra@brica.mx", "correo")));

        assertEquals(7L, updated.workId());
    }

    @Test
    void shouldListFinalizedHistoryAndPreviewImmutableOutputWithoutDraftLabel() {
        var now = java.time.OffsetDateTime.parse("2026-12-01T12:00:00Z");
        var generation = mock(DocumentGeneration.class);
        when(generation.getId()).thenReturn(11L);
        when(generation.getWorkId()).thenReturn(7L);
        when(generation.getPackageId()).thenReturn(3L);
        when(generation.getPackageRevision()).thenReturn(2L);
        when(generation.getState()).thenReturn(com.brica.generation.domain.GenerationStatus.FINALIZED);
        when(generation.getRevision()).thenReturn(1L);
        when(generation.getCreatedAt()).thenReturn(now);
        when(generation.getUpdatedAt()).thenReturn(now);
        when(generation.getConfirmedAt()).thenReturn(now);

        var doc = mock(GeneratedDocument.class);
        when(doc.getId()).thenReturn(21L);
        when(doc.getTemplateId()).thenReturn(5L);
        when(doc.getTemplateName()).thenReturn("Acta");
        when(doc.getTemplateVersion()).thenReturn(1);
        when(doc.getVersionName()).thenReturn("v1");
        when(doc.getOutputName()).thenReturn("Acta-v1.docx");
        when(doc.getResolvedFieldsJson()).thenReturn("[]");
        when(doc.getSubstitutionsJson()).thenReturn("[]");

        when(generations.listFinalizedHistory(0, 20, true)).thenReturn(
                List.of(new GenerationStore.HistoryRow(generation, "Obra Baja", true, "Paquete A")));
        when(generations.countFinalizedHistory(true)).thenReturn(1L);
        when(generations.documentsForGenerations(List.of(11L))).thenReturn(java.util.Map.of(11L, List.of(doc)));

        var history = service.listHistory(0, 20, true);
        assertEquals(1L, history.total());
        assertEquals("Obra Baja", history.items().getFirst().workName());
        assertTrue(history.items().getFirst().workDeleted());
        assertEquals("Paquete A", history.items().getFirst().packageName());
        assertEquals(1, history.items().getFirst().documents().size());

        byte[] outputBytes = "final-docx".getBytes(StandardCharsets.UTF_8);
        when(generations.generation(11L, false)).thenReturn(generation);
        when(generations.documents(11L)).thenReturn(List.of(doc));
        when(doc.getOutputFileId()).thenReturn(88L);
        when(documents.file(88L)).thenReturn(new DocumentFile(
                "Acta-v1.docx", "out/acta.docx", outputBytes.length, DocumentHashes.sha256(outputBytes)));
        when(files.read("out/acta.docx")).thenReturn(outputBytes);
        when(previewer.preview(outputBytes)).thenReturn(
                List.of(new DocumentPreviewer.Page("png".getBytes(StandardCharsets.UTF_8), 640, 480)));

        var preview = service.outputPreview(7L, 11L, 21L);
        assertEquals(21L, preview.documentId());
        assertEquals(1, preview.pages().size());
        assertEquals(640, preview.pages().getFirst().width());
        verifyNoInteractions(draftLabeler);
    }

    private static DocumentSelectionService.ResolvedDocument resolvedDocument(
            long templateId, String templateName, int version, long fileId, String fieldKey) {
        var field = new DocumentSelectionService.ResolvedField(
                "{{" + fieldKey + "}}", fieldKey, ReferenceDataType.TEXT, "Rancho LonLon", "Rancho LonLon",
                ReferenceOrigin.WORK, true, ResolutionStatus.PRESENT);
        return new DocumentSelectionService.ResolvedDocument(
                templateId, templateName, version, "v" + version, fileId, false, List.of(field));
    }
}
