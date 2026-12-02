package com.brica.generation.infrastructure;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;

import com.brica.documents.application.DocumentException;
import com.brica.generation.application.port.DraftDocumentLabeler;
import org.apache.poi.wp.usermodel.HeaderFooterType;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.springframework.stereotype.Component;

@Component
public class PoiDraftDocumentLabeler implements DraftDocumentLabeler {
    @Override
    public byte[] label(byte[] docx) {
        try (var input = new ByteArrayInputStream(docx); var document = new XWPFDocument(input);
                var output = new ByteArrayOutputStream()) {
            var header = document.createHeader(HeaderFooterType.DEFAULT);
            var paragraph = header.createParagraph();
            var run = paragraph.createRun();
            run.setBold(true);
            run.setText("BORRADOR — no es un documento definitivo");
            document.write(output);
            return output.toByteArray();
        } catch (Exception exception) {
            throw new DocumentException(503, "DRAFT_LABEL_UNAVAILABLE",
                    "No se pudo identificar el DOCX de borrador.");
        }
    }
}
