package com.brica.generation.infrastructure;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Delegates restricted DOCX rendering to the same isolated Python boundary as analysis. */
@Component
public class DocxDocumentRenderer implements DocumentRenderer {
    private static final Logger LOG = LoggerFactory.getLogger(DocxDocumentRenderer.class);
    private static final int MAX_STDERR_BYTES = 4096;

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
            process = new ProcessBuilder(python, "-I", script).start();
            var running = process;
            var stderrTask = executor.submit(() -> {
                try (var errorStream = running.getErrorStream()) {
                    return readBounded(errorStream, MAX_STDERR_BYTES);
                }
            });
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
                boolean finished = running.waitFor(timeout, TimeUnit.SECONDS);
                String stderr = collectStderr(stderrTask);
                if (!finished) {
                    LOG.warn("DOCX renderer timed out after {}s", timeout);
                    throw unavailable();
                }
                int exitCode = running.exitValue();
                if (exitCode != 0) {
                    throw failureFromProcess(exitCode, output, stderr);
                }
                if (output.length >= maxEncodedResponse()) {
                    LOG.warn("DOCX renderer output reached encoded limit ({} bytes)", output.length);
                    throw unavailable();
                }
                JsonNode tree = parseJson(output);
                if (tree == null || !tree.isObject()) {
                    LOG.warn("DOCX renderer returned a non-object payload (stderr={})", stderr);
                    throw unavailable();
                }
                String errorCode = textField(tree, "error");
                if (errorCode != null) {
                    throw mappedRenderError(errorCode, textField(tree, "message"), stderr);
                }
                if (!tree.path("occurrences").isMissingNode()) {
                    LOG.warn("DOCX renderer returned an analysis payload instead of a rendered document; verify the configured script version");
                    throw unavailable();
                }
                String content = textField(tree, "content");
                String sha256 = textField(tree, "sha256");
                if (content == null || sha256 == null) {
                    LOG.warn("DOCX renderer response is missing content or sha256");
                    throw unavailable();
                }
                byte[] rendered = Base64.getDecoder().decode(content);
                if (rendered.length == 0 || rendered.length > maxOutputBytes
                        || !DocumentHashes.sha256(rendered).equals(sha256)) {
                    LOG.warn("DOCX renderer output failed size or SHA-256 verification");
                    throw unavailable();
                }
                return new RenderedDocument(rendered, sha256);
            } finally {
                running.destroyForcibly();
                exchange.cancel(true);
                stderrTask.cancel(true);
            }
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (IOException | IllegalArgumentException | JacksonException
                | java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException exception) {
            LOG.warn("DOCX renderer execution failed: {}", exception.getClass().getSimpleName());
            throw unavailable();
        } finally {
            if (process != null) {
                process.destroyForcibly();
            }
            workers.release();
        }
    }

    private DocumentException failureFromProcess(int exitCode, byte[] output, String stderr) {
        JsonNode tree = parseJsonQuietly(output);
        String errorCode = textField(tree, "error");
        String message = textField(tree, "message");
        LOG.warn("DOCX renderer exited with code {} (error={}, stderr={})", exitCode, errorCode, stderr);
        if (errorCode != null) {
            return mappedRenderError(errorCode, message, stderr);
        }
        return unavailable();
    }

    private DocumentException mappedRenderError(String errorCode, String message, String stderr) {
        if ("RENDER_REJECTED".equals(errorCode) && message != null) {
            return new DocumentException(409, "GENERATION_RENDER_REJECTED", message);
        }
        LOG.warn("DOCX renderer reported {} (stderr={})", errorCode, stderr);
        return unavailable();
    }

    private JsonNode parseJson(byte[] output) {
        return json.readTree(new String(output, StandardCharsets.UTF_8));
    }

    private JsonNode parseJsonQuietly(byte[] output) {
        if (output == null || output.length == 0) {
            return null;
        }
        try {
            return parseJson(output);
        } catch (JacksonException ignored) {
            return null;
        }
    }

    private static String textField(JsonNode node, String field) {
        if (node == null) {
            return null;
        }
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        String text = value.asText();
        return text == null || text.isBlank() ? null : text;
    }

    private static String collectStderr(java.util.concurrent.Future<String> stderrTask) {
        try {
            String stderr = stderrTask.get(2, TimeUnit.SECONDS);
            return stderr == null || stderr.isBlank() ? "none" : stderr.replaceAll("[\\r\\n]+", " ");
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return "interrupted";
        } catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException exception) {
            return "unavailable";
        }
    }

    private static String readBounded(InputStream stream, int maxBytes) throws IOException {
        var buffer = new ByteArrayOutputStream();
        byte[] chunk = new byte[1024];
        int read;
        while ((read = stream.read(chunk)) != -1) {
            int remaining = maxBytes - buffer.size();
            if (remaining > 0) {
                buffer.write(chunk, 0, Math.min(read, remaining));
            }
        }
        return buffer.toString(StandardCharsets.UTF_8).trim();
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
}
