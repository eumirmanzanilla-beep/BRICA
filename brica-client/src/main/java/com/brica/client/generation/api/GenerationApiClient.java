package com.brica.client.generation.api;

import java.net.URI;
import java.net.http.HttpRequest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.CompletableFuture;

import com.brica.client.core.http.ServerSession;
import com.brica.client.documents.api.DocumentDtos;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;

public final class GenerationApiClient {
    private final URI base;
    private final ServerSession session;
    private final ObjectMapper json = new ObjectMapper().configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    public GenerationApiClient(URI base) {
        this(base, ServerSession.shared(base));
    }

    public GenerationApiClient(URI base, ServerSession session) {
        this.base = base;
        this.session = session;
    }

    public CompletableFuture<Generation> start(long workId, UUID key, DocumentDtos.PackageOption option) {
        return start(workId, key, option, option.templates());
    }

    public CompletableFuture<Generation> start(long workId, UUID key, DocumentDtos.PackageOption option,
            List<DocumentDtos.TemplateOption> selectedTemplates) {
        var selections = selectedTemplates.stream().map(value -> Map.of("templateId", value.id(), "version", value.version())).toList();
        return request("POST", "/works/" + workId + "/generations", Map.of("creationKey", key, "packageId", option.id(),
                "packageRevision", option.revision(), "selections", selections), null, new TypeReference<>() { });
    }

    public CompletableFuture<Generation> confirm(long workId, Generation generation) {
        return confirm(workId, generation, false);
    }

    public CompletableFuture<Generation> confirm(long workId, Generation generation, boolean substitutionsReviewed) {
        return request("POST", "/works/" + workId + "/generations/" + generation.id() + "/confirmation",
                Map.of("substitutionsReviewed", substitutionsReviewed),
                "\"" + generation.revision() + "\"", new TypeReference<>() { });
    }

    public CompletableFuture<List<Generation>> list(long workId, int page) {
        return request("GET", "/works/" + workId + "/generations?page=" + page + "&size=50", null, null, new TypeReference<>() { });
    }

    public CompletableFuture<Generation> review(long workId, Generation generation, boolean refreshSource,
            List<SubstitutionInput> substitutions) {
        return request("PUT", "/works/" + workId + "/generations/" + generation.id() + "/review",
                Map.of("refreshSource", refreshSource, "substitutions", substitutions),
                "\"" + generation.revision() + "\"", new TypeReference<>() { });
    }

    public CompletableFuture<SourceChanges> sourceChanges(long workId, long generationId) {
        return request("GET", "/works/" + workId + "/generations/" + generationId + "/review",
                null, null, new TypeReference<>() { });
    }

    public CompletableFuture<Void> discard(long workId, Generation generation) {
        try {
            var request = HttpRequest.newBuilder(base.resolve("/api/v1/works/" + workId + "/generations/" + generation.id()))
                    .timeout(Duration.ofSeconds(60))
                    .header("If-Match", "\"" + generation.revision() + "\"")
                    .DELETE()
                    .build();
            return session.send(request).thenAccept(response -> {
                if (response.statusCode() < 200 || response.statusCode() >= 300) {
                    throw new GenerationApiException(response.statusCode(),
                            errorMessage(response.body(), "No se pudo eliminar el borrador."));
                }
            });
        } catch (Exception error) {
            return CompletableFuture.failedFuture(error);
        }
    }

    public CompletableFuture<Preview> preview(long workId, long generationId, long documentId) {
        return request("GET", "/works/" + workId + "/generations/" + generationId + "/documents/" + documentId + "/preview",
                null, null, new TypeReference<>() { });
    }

    public CompletableFuture<Void> download(long workId, long generationId, long documentId, boolean draft, Path destination) {
        String suffix = draft ? "/draft-file" : "/file";
        return downloadBytes("/works/" + workId + "/generations/" + generationId + "/documents/" + documentId + suffix, destination);
    }

    public CompletableFuture<Void> downloadZip(long workId, long generationId, List<Long> documentIds, Path destination) {
        if (documentIds == null || documentIds.isEmpty()) {
            return CompletableFuture.failedFuture(new IllegalArgumentException("Selecciona al menos un documento."));
        }
        String query = documentIds.stream().map(id -> "documentId=" + id).collect(java.util.stream.Collectors.joining("&"));
        return downloadBytes("/works/" + workId + "/generations/" + generationId + "/downloads?" + query, destination);
    }

    private CompletableFuture<Void> downloadBytes(String path, Path destination) {
        var request = HttpRequest.newBuilder(base.resolve("/api/v1" + path)).timeout(Duration.ofSeconds(60)).GET().build();
        return session.sendBytes(request).thenAccept(response -> {
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                String body = response.body() == null ? "" : new String(response.body(), java.nio.charset.StandardCharsets.UTF_8);
                throw new GenerationApiException(response.statusCode(),
                        errorMessage(body, "No se pudo descargar el documento solicitado."));
            }
            try {
                Files.write(destination, response.body());
            } catch (java.io.IOException error) {
                throw new java.util.concurrent.CompletionException(error);
            }
        });
    }

    private <T> CompletableFuture<T> request(String method, String path, Object body, String etag, TypeReference<T> type) {
        try {
            var builder = HttpRequest.newBuilder(base.resolve("/api/v1" + path)).timeout(Duration.ofSeconds(60));
            if (etag != null) { builder.header("If-Match", etag); }
            if (body != null) { builder.header("Content-Type", "application/json"); }
            builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)));
            return session.send(builder.build()).thenApply(response -> {
                try {
                    if (response.statusCode() < 200 || response.statusCode() >= 300) {
                        throw new GenerationApiException(response.statusCode(),
                                errorMessage(response.body(), "No se pudo completar la elaboración documental."));
                    }
                    return json.readValue(response.body(), type);
                } catch (GenerationApiException error) {
                    throw error;
                } catch (Exception error) {
                    throw new IllegalStateException("No se pudo interpretar la respuesta de generación.", error);
                }
            });
        } catch (Exception error) {
            return CompletableFuture.failedFuture(error);
        }
    }

    private String errorMessage(String body, String fallback) {
        if (body == null || body.isBlank()) {
            return fallback;
        }
        try {
            var node = json.readTree(body);
            return formatProblem(node.path("detail").asText(""), node.path("suggestion").asText(""), fallback);
        } catch (Exception ignored) {
            return fallback;
        }
    }

    public static String formatProblem(String detail, String suggestion, String fallback) {
        String cleanDetail = detail == null ? "" : detail.trim();
        String cleanSuggestion = suggestion == null ? "" : suggestion.trim();
        if (cleanDetail.isBlank()) {
            return cleanSuggestion.isBlank() ? fallback : cleanSuggestion;
        }
        if (cleanSuggestion.isBlank() || cleanDetail.contains(cleanSuggestion)) {
            return cleanDetail;
        }
        return cleanDetail + " " + cleanSuggestion;
    }

    public record SubstitutionInput(Long documentId, String key, String proposedValue, String reason) { }
    public record Substitution(String key, String originalValue, String proposedValue, String reason, Long proposedBy, String proposedAt) { }
    public record Field(String key, String type, String textValue, String presentationValue, String origin,
            boolean required, String status, Substitution substitution) { }
    public record Document(Long id, Long templateId, String templateName, int version, String versionName, String outputName,
            List<Field> fields, List<Substitution> substitutions, boolean substitutionsReviewed) {
        public boolean finalized() { return outputName != null; }
        @Override public String toString() {
            return templateName + " · v" + version
                    + (versionName == null || versionName.isBlank() ? "" : " (" + versionName + ")")
                    + (finalized() ? " · Finalizado" : " · Borrador");
        }
    }
    public record Generation(Long id, Long workId, Long packageId, Long packageRevision, String state, Long revision,
            String createdAt, String updatedAt, String failure, List<Document> documents) { }
    public record Preview(Long documentId, List<PreviewPage> pages) { }
    public record PreviewPage(String pngBase64, int width, int height) { }
    public record SourceChanges(boolean stale, List<DocumentSourceChange> documents) { }
    public record DocumentSourceChange(Long documentId, String templateName, List<SourceFieldChange> fields) { }
    public record SourceFieldChange(String key, String previousValue, String previousStatus, String previousOrigin,
            String currentValue, String currentStatus, String currentOrigin) { }
    public static final class GenerationApiException extends RuntimeException {
        private final int status;
        public GenerationApiException(int status, String message) { super(message); this.status = status; }
        public int status() { return status; }
    }
}
