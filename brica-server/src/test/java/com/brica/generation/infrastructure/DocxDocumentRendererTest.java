package com.brica.generation.infrastructure;

import java.io.ByteArrayInputStream;
import java.util.Map;
import java.util.zip.ZipInputStream;

import com.brica.documents.application.DocumentHashes;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;

class DocxDocumentRendererTest {
    private String python() {
        return System.getenv().getOrDefault("BRICA_DOCUMENT_PYTHON", "python3");
    }

    @Test
    void shouldRenderTheRestrictedFixtureAndVerifyItsHash() throws Exception {
        var renderer = new DocxDocumentRenderer(JsonMapper.builder().build(), python(),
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
}
