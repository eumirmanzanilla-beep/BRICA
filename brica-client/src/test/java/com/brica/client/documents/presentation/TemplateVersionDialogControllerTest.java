package com.brica.client.documents.presentation;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class TemplateVersionDialogControllerTest {
    @Test
    void suggestsAValidIdentifierFromTheDocxBaseName() {
        assertEquals("Acta_Inicio_01", TemplateVersionDialogController.suggestedVersionName("Acta Inicio 01.DOCX"));
        assertEquals("plantilla", TemplateVersionDialogController.suggestedVersionName("plantilla"));
        assertEquals("Documento_2026", TemplateVersionDialogController.suggestedVersionName("2026.docx"));
        assertEquals("01_Acta_Inicio", TemplateVersionDialogController.suggestedVersionName("01_Acta_Inicio.docx"));
        assertEquals("", TemplateVersionDialogController.suggestedVersionName(""));
    }
    @Test
    void explainsUnknownKeyConciselyWithQuickFix() {
        var diagnostic = new com.brica.client.documents.api.DocumentDtos.Diagnostic("UNKNOWN_MARKER",
                "word/document.xml:p4", "{{CAMPO_NO_REGISTRADO}}", "Clave no registrada: CAMPO_NO_REGISTRADO");

        assertEquals("""
                No se reconoció la clave {{CAMPO_NO_REGISTRADO}}
                Cuerpo, párrafo 4 · Registra este campo o sustitúyelo por una clave existente.""",
                TemplateVersionDialogController.diagnosticDetails(diagnostic));
    }
    @Test
    void explainsInvalidMarkerConcisely() {
        var diagnostic = new com.brica.client.documents.api.DocumentDtos.Diagnostic("INVALID_MARKER",
                "word/header1.xml:p1", "{{nombre obra}}", "Marcador mal formado.");

        var details = TemplateVersionDialogController.diagnosticDetails(diagnostic);

        assertEquals("""
                Clave inválida {{nombre obra}}
                Encabezado 1, párrafo 1 · Usa {{CLAVE}} con mayúsculas (A-Z), números o '_', sin espacios.""", details);
    }
    @Test
    void explainsSingleBraceMarkerWithDirectSuggestion() {
        var diagnostic = new com.brica.client.documents.api.DocumentDtos.Diagnostic("INVALID_MARKER",
                "word/document.xml:t1:r2:c3:p14", "{NOMBRE_OBRA}", "Se usaron llaves simples.");

        var details = TemplateVersionDialogController.diagnosticDetails(diagnostic);

        assertEquals("""
                Llaves simples en {NOMBRE_OBRA}
                Tabla 1, fila 2, celda 3, párrafo 14 · Escríbelo con llaves dobles: {{NOMBRE_OBRA}}.""", details);
    }
    @Test
    void explainsStandaloneClosingBraceWithQuickFix() {
        var diagnostic = new com.brica.client.documents.api.DocumentDtos.Diagnostic("INVALID_MARKER",
                "word/document.xml:t1:r1:c1:p14", "}", "El carácter '}' no tiene una llave de apertura '{' correspondiente.");

        var details = TemplateVersionDialogController.diagnosticDetails(diagnostic);

        assertEquals("""
                Llave '}' suelta sin apertura
                Tabla 1, fila 1, celda 1, párrafo 14 · Bórrala en Word y vuelve a seleccionar el archivo.""", details);
    }
    @Test
    void formatsDocumentLocationsConcisely() {
        assertEquals("Cuerpo, párrafo 4", TemplateVersionDialogController.formatLocation("word/document.xml:p4"));
        assertEquals("Tabla 2, fila 3, celda 1, párrafo 12",
                TemplateVersionDialogController.formatLocation("word/document.xml:t2:r3:c1:p12"));
        assertEquals("Encabezado 1, párrafo 1", TemplateVersionDialogController.formatLocation("word/header1.xml:p1"));
        assertEquals("Pie de página 2, párrafo 3", TemplateVersionDialogController.formatLocation("word/footer2.xml:p3"));
        assertEquals("Comentarios", TemplateVersionDialogController.formatLocation("word/comments.xml"));
        assertEquals("Archivo DOCX", TemplateVersionDialogController.formatLocation("file"));
    }
}
