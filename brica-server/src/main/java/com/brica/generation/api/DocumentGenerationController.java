package com.brica.generation.api;

import java.util.List;
import java.util.UUID;

import com.brica.documents.application.DocumentSelectionService;
import com.brica.generation.application.GenerationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/works/{workId}/generations")
public class DocumentGenerationController {
    private final GenerationService service;

    public DocumentGenerationController(GenerationService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<GenerationService.View> start(@PathVariable("workId") Long workId, @Valid @RequestBody StartRequest request) {
        var value = service.start(workId, request.creationKey(), request.packageId(), request.packageRevision(), request.selections());
        return ResponseEntity.status(HttpStatus.CREATED).eTag(GenerationService.etag(value.revision())).body(value);
    }

    @GetMapping
    public List<GenerationService.View> list(@PathVariable("workId") Long workId,
            @RequestParam(name = "page", defaultValue = "0") int page, @RequestParam(name = "size", defaultValue = "50") int size) {
        return service.list(workId, page, size);
    }

    @GetMapping("/{id}")
    public ResponseEntity<GenerationService.View> get(@PathVariable("workId") Long workId, @PathVariable("id") Long id) {
        var value = service.get(workId, id);
        return ResponseEntity.ok().eTag(GenerationService.etag(value.revision())).body(value);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> discard(@PathVariable("workId") Long workId, @PathVariable("id") Long id,
            @RequestHeader(value = "If-Match", required = false) String expected) {
        service.discard(workId, id, expected);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/confirmation")
    public ResponseEntity<GenerationService.View> confirm(@PathVariable("workId") Long workId, @PathVariable("id") Long id,
            @RequestHeader(value = "If-Match", required = false) String expected,
            @Valid @RequestBody(required = false) ConfirmationRequest request) {
        var value = service.confirm(workId, id, expected, request != null && request.substitutionsReviewed());
        return ResponseEntity.ok().eTag(GenerationService.etag(value.revision())).body(value);
    }

    @PutMapping("/{id}/review")
    public ResponseEntity<GenerationService.View> review(@PathVariable("workId") Long workId, @PathVariable("id") Long id,
            @RequestHeader(value = "If-Match", required = false) String expected, @Valid @RequestBody ReviewRequest request) {
        var value = service.review(workId, id, expected, request.refreshSource(), request.substitutions());
        return ResponseEntity.ok().eTag(GenerationService.etag(value.revision())).body(value);
    }

    @GetMapping("/{id}/review")
    public GenerationService.SourceChanges sourceChanges(@PathVariable("workId") Long workId, @PathVariable("id") Long id) {
        return service.sourceChanges(workId, id);
    }

    @GetMapping("/{id}/documents/{documentId}/preview")
    public GenerationService.Preview preview(@PathVariable("workId") Long workId, @PathVariable("id") Long id,
            @PathVariable("documentId") Long documentId) {
        return service.preview(workId, id, documentId);
    }

    @GetMapping("/{id}/documents/{documentId}/output-preview")
    public GenerationService.Preview outputPreview(@PathVariable("workId") Long workId, @PathVariable("id") Long id,
            @PathVariable("documentId") Long documentId) {
        return service.outputPreview(workId, id, documentId);
    }

    @GetMapping("/{id}/documents/{documentId}/draft-file")
    public ResponseEntity<byte[]> downloadDraft(@PathVariable("workId") Long workId, @PathVariable("id") Long id,
            @PathVariable("documentId") Long documentId) {
        return response(service.downloadDraft(workId, id, documentId));
    }

    @GetMapping("/{id}/documents/{documentId}/file")
    public ResponseEntity<byte[]> download(@PathVariable("workId") Long workId, @PathVariable("id") Long id,
            @PathVariable("documentId") Long documentId) {
        return response(service.download(workId, id, documentId));
    }

    @GetMapping("/{id}/downloads")
    public ResponseEntity<byte[]> downloadZip(@PathVariable("workId") Long workId, @PathVariable("id") Long id,
            @RequestParam(name = "documentId") List<@NotNull @Positive Long> documentId) {
        return response(service.downloadZip(workId, id, documentId));
    }

    private ResponseEntity<byte[]> response(GenerationService.Download file) {
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.mime()))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(file.name(), java.nio.charset.StandardCharsets.UTF_8).build().toString())
                .body(file.content());
    }

    public record StartRequest(@NotNull UUID creationKey, @NotNull @Positive Long packageId,
            @NotNull @PositiveOrZero Long packageRevision,
            @NotEmpty @Size(max = 100) List<DocumentSelectionService.Selection> selections) { }
    public record ReviewRequest(boolean refreshSource, @Size(max = 100) List<GenerationService.SubstitutionRequest> substitutions) { }
    public record ConfirmationRequest(boolean substitutionsReviewed) { }
}
