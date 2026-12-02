package com.brica.generation.infrastructure;

import java.io.ByteArrayInputStream;

import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PoiDraftDocumentLabelerTest {
    @Test
    void shouldMarkAnEphemeralDraftWithoutChangingTheTemplateBytes() throws Exception {
        byte[] template = getClass().getResourceAsStream("/documents/acta-inicio-prototipo.docx").readAllBytes();

        byte[] draft = new PoiDraftDocumentLabeler().label(template);

        assertNotEquals(java.util.Arrays.hashCode(template), java.util.Arrays.hashCode(draft));
        try (var document = new XWPFDocument(new ByteArrayInputStream(draft))) {
            assertTrue(document.getHeaderList().stream().flatMap(header -> header.getParagraphs().stream())
                    .anyMatch(paragraph -> paragraph.getText().contains("BORRADOR")));
        }
    }
}
