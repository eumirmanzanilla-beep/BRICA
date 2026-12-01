package com.brica.client.documents.presentation;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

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
    void explainsTheFieldErrorRuleLocationAndSolution() {
        var diagnostic = new com.brica.client.documents.api.DocumentDtos.Diagnostic("UNKNOWN_MARKER",
                "word/document.xml:p4", "{{CAMPO_NO_REGISTRADO}}", "Clave no registrada: CAMPO_NO_REGISTRADO");

        assertEquals("""
                Tipo: Clave no registrada
                Clave / Marcador: CAMPO_NO_REGISTRADO (marcador: {{CAMPO_NO_REGISTRADO}})
                Ubicación: Cuerpo del documento · Párrafo 4
                Norma incumplida: Todo marcador de la plantilla debe corresponder a un campo de referencia registrado previamente en BRICA.
                Problema: Clave no registrada: CAMPO_NO_REGISTRADO
                Cómo corregirlo: Registra primero el campo de referencia con esa clave o sustitúyelo por un marcador ya registrado.""",
                TemplateVersionDialogController.diagnosticDetails(diagnostic));
    }
    @Test
    void explainsHowToCorrectAnInvalidMarkerWhenItWasCollected() {
        var diagnostic = new com.brica.client.documents.api.DocumentDtos.Diagnostic("INVALID_MARKER",
                "word/header1.xml:p1", "{{nombre obra}}", "Marcador mal formado o dividido entre párrafos.");

        var details = TemplateVersionDialogController.diagnosticDetails(diagnostic);

        assertTrue(details.contains("Tipo: Marcador con formato inválido"));
        assertTrue(details.contains("Clave / Marcador: nombre obra (marcador: {{nombre obra}})"));
        assertTrue(details.contains("Ubicación: Encabezado 1 · Párrafo 1"));
        assertTrue(details.contains("Norma incumplida: Los marcadores deben escribirse exactamente como {{CLAVE}}"));
        assertTrue(details.contains("Problema: Marcador mal formado o dividido entre párrafos."));
        assertTrue(details.contains("Cómo corregirlo: Corrige el marcador a {{CLAVE}}"));
    }
    @Test
    void explainsASingleBraceMarkerWithTheDetectedKey() {
        var diagnostic = new com.brica.client.documents.api.DocumentDtos.Diagnostic("INVALID_MARKER",
                "word/document.xml:t1:r2:c3:p14", "{NOMBRE_OBRA}", "Se usaron llaves simples '{...}' en lugar de llaves dobles '{{...}}'.");

        var details = TemplateVersionDialogController.diagnosticDetails(diagnostic);

        assertTrue(details.contains("Clave / Marcador: NOMBRE_OBRA (escrito con llaves simples: {NOMBRE_OBRA})"));
        assertTrue(details.contains("Ubicación: Cuerpo del documento · Tabla 1, fila 2, celda 3 · Párrafo 14"));
    }
    @Test
    void explainsAStandaloneClosingBraceClearlyWithoutCrypticNoAplica() {
        var diagnostic = new com.brica.client.documents.api.DocumentDtos.Diagnostic("INVALID_MARKER",
                "word/document.xml:p8", "}", "El carácter '}' no tiene una llave de apertura '{' correspondiente.");

        var details = TemplateVersionDialogController.diagnosticDetails(diagnostic);

        assertTrue(details.contains("Clave / Marcador: Sin clave (llave suelta '}')"));
        assertTrue(details.contains("Ubicación: Cuerpo del documento · Párrafo 8"));
        assertTrue(details.contains("Problema: El carácter '}' no tiene una llave de apertura '{' correspondiente."));
    }
    @Test
    void formatsDocumentLocationsIntoReadableSpanish() {
        assertEquals("Cuerpo del documento · Párrafo 4", TemplateVersionDialogController.formatLocation("word/document.xml:p4"));
        assertEquals("Cuerpo del documento · Tabla 2, fila 3, celda 1 · Párrafo 12",
                TemplateVersionDialogController.formatLocation("word/document.xml:t2:r3:c1:p12"));
        assertEquals("Encabezado 1 · Párrafo 1", TemplateVersionDialogController.formatLocation("word/header1.xml:p1"));
        assertEquals("Pie de página 2 · Párrafo 3", TemplateVersionDialogController.formatLocation("word/footer2.xml:p3"));
        assertEquals("Comentarios del documento (word/comments.xml)", TemplateVersionDialogController.formatLocation("word/comments.xml"));
        assertEquals("Archivo DOCX completo", TemplateVersionDialogController.formatLocation("file"));
    }
}
