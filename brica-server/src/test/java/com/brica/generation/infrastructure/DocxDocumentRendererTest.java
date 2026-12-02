package com.brica.generation.infrastructure;

import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.zip.ZipInputStream;

import com.brica.documents.application.DocumentException;
import com.brica.documents.application.DocumentHashes;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;

class DocxDocumentRendererTest {
    private static final JsonMapper STRICT_JSON = JsonMapper.builder()
            .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();

    private String python() {
        return System.getenv().getOrDefault("BRICA_DOCUMENT_PYTHON", "python3");
    }

    @Test
    void shouldRenderTheRestrictedFixtureAndVerifyItsHash() throws Exception {
        var renderer = new DocxDocumentRenderer(STRICT_JSON, python(),
                "src/main/python/brica_docx.py", 10, 1048576, 512, 20971520, 10485760);
        byte[] template = getClass().getResourceAsStream("/documents/acta-inicio-prototipo.docx").readAllBytes();

        var rendered = renderer.render(template, Map.of(
                "NOMBRE_OBRA", "Obra <A> & B",
                "NOMBRE_CLIENTE", "Cliente <C> & D"));

        assertEquals(DocumentHashes.sha256(rendered.content()), rendered.sha256());
        try (var archive = new ZipInputStream(new ByteArrayInputStream(rendered.content()))) {
            boolean checkedDocument = false;
            for (var entry = archive.getNextEntry(); entry != null; entry = archive.getNextEntry()) {
                if (entry.getName().equals("word/document.xml")) {
                    byte[] xml = archive.readAllBytes();
                    assertFalse(new String(xml, java.nio.charset.StandardCharsets.UTF_8).contains("{{"));
                    checkedDocument = true;
                }
            }
            assertTrue(checkedDocument);
        }
    }

    @Test
    void shouldRenderMissingMarkerAndBoldResolvedValueThroughPythonProcess() throws Exception {
        var renderer = new DocxDocumentRenderer(STRICT_JSON, python(),
                "src/main/python/brica_docx.py", 10, 1048576, 512, 20971520, 10485760);
        byte[] template = getClass().getResourceAsStream("/documents/acta-inicio-prototipo.docx").readAllBytes();
        var rendered = renderer.render(template, Map.of("NOMBRE_OBRA", "Obra de prueba", "NOMBRE_CLIENTE", ""));

        try (var archive = new ZipInputStream(new ByteArrayInputStream(rendered.content()))) {
            boolean checkedMissing = false;
            boolean checkedBold = false;
            for (var entry = archive.getNextEntry(); entry != null; entry = archive.getNextEntry()) {
                if (entry.getName().equals("word/document.xml")) {
                    String xml = new String(archive.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
                    assertTrue(xml.contains("{{NOMBRE_CLIENTE}}"));
                    checkedMissing = true;
                } else if (entry.getName().equals("word/footer1.xml")) {
                    String xml = new String(archive.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
                    assertTrue(java.util.regex.Pattern.compile(
                            "<w:r(?:\\s[^>]*)?><w:rPr>(?:(?!</w:rPr>).)*<w:b(?:\\s[^>]*)?/>"
                                    + "(?:(?!</w:rPr>).)*</w:rPr><w:t[^>]*>Obra de prueba</w:t>",
                            java.util.regex.Pattern.DOTALL).matcher(xml).find());
                    checkedBold = true;
                }
            }
            assertTrue(checkedMissing);
            assertTrue(checkedBold);
        }
    }

    @Test
    void shouldMapRenderValidationRejectionInsteadOfInternalError() throws Exception {
        var renderer = new DocxDocumentRenderer(STRICT_JSON, python(),
                "src/main/python/brica_docx.py", 10, 1048576, 512, 20971520, 10485760);
        byte[] template = getClass().getResourceAsStream("/documents/acta-inicio-prototipo.docx").readAllBytes();

        DocumentException error = assertThrows(DocumentException.class, () -> renderer.render(template, Map.of(
                "NOMBRE_OBRA", "Solo uno")));

        assertEquals(409, error.status());
        assertEquals("GENERATION_RENDER_REJECTED", error.code());
        assertTrue(error.getMessage().contains("Los valores no coinciden"));
        assertTrue(error.getMessage().contains("NOMBRE_CLIENTE"));
    }

    @Test
    void shouldMapUnexpectedAnalysisOrMalformedJsonToServiceUnavailable(@TempDir Path tempDir) throws Exception {
        Path analysisScript = tempDir.resolve("analysis_only.py");
        Files.writeString(analysisScript, """
                import sys
                sys.stdin.buffer.read()
                print('{"occurrences":[],"staticDocument":false,"diagnostics":[]}')
                """);
        var analysisRenderer = new DocxDocumentRenderer(STRICT_JSON, python(),
                analysisScript.toString(), 10, 1048576, 512, 20971520, 10485760);

        DocumentException analysisFallback = assertThrows(DocumentException.class,
                () -> analysisRenderer.render(new byte[]{1, 2, 3}, Map.of()));
        assertEquals(503, analysisFallback.status());
        assertEquals("DOCX_RENDERER_UNAVAILABLE", analysisFallback.code());

        Path malformedScript = tempDir.resolve("malformed.py");
        Files.writeString(malformedScript, """
                import sys
                sys.stdin.buffer.read()
                print('not-json')
                """);
        var malformedRenderer = new DocxDocumentRenderer(STRICT_JSON, python(),
                malformedScript.toString(), 10, 1048576, 512, 20971520, 10485760);

        DocumentException malformed = assertThrows(DocumentException.class,
                () -> malformedRenderer.render(new byte[]{1, 2, 3}, Map.of()));
        assertEquals(503, malformed.status());
        assertEquals("DOCX_RENDERER_UNAVAILABLE", malformed.code());
    }
}
