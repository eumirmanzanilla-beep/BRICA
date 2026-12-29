package com.brica.generation.application;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import com.brica.documents.application.DocumentException;
import com.brica.documents.application.DocumentHashes;
import com.brica.documents.application.DocumentSelectionService;
import com.brica.documents.application.port.DocumentConfigurationStore;
import com.brica.documents.application.port.DocumentFileStore;
import com.brica.documents.application.port.DocxAnalyzer;
import com.brica.documents.domain.DocxAnalysis;
import com.brica.generation.application.port.DocumentRenderer;
import com.brica.generation.application.port.DocumentPreviewer;
import com.brica.generation.application.port.DraftDocumentLabeler;
import com.brica.generation.application.port.GenerationStore;
import com.brica.generation.domain.DocumentGeneration;
import com.brica.generation.domain.GeneratedDocument;
import com.brica.generation.domain.GenerationStatus;
import com.brica.server.security.application.AccessPolicy;
import com.brica.server.shared.validation.domain.InputRules;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

@Service
public class GenerationService {
    private static final Pattern LOCATION_PATTERN = Pattern.compile(
            "^word/(document|header([0-9]+)|footer([0-9]+))\\.xml(?::t([0-9]+):r([0-9]+):c([0-9]+))?(?::p([0-9]+))?$");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final GenerationStore generations;
    private final DocumentSelectionService selection;
    private final DocumentConfigurationStore documents;
    private final DocumentFileStore files;
    private final DocxAnalyzer analyzer;
    private final DocumentRenderer renderer;
    private final DocumentPreviewer previewer;
    private final DraftDocumentLabeler draftLabeler;
    private final AccessPolicy access;
    private final JsonMapper json;
    private final TransactionTemplate tx;
    private final int maxDownloadDocuments;
    private final int maxDownloadBytes;

    public GenerationService(GenerationStore generations, DocumentSelectionService selection,
            DocumentConfigurationStore documents, DocumentFileStore files, DocxAnalyzer analyzer,
            DocumentRenderer renderer, DocumentPreviewer previewer, DraftDocumentLabeler draftLabeler,
            AccessPolicy access, JsonMapper json, PlatformTransactionManager transactions,
            @Value("${brica.generation.max-download-documents:20}") int maxDownloadDocuments,
            @Value("${brica.generation.max-download-bytes:52428800}") int maxDownloadBytes) {
        this.generations = generations; this.selection = selection; this.documents = documents; this.files = files;
        this.analyzer = analyzer; this.renderer = renderer; this.previewer = previewer; this.draftLabeler = draftLabeler;
        this.access = access; this.json = json; this.tx = new TransactionTemplate(transactions);
        this.maxDownloadDocuments = maxDownloadDocuments; this.maxDownloadBytes = maxDownloadBytes;
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_DRAFT_WRITE') and @accessPolicy.hasPermission('GENERATION_READ') "
            + "and @accessPolicy.hasPermission('WORKS_READ') and @accessPolicy.hasPermission('DOCUMENT_VALUES_READ')")
    public View start(Long workId, UUID creationKey, Long packageId, Long packageRevision,
            List<DocumentSelectionService.Selection> selections) {
        if (creationKey == null) { throw new DocumentException(400, "GENERATION_KEY_REQUIRED", "Indica una clave de elaboración."); }
        var candidate = tx.execute(status -> {
            var existing = generations.byCreationKey(creationKey, false);
            if (existing.isPresent()) {
                return new StartCandidate(matchingExisting(existing.get(), workId, packageId, packageRevision), List.of());
            }
            var resolved = selection.resolve(workId, packageId, packageRevision, selections);
            return new StartCandidate(null, templateChecks(resolved));
        });
        if (candidate.existing() != null) {
            return candidate.existing();
        }
        var validatedFiles = new HashSet<Long>();
        for (var check : candidate.checks()) {
            validateTemplate(check);
            validatedFiles.add(check.fileId());
        }
        return tx.execute(status -> {
            var existing = generations.byCreationKey(creationKey, true);
            if (existing.isPresent()) {
                return matchingExisting(existing.get(), workId, packageId, packageRevision);
            }
            var resolved = selection.resolve(workId, packageId, packageRevision, selections);
            for (var check : templateChecks(resolved)) {
                if (!validatedFiles.contains(check.fileId())) {
                    validateTemplate(check);
                }
            }
            var snapshots = snapshots(resolved);
            var generation = new DocumentGeneration(creationKey, workId, packageId, packageRevision,
                    json.writeValueAsString(snapshots), fingerprint(resolved), access.current().id());
            generations.add(generation); generations.flush();
            for (var snapshot : snapshots) {
                generations.add(new GeneratedDocument(generation.getId(), snapshot.templateId(), snapshot.version(),
                        snapshot.fileId(), snapshot.templateName(), snapshot.versionName(),
                        json.writeValueAsString(snapshot.fields())));
            }
            generations.flush();
            return view(generation);
        });
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_READ') and @accessPolicy.hasPermission('WORKS_READ')")
    public List<View> list(Long workId, int page, int size) {
        InputRules.positiveId("workId", workId);
        if (page < 0 || size < 1 || size > 100) { throw new DocumentException(400, "INVALID_PAGE", "Indica una página válida."); }
        return tx.execute(s -> generations.listForWork(workId, page, size).stream().map(this::view).toList());
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_READ') and @accessPolicy.hasPermission('WORKS_READ')")
    public HistoryPage listHistory(int page, int size, boolean includeDeleted) {
        if (page < 0 || size < 1 || size > 100) { throw new DocumentException(400, "INVALID_PAGE", "Indica una página válida."); }
        return tx.execute(s -> {
            var rows = generations.listFinalizedHistory(page, size, includeDeleted);
            long total = generations.countFinalizedHistory(includeDeleted);
            var ids = rows.stream().map(row -> row.generation().getId()).toList();
            var docsByGeneration = generations.documentsForGenerations(ids);
            var items = rows.stream().map(row -> {
                var generation = row.generation();
                var docs = docsByGeneration.getOrDefault(generation.getId(), List.of()).stream()
                        .map(this::documentView)
                        .toList();
                return new HistoryItemView(generation.getId(), generation.getWorkId(), row.workName(),
                        row.workDeleted(), generation.getPackageId(), row.packageName(),
                        generation.getPackageRevision(), generation.getState(), generation.getRevision(),
                        generation.getCreatedAt(), generation.getUpdatedAt(), generation.getConfirmedAt(), docs);
            }).toList();
            return new HistoryPage(items, total);
        });
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_READ') and @accessPolicy.hasPermission('WORKS_READ')")
    public View get(Long workId, Long id) {
        return tx.execute(s -> view(owned(workId, id, false)));
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_DRAFT_WRITE') and @accessPolicy.hasPermission('GENERATION_READ') "
            + "and @accessPolicy.hasPermission('WORKS_READ')")
    public void discard(Long workId, Long id, String expected) {
        tx.executeWithoutResult(status -> {
            var generation = owned(workId, id, true);
            precondition(generation, expected);
            if (generations.documents(generation.getId()).stream().anyMatch(document -> document.getOutputFileId() != null)) {
                throw new DocumentException(409, "GENERATION_NOT_DELETABLE",
                        "La elaboración tiene salidas definitivas y forma parte del historial.");
            }
            generation.discard();
            generations.flush();
        });
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_CONFIRM') and @accessPolicy.hasPermission('GENERATION_READ') "
            + "and @accessPolicy.hasPermission('WORKS_READ') and @accessPolicy.hasPermission('DOCUMENT_VALUES_READ')")
    public View confirm(Long workId, Long id, String expected, boolean substitutionsReviewed) {
        var request = tx.execute(status -> {
            var generation = owned(workId, id, true);
            precondition(generation, expected);
            var current = current(generation);
            if (!generation.getSourceFingerprint().equals(fingerprint(current))) {
                throw new DocumentException(409, "GENERATION_SOURCE_STALE",
                        "La información de origen cambió. Actualiza y revisa el borrador antes de confirmar.");
            }
            var docs = generations.documents(generation.getId());
            if (docs.stream().anyMatch(document -> !substitutions(document).isEmpty() && !substitutionsReviewed)) {
                throw new DocumentException(409, "GENERATION_SUBSTITUTIONS_UNREVIEWED",
                        "Revisa expresamente las sustituciones antes de confirmar.");
            }
            var items = new ArrayList<RenderDocument>();
            for (var document : docs) {
                var resolvedValues = values(document, false);
                var template = documents.file(document.getTemplateFileId());
                items.add(new RenderDocument(document.getId(), document.getTemplateName(), document.getTemplateVersion(),
                        name(document), template.getRelativePath(), template.getSizeBytes(), template.getSha256(),
                        resolvedValues));
            }
            if (substitutionsReviewed) {
                docs.stream()
                        .filter(document -> !substitutions(document).isEmpty())
                        .forEach(GeneratedDocument::reviewSubstitutions);
            }
            generation.beginRendering();
            return new RenderRequest(generation.getId(), List.copyOf(items));
        });
        try {
            var outputs = new ArrayList<Output>();
            for (var item : request.documents()) {
                byte[] source = files.read(item.templateRelativePath());
                if (source.length != item.templateSizeBytes() || !DocumentHashes.sha256(source).equals(item.templateSha256())) {
                    throw new DocumentException(503, "TEMPLATE_FILE_UNAVAILABLE", "La plantilla fijada no está disponible.");
                }
                var rendered = renderTemplate(item.templateName(), item.templateVersion(), source, item.values());
                UUID fileId = UUID.randomUUID();
                files.put(fileId, rendered.content());
                outputs.add(new Output(item.documentId(), fileId, item.outputName(), rendered.content(), rendered.sha256()));
            }
            return tx.execute(status -> {
                var generation = owned(workId, id, true);
                var mapped = generations.documents(generation.getId()).stream()
                        .collect(java.util.stream.Collectors.toMap(GeneratedDocument::getId, value -> value));
                for (var output : outputs) {
                    var file = new com.brica.documents.domain.DocumentFile(output.name(), files.relativePath(output.fileId()),
                            output.content().length, output.sha256());
                    documents.add(file); documents.flush();
                    mapped.get(output.documentId()).recordOutput(file.getId(), output.name(), output.sha256());
                }
                generation.complete(access.current().id());
                generations.flush();
                return view(generation);
            });
        } catch (RuntimeException error) {
            tx.executeWithoutResult(status -> {
                var generation = owned(workId, id, true);
                if (generation.getState() == GenerationStatus.PROCESSING) {
                    generation.fail(failureSummary(error));
                }
            });
            throw error;
        }
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_DRAFT_WRITE') and @accessPolicy.hasPermission('GENERATION_READ') "
            + "and @accessPolicy.hasPermission('WORKS_READ') and @accessPolicy.hasPermission('DOCUMENT_VALUES_READ')")
    public View review(Long workId, Long id, String expected, boolean refreshSource, List<SubstitutionRequest> requested) {
        return tx.execute(status -> {
            var generation = owned(workId, id, true);
            precondition(generation, expected);
            if (generation.getState() != GenerationStatus.DRAFT && generation.getState() != GenerationStatus.ERROR) {
                throw new DocumentException(409, "GENERATION_NOT_EDITABLE", "La elaboración confirmada es de solo lectura.");
            }
            var current = current(generation);
            String fingerprint = fingerprint(current);
            if (!generation.getSourceFingerprint().equals(fingerprint)) {
                if (!refreshSource) {
                    throw new DocumentException(409, "GENERATION_SOURCE_STALE",
                            "La información de origen cambió. Actualiza y revisa el borrador antes de continuar.");
                }
                var currentByTemplate = current.stream().collect(java.util.stream.Collectors
                        .toMap(DocumentSelectionService.ResolvedDocument::templateId, value -> value));
                for (var document : generations.documents(generation.getId())) {
                    var source = currentByTemplate.get(document.getTemplateId());
                    document.replaceResolvedFields(json.writeValueAsString(snapshots(List.of(source)).getFirst().fields()));
                }
                generation.refreshReviewedSource(fingerprint);
            }
            var byDocument = requested == null ? Map.<Long, List<SubstitutionRequest>>of() : requested.stream()
                    .collect(java.util.stream.Collectors.groupingBy(SubstitutionRequest::documentId,
                            LinkedHashMap::new, java.util.stream.Collectors.toList()));
            var documents = generations.documents(generation.getId());
            var knownIds = documents.stream().map(GeneratedDocument::getId).collect(java.util.stream.Collectors.toSet());
            if (!knownIds.containsAll(byDocument.keySet())) {
                throw new DocumentException(400, "UNKNOWN_GENERATION_DOCUMENT", "Una sustitución no pertenece a esta elaboración.");
            }
            for (var document : documents) {
                List<SubstitutionSnapshot> substitutions = substitutions(document,
                        byDocument.getOrDefault(document.getId(), List.of()));
                document.replaceSubstitutions(json.writeValueAsString(substitutions), false);
            }
            generations.flush();
            return view(generation);
        });
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_DRAFT_WRITE') and @accessPolicy.hasPermission('GENERATION_READ') "
            + "and @accessPolicy.hasPermission('WORKS_READ') and @accessPolicy.hasPermission('DOCUMENT_VALUES_READ')")
    public SourceChanges sourceChanges(Long workId, Long id) {
        return tx.execute(status -> {
            var generation = owned(workId, id, false);
            if (generation.getState() != GenerationStatus.DRAFT && generation.getState() != GenerationStatus.ERROR) {
                throw new DocumentException(409, "GENERATION_NOT_EDITABLE", "La elaboración confirmada es de solo lectura.");
            }
            var current = current(generation);
            var byTemplate = current.stream().collect(java.util.stream.Collectors
                    .toMap(DocumentSelectionService.ResolvedDocument::templateId, value -> value));
            var changes = new ArrayList<DocumentSourceChange>();
            for (var document : generations.documents(generation.getId())) {
                List<FieldSnapshot> previous = json.readValue(document.getResolvedFieldsJson(),
                        new TypeReference<List<FieldSnapshot>>() { });
                var latest = byTemplate.get(document.getTemplateId());
                var latestFields = snapshots(List.of(latest)).getFirst().fields().stream()
                        .collect(java.util.stream.Collectors.toMap(FieldSnapshot::key, value -> value));
                var fields = previous.stream().map(before -> {
                    var after = latestFields.get(before.key());
                    return after == null ? new SourceFieldChange(before.key(), before.presentationValue(), before.status(),
                            before.origin(), null, "MISSING", "UNKNOWN")
                            : new SourceFieldChange(before.key(), before.presentationValue(), before.status(), before.origin(),
                                    after.presentationValue(), after.status(), after.origin());
                }).filter(change -> !Objects.equals(change.previousValue(), change.currentValue())
                        || !Objects.equals(change.previousStatus(), change.currentStatus())
                        || !Objects.equals(change.previousOrigin(), change.currentOrigin())).toList();
                if (!fields.isEmpty()) {
                    changes.add(new DocumentSourceChange(document.getId(), document.getTemplateName(), fields));
                }
            }
            return new SourceChanges(!generation.getSourceFingerprint().equals(fingerprint(current)), changes);
        });
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_READ') and @accessPolicy.hasPermission('WORKS_READ') "
            + "and @accessPolicy.hasPermission('DOCUMENT_VALUES_READ')")
    public Preview preview(Long workId, Long generationId, Long documentId) {
        return tx.execute(status -> {
            var generation = owned(workId, generationId, false);
            var document = generatedDocument(generation, documentId);
            byte[] rendered = render(document);
            return new Preview(documentId, previewer.preview(draftLabeler.label(rendered)).stream()
                    .map(page -> new PreviewPage(Base64.getEncoder().encodeToString(page.png()), page.width(), page.height())).toList());
        });
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATION_READ') and @accessPolicy.hasPermission('WORKS_READ')")
    public Preview outputPreview(Long workId, Long generationId, Long documentId) {
        InputRules.positiveId("documentId", documentId);
        Download output = tx.execute(status -> readOutput(owned(workId, generationId, false), documentId));
        return new Preview(documentId, previewer.preview(output.content()).stream()
                .map(page -> new PreviewPage(Base64.getEncoder().encodeToString(page.png()), page.width(), page.height()))
                .toList());
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATED_DOCUMENT_DOWNLOAD') and @accessPolicy.hasPermission('GENERATION_READ') "
            + "and @accessPolicy.hasPermission('WORKS_READ')")
    public Download downloadDraft(Long workId, Long generationId, Long documentId) {
        return tx.execute(status -> {
            var generation = owned(workId, generationId, false);
            var document = generatedDocument(generation, documentId);
            if (document.getOutputFileId() != null) {
                throw new DocumentException(409, "GENERATED_DOCUMENT_FINALIZED", "La salida ya está finalizada; descarga la versión histórica.");
            }
            return new Download(draftName(document), DOCX_MIME, draftLabeler.label(render(document)));
        });
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATED_DOCUMENT_DOWNLOAD') and @accessPolicy.hasPermission('GENERATION_READ') "
            + "and @accessPolicy.hasPermission('WORKS_READ')")
    public Download download(Long workId, Long generationId, Long documentId) {
        return tx.execute(status -> readOutput(owned(workId, generationId, false), documentId));
    }

    @PreAuthorize("@accessPolicy.hasPermission('GENERATED_DOCUMENT_DOWNLOAD') and @accessPolicy.hasPermission('GENERATION_READ') "
            + "and @accessPolicy.hasPermission('WORKS_READ')")
    public Download downloadZip(Long workId, Long generationId, List<Long> documentIds) {
        return tx.execute(status -> {
            var generation = owned(workId, generationId, false);
            if (documentIds == null || documentIds.isEmpty() || documentIds.size() > maxDownloadDocuments
                    || new HashSet<>(documentIds).size() != documentIds.size()) {
                throw new DocumentException(400, "INVALID_DOWNLOAD_SELECTION", "Selecciona hasta " + maxDownloadDocuments + " documentos distintos.");
            }
            var output = new ByteArrayOutputStream();
            try (var zip = new ZipOutputStream(output, StandardCharsets.UTF_8)) {
                int total = 0;
                var usedNames = new HashSet<String>();
                for (Long documentId : documentIds) {
                    var file = readOutput(generation, documentId);
                    total = Math.addExact(total, file.content().length);
                    if (total > maxDownloadBytes) { throw new DocumentException(413, "DOWNLOAD_TOO_LARGE", "La descarga agrupada supera el límite configurado."); }
                    String entryName = uniqueZipName(file.name(), usedNames);
                    zip.putNextEntry(new ZipEntry(entryName));
                    zip.write(file.content());
                    zip.closeEntry();
                }
            } catch (java.io.IOException exception) {
                throw new DocumentException(503, "DOWNLOAD_UNAVAILABLE", "No se pudo preparar la descarga completa.");
            }
            return new Download("generacion-" + generation.getId() + ".zip", "application/zip", output.toByteArray());
        });
    }

    private static String uniqueZipName(String baseName, Set<String> used) {
        if (used.add(baseName)) {
            return baseName;
        }
        int dot = baseName.lastIndexOf('.');
        String stem = dot > 0 ? baseName.substring(0, dot) : baseName;
        String ext = dot > 0 ? baseName.substring(dot) : "";
        int counter = 2;
        String candidate;
        do {
            candidate = stem + "-" + counter++ + ext;
        } while (!used.add(candidate));
        return candidate;
    }

    private DocumentGeneration owned(Long workId, Long id, boolean lock) {
        InputRules.positiveId("workId", workId); InputRules.positiveId("generationId", id);
        var generation = generations.generation(id, lock);
        if (!generation.getWorkId().equals(workId)) { throw new DocumentException(404, "GENERATION_NOT_FOUND", "No existe la elaboración solicitada para esta obra."); }
        return generation;
    }

    private List<DocumentSelectionService.ResolvedDocument> current(DocumentGeneration generation) {
        return generations.documents(generation.getId()).stream()
                .map(document -> selection.administrativeValues(generation.getWorkId(), document.getTemplateId(), document.getTemplateVersion()))
                .toList();
    }

    private List<DocumentSnapshot> snapshots(List<DocumentSelectionService.ResolvedDocument> resolved) {
        return resolved.stream().map(document -> new DocumentSnapshot(document.templateId(), document.templateName(),
                document.version(), document.versionName(), document.fileId(), document.staticDocument(),
                document.fields().stream().map(field -> new FieldSnapshot(field.key(), field.type().name(),
                        field.textValue(), field.presentationValue(), field.origin().name(), field.required(), field.status().name())).toList())).toList();
    }

    private String fingerprint(List<DocumentSelectionService.ResolvedDocument> resolved) {
        return DocumentHashes.sha256(json.writeValueAsString(snapshots(resolved)));
    }

    private Map<String, String> values(GeneratedDocument document, boolean draft) {
        List<FieldSnapshot> fields = json.readValue(document.getResolvedFieldsJson(), new TypeReference<List<FieldSnapshot>>() { });
        var replacements = substitutions(document).stream().collect(java.util.stream.Collectors
                .toMap(SubstitutionSnapshot::key, value -> value, (first, ignored) -> first, LinkedHashMap::new));
        var values = new LinkedHashMap<String, String>();
        var problems = new ArrayList<String>();
        for (var field : fields) {
            var replacement = replacements.get(field.key());
            String value = replacement == null ? field.presentationValue() : replacement.proposedValue();
            boolean present = value != null && !value.isBlank();
            if (replacement == null && "INVALID".equals(field.status())) {
                problems.add(field.key() + " (inválido)");
            } else if (!draft && !present) {
                problems.add(field.key() + " (faltante)");
            } else if (!draft && value != null && value.matches("(?s).*\\{\\{[A-Z0-9_]{1,50}}}.*")) {
                problems.add(field.key() + " (contiene un marcador sin resolver)");
            } else {
                values.put(field.key(), present ? value : "");
            }
        }
        if (!problems.isEmpty()) {
            throw new DocumentException(409, "GENERATION_VALUES_INVALID",
                    "El documento «" + document.getTemplateName() + "» tiene campos pendientes o inválidos: "
                            + String.join(", ", problems) + ". Corrige los datos en la obra o propón una sustitución.");
        }
        return values;
    }

    private Download readOutput(DocumentGeneration generation, Long documentId) {
        var document = generations.documents(generation.getId()).stream().filter(value -> value.getId().equals(documentId)).findFirst()
                .orElseThrow(() -> new DocumentException(404, "GENERATED_DOCUMENT_NOT_FOUND", "No existe la salida solicitada."));
        if (document.getOutputFileId() == null) { throw new DocumentException(409, "GENERATED_DOCUMENT_PENDING", "La salida todavía no está disponible."); }
        var file = documents.file(document.getOutputFileId());
        byte[] content = files.read(file.getRelativePath());
        if (content.length != file.getSizeBytes() || !DocumentHashes.sha256(content).equals(file.getSha256())) {
            throw new DocumentException(503, "GENERATED_DOCUMENT_UNAVAILABLE", "La salida no superó la verificación de integridad.");
        }
        return new Download(document.getOutputName(), DOCX_MIME, content);
    }

    private View view(DocumentGeneration generation) {
        return new View(generation.getId(), generation.getWorkId(), generation.getPackageId(), generation.getPackageRevision(),
                generation.getState(), generation.getRevision(), generation.getCreatedAt(), generation.getUpdatedAt(),
                generation.getFailure(), generations.documents(generation.getId()).stream().map(this::documentView).toList());
    }

    private DocumentView documentView(GeneratedDocument document) {
        return new DocumentView(document.getId(), document.getTemplateId(), document.getTemplateName(),
                document.getTemplateVersion(), document.getVersionName(), document.getOutputName(),
                fieldViews(document), substitutions(document), document.isSubstitutionsReviewed());
    }

    private void precondition(DocumentGeneration generation, String expected) {
        if (expected == null) { throw new DocumentException(428, "PRECONDITION_REQUIRED", "Consulta la elaboración y envía su ETag en If-Match."); }
        if (!etag(generation.getRevision()).equals(expected)) { throw new DocumentException(412, "STALE_GENERATION", "Otro usuario modificó la elaboración. Recarga y revisa antes de continuar."); }
    }

    private String name(GeneratedDocument document) {
        return document.getTemplateName() + "-v" + document.getTemplateVersion() + ".docx";
    }
    private String draftName(GeneratedDocument document) {
        return document.getTemplateName() + "-v" + document.getTemplateVersion() + "-BORRADOR.docx";
    }

    private byte[] render(GeneratedDocument document) {
        var template = documents.file(document.getTemplateFileId());
        byte[] source = files.read(template.getRelativePath());
        if (source.length != template.getSizeBytes() || !DocumentHashes.sha256(source).equals(template.getSha256())) {
            throw new DocumentException(503, "TEMPLATE_FILE_UNAVAILABLE", "La plantilla fijada no está disponible.");
        }
        return renderTemplate(document.getTemplateName(), document.getTemplateVersion(), source, values(document, true)).content();
    }

    private DocumentRenderer.RenderedDocument renderTemplate(String templateName, int templateVersion,
            byte[] source, Map<String, String> values) {
        try {
            return renderer.render(source, values);
        } catch (DocumentException error) {
            if ("GENERATION_RENDER_REJECTED".equals(error.code())) {
                throw new DocumentException(error.status(), error.code(),
                        "Plantilla «" + templateName + "» (v" + templateVersion + "): " + error.getMessage());
            }
            throw error;
        }
    }

    private GeneratedDocument generatedDocument(DocumentGeneration generation, Long documentId) {
        InputRules.positiveId("documentId", documentId);
        return generations.documents(generation.getId()).stream().filter(value -> value.getId().equals(documentId)).findFirst()
                .orElseThrow(() -> new DocumentException(404, "GENERATED_DOCUMENT_NOT_FOUND", "No existe el documento solicitado."));
    }

    private List<FieldView> fieldViews(GeneratedDocument document) {
        List<FieldSnapshot> fields = json.readValue(document.getResolvedFieldsJson(), new TypeReference<List<FieldSnapshot>>() { });
        var replacements = substitutions(document).stream().collect(java.util.stream.Collectors
                .toMap(SubstitutionSnapshot::key, value -> value, (first, ignored) -> first));
        return fields.stream().map(field -> new FieldView(field.key(), field.type(), field.textValue(), field.presentationValue(),
                field.origin(), field.required(), field.status(), replacements.get(field.key()))).toList();
    }

    private List<SubstitutionSnapshot> substitutions(GeneratedDocument document) {
        return json.readValue(document.getSubstitutionsJson(), new TypeReference<List<SubstitutionSnapshot>>() { });
    }

    private List<SubstitutionSnapshot> substitutions(GeneratedDocument document, List<SubstitutionRequest> requested) {
        List<FieldSnapshot> fields = json.readValue(document.getResolvedFieldsJson(), new TypeReference<List<FieldSnapshot>>() { });
        var known = fields.stream().collect(java.util.stream.Collectors.toMap(FieldSnapshot::key, value -> value));
        var result = new ArrayList<SubstitutionSnapshot>();
        var keys = new HashSet<String>();
        for (var proposal : requested) {
            if (proposal.key() == null || !keys.add(proposal.key()) || proposal.proposedValue() == null
                    || proposal.reason() == null || proposal.reason().isBlank() || proposal.reason().length() > 500) {
                throw new DocumentException(400, "INVALID_SUBSTITUTION", "Revisa la sustitución y su motivo.");
            }
            var field = known.get(proposal.key());
            if (field == null || !validFor(field.type(), proposal.proposedValue())
                    || field.required() && proposal.proposedValue().isBlank()) {
                throw new DocumentException(400, "INVALID_SUBSTITUTION", "La sustitución no es válida para el campo seleccionado.");
            }
            result.add(new SubstitutionSnapshot(field.key(), field.presentationValue(), proposal.proposedValue(),
                    proposal.reason().trim(), access.current().id(), java.time.OffsetDateTime.now()));
        }
        return List.copyOf(result);
    }

    private boolean validFor(String type, String value) {
        if (value.length() > 500) {
            return false;
        }
        if (value.isBlank()) {
            return true;
        }
        try {
            return switch (type) {
                case "TEXT" -> true;
                case "DATE" -> { java.time.LocalDate.parse(value); yield true; }
                case "AMOUNT", "NUMBER" -> { new java.math.BigDecimal(value.trim()); yield true; }
                case "EMAIL" -> isValidEmail(value);
                default -> false;
            };
        } catch (RuntimeException exception) {
            return false;
        }
    }

    private static boolean isValidEmail(String value) {
        if (hasAsciiControl(value)) {
            return false;
        }
        String trimmed = value.trim();
        return trimmed.length() <= 255 && EMAIL_PATTERN.matcher(trimmed).matches();
    }

    private static boolean hasAsciiControl(String value) {
        return value.chars().anyMatch(ch -> ch < 32 || ch == 127);
    }

    public static String etag(Long revision) { return "\"" + revision + "\""; }
    private static final String DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    public record FieldSnapshot(String key, String type, String textValue, String presentationValue, String origin,
            boolean required, String status) { }
    public record DocumentSnapshot(Long templateId, String templateName, int version, String versionName, Long fileId,
            boolean staticDocument, List<FieldSnapshot> fields) { }
    public record SubstitutionRequest(Long documentId, String key, String proposedValue, String reason) { }
    public record SubstitutionSnapshot(String key, String originalValue, String proposedValue, String reason, Long proposedBy,
            java.time.OffsetDateTime proposedAt) { }
    public record FieldView(String key, String type, String textValue, String presentationValue, String origin,
            boolean required, String status, SubstitutionSnapshot substitution) { }
    public record DocumentView(Long id, Long templateId, String templateName, int version, String versionName, String outputName,
            List<FieldView> fields, List<SubstitutionSnapshot> substitutions, boolean substitutionsReviewed) { }
    public record View(Long id, Long workId, Long packageId, Long packageRevision, GenerationStatus state, Long revision,
            java.time.OffsetDateTime createdAt, java.time.OffsetDateTime updatedAt, String failure, List<DocumentView> documents) { }
    public record HistoryItemView(Long id, Long workId, String workName, boolean workDeleted, Long packageId,
            String packageName, Long packageRevision, GenerationStatus state, Long revision,
            java.time.OffsetDateTime createdAt, java.time.OffsetDateTime updatedAt,
            java.time.OffsetDateTime confirmedAt, List<DocumentView> documents) { }
    public record HistoryPage(List<HistoryItemView> items, long total) { }
    public record Download(String name, String mime, byte[] content) { }
    public record Preview(Long documentId, List<PreviewPage> pages) { }
    public record PreviewPage(String pngBase64, int width, int height) { }
    public record SourceChanges(boolean stale, List<DocumentSourceChange> documents) { }
    public record DocumentSourceChange(Long documentId, String templateName, List<SourceFieldChange> fields) { }
    public record SourceFieldChange(String key, String previousValue, String previousStatus, String previousOrigin,
            String currentValue, String currentStatus, String currentOrigin) { }
    private static String failureSummary(RuntimeException error) {
        if (error instanceof DocumentException document && document.getMessage() != null && !document.getMessage().isBlank()) {
            String detail = document.getMessage().trim();
            String suggestion = DocumentException.suggestionFor(document.code());
            String combined = (suggestion == null || suggestion.isBlank() || detail.contains(suggestion))
                    ? detail : detail + " " + suggestion;
            return combined.length() <= 1000 ? combined : combined.substring(0, 997) + "...";
        }
        return "No se pudo generar o guardar todas las salidas. Revisa el borrador y vuelve a intentar.";
    }

    private View matchingExisting(DocumentGeneration generation, Long workId, Long packageId, Long packageRevision) {
        if (generation.getDeletedAt() != null
                || !Objects.equals(generation.getWorkId(), workId)
                || !Objects.equals(generation.getPackageId(), packageId)
                || !Objects.equals(generation.getPackageRevision(), packageRevision)) {
            throw new DocumentException(409, "GENERATION_KEY_CONFLICT", "La clave de elaboración ya identifica otra solicitud.");
        }
        return view(generation);
    }

    private List<TemplateCheck> templateChecks(List<DocumentSelectionService.ResolvedDocument> resolved) {
        var checks = new ArrayList<TemplateCheck>(resolved.size());
        for (var document : resolved) {
            var file = documents.file(document.fileId());
            var keys = document.fields().stream().map(DocumentSelectionService.ResolvedField::key)
                    .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));
            checks.add(new TemplateCheck(document.fileId(), document.templateName(), document.version(),
                    file.getRelativePath(), file.getSizeBytes(), file.getSha256(), Set.copyOf(keys)));
        }
        return List.copyOf(checks);
    }

    private void validateTemplate(TemplateCheck check) {
        byte[] source = files.read(check.relativePath());
        if (source.length != check.sizeBytes() || !DocumentHashes.sha256(source).equals(check.sha256())) {
            throw new DocumentException(503, "TEMPLATE_FILE_UNAVAILABLE", "La plantilla fijada no está disponible.");
        }
        var analysis = analyzer.analyze(source);
        if (!analysis.diagnostics().isEmpty()) {
            throw new DocumentException(409, "GENERATION_RENDER_REJECTED",
                    "Plantilla «" + check.templateName() + "» (v" + check.version() + "): "
                            + formatDiagnostics(analysis.diagnostics()));
        }
        var detectedKeys = analysis.occurrences().stream().map(DocxAnalysis.Occurrence::key)
                .collect(java.util.stream.Collectors.toSet());
        if (!detectedKeys.equals(check.registeredKeys())) {
            throw new DocumentException(409, "GENERATION_RENDER_REJECTED",
                    "Plantilla «" + check.templateName() + "» (v" + check.version() + "): "
                            + formatMarkerMismatch(detectedKeys, check.registeredKeys()));
        }
    }

    static String formatDiagnostics(List<DocxAnalysis.Diagnostic> diagnostics) {
        var first = diagnostics.getFirst();
        String location = formatLocation(first.location());
        String marker = first.marker();
        String detail = (first.message() == null || first.message().isBlank())
                ? "Marcador o región no admitida." : first.message();
        String where = (marker != null && !marker.isBlank()) ? location + ", «" + marker + "»" : location;
        int extra = diagnostics.size() - 1;
        String suffix = extra > 0 ? " (+" + extra + " problema(s) más en la plantilla)" : "";
        return "La plantilla contiene marcadores no admitidos (" + where + "): " + detail + suffix;
    }

    static String formatLocation(String location) {
        if (location == null || location.isBlank() || "document".equals(location)) {
            return "documento";
        }
        var match = LOCATION_PATTERN.matcher(location);
        if (!match.matches()) {
            return location;
        }
        String area;
        if (match.group(2) != null) {
            area = "encabezado " + match.group(2);
        } else if (match.group(3) != null) {
            area = "pie " + match.group(3);
        } else {
            area = "cuerpo";
        }
        if (match.group(4) != null && match.group(5) != null && match.group(6) != null) {
            return area + ", tabla " + match.group(4) + ", fila " + match.group(5) + ", col. " + match.group(6);
        }
        if (match.group(7) != null) {
            return area + ", párrafo " + match.group(7);
        }
        return area;
    }

    static String formatMarkerMismatch(Set<String> detected, Set<String> registered) {
        var missing = detected.stream().filter(key -> !registered.contains(key)).sorted().toList();
        var extra = registered.stream().filter(key -> !detected.contains(key)).sorted().toList();
        var parts = new ArrayList<String>();
        if (!missing.isEmpty()) {
            parts.add("faltan: " + String.join(", ", missing));
        }
        if (!extra.isEmpty()) {
            parts.add("sobran: " + String.join(", ", extra));
        }
        String detail = parts.isEmpty() ? "" : " (" + String.join("; ", parts) + ")";
        return "Los valores no coinciden con los marcadores registrados" + detail + ".";
    }

    private record TemplateCheck(Long fileId, String templateName, int version, String relativePath,
            long sizeBytes, String sha256, Set<String> registeredKeys) { }
    private record StartCandidate(View existing, List<TemplateCheck> checks) { }
    private record RenderDocument(Long documentId, String templateName, int templateVersion, String outputName,
            String templateRelativePath, long templateSizeBytes, String templateSha256, Map<String, String> values) { }
    private record RenderRequest(Long id, List<RenderDocument> documents) { }
    private record Output(Long documentId, UUID fileId, String name, byte[] content, String sha256) { }
}
