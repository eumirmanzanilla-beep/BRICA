package com.brica.generation.infrastructure;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

import com.brica.documents.application.DocumentException;
import com.brica.documents.application.DocumentHashes;
import com.brica.generation.application.port.DocumentRenderer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Delegates restricted DOCX rendering to the same isolated Python boundary as analysis. */
@Component
public class DocxDocumentRenderer implements DocumentRenderer {
    private final JsonMapper json;
    private final String python;
    private final String script;
    private final int timeout;
    private final int maxTemplateBytes;
    private final int maxEntries;
    private final int maxExpanded;
    private final int maxOutputBytes;
    private final Semaphore workers = new Semaphore(2);

    public DocxDocumentRenderer(JsonMapper json,
            @Value("${brica.documents.python:python3}") String python,
            @Value("${brica.documents.script:src/main/python/brica_docx.py}") String script,
            @Value("${brica.documents.timeout-seconds:20}") int timeout,
            @Value("${brica.documents.max-bytes:1048576}") int maxTemplateBytes,
            @Value("${brica.documents.max-entries:512}") int maxEntries,
            @Value("${brica.documents.max-expanded-bytes:20971520}") int maxExpanded,
            @Value("${brica.generation.max-output-bytes:10485760}") int maxOutputBytes) {
        this.json = json;
        this.python = python;
        this.script = Path.of(script).toAbsolutePath().toString();
        this.timeout = timeout;
        this.maxTemplateBytes = maxTemplateBytes;
        this.maxEntries = maxEntries;
        this.maxExpanded = maxExpanded;
        this.maxOutputBytes = maxOutputBytes;
    }

    @Override
    public RenderedDocument render(byte[] template, Map<String, String> values) {
        if (template == null || template.length == 0 || template.length > maxTemplateBytes || values == null) {
            throw invalid();
        }
        if (!workers.tryAcquire()) {
            throw new DocumentException(503, "GENERATION_RENDERER_BUSY", "El generador está ocupado. Vuelve a intentar.");
        }
        Process process = null;
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            process = new ProcessBuilder(python, "-I", script).redirectError(ProcessBuilder.Redirect.DISCARD).start();
            var running = process;
            var exchange = executor.submit(() -> {
                try (var input = running.getOutputStream()) {
                    input.write(json.writeValueAsBytes(Map.of(
                            "operation", "render",
                            "content", Base64.getEncoder().encodeToString(template),
                            "values", values,
                            "maxEntries", maxEntries,
                            "maxExpandedBytes", maxExpanded,
                            "maxOutputBytes", maxOutputBytes)));
                }
                try (var output = running.getInputStream()) {
                    return output.readNBytes(maxEncodedResponse());
                }
            });
            try {
                var output = exchange.get(timeout, TimeUnit.SECONDS);
                if (!running.waitFor(timeout, TimeUnit.SECONDS) || running.exitValue() != 0
                        || output.length >= maxEncodedResponse()) {
                    throw unavailable();
                }
                var result = json.readValue(new String(output, StandardCharsets.UTF_8), RenderResponse.class);
                if (result == null || result.content() == null || result.sha256() == null) {
                    throw unavailable();
                }
                byte[] rendered = Base64.getDecoder().decode(result.content());
                if (rendered.length == 0 || rendered.length > maxOutputBytes
                        || !DocumentHashes.sha256(rendered).equals(result.sha256())) {
                    throw unavailable();
                }
                return new RenderedDocument(rendered, result.sha256());
            } finally {
                running.destroyForcibly();
                exchange.cancel(true);
            }
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (IOException | IllegalArgumentException | java.util.concurrent.ExecutionException
                | java.util.concurrent.TimeoutException exception) {
            throw unavailable();
        } finally {
            if (process != null) {
                process.destroyForcibly();
            }
            workers.release();
        }
    }

    private int maxEncodedResponse() {
        long encoded = ((long) maxOutputBytes + 2) / 3 * 4;
        return Math.toIntExact(encoded + 1024);
    }

    private DocumentException invalid() {
        return new DocumentException(400, "INVALID_GENERATION_TEMPLATE",
                "La plantilla o sus valores no son válidos para generar el documento.");
    }

    private DocumentException unavailable() {
        return new DocumentException(503, "DOCX_RENDERER_UNAVAILABLE",
                "No se pudo generar el DOCX. Comprueba el entorno documental y vuelve a intentar.");
    }

    private record RenderResponse(String content, String sha256) { }
}
