package com.brica.client.generation.presentation;

import java.util.List;
import com.brica.client.generation.api.GenerationApiClient;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class GenerationWindowTest {
    @Test
    void formatsDocumentLabelsForDraftAndFinalizedDocuments() {
        var draft = new GenerationApiClient.Document(1L, 10L, "Acta_Inicio", 2, "02_v2", null, List.of(), List.of(), false);
        var finalized = new GenerationApiClient.Document(2L, 10L, "Acta_Inicio", 2, "02_v2", "Acta_Inicio-v2.docx", List.of(), List.of(), true);

        assertEquals("Acta_Inicio · v2 (02_v2) · Borrador", draft.toString());
        assertEquals("Acta_Inicio · v2 (02_v2) · Finalizado", finalized.toString());
    }

    @Test
    void translatesGenerationStatesOriginsAndFieldStatusesToSpanish() {
        assertEquals("Borrador", GenerationWindow.stateLabel("DRAFT"));
        assertEquals("Procesando", GenerationWindow.stateLabel("PROCESSING"));
        assertEquals("Finalizada", GenerationWindow.stateLabel("FINALIZED"));
        assertEquals("Error", GenerationWindow.stateLabel("ERROR"));

        assertEquals("Obra", GenerationWindow.originLabel("WORK"));
        assertEquals("Cliente", GenerationWindow.originLabel("CLIENT"));
        assertEquals("Adicional", GenerationWindow.originLabel("ADDITIONAL"));
        assertEquals("Contrato", GenerationWindow.originLabel("CONTRACT"));
        assertEquals("Presupuesto", GenerationWindow.originLabel("BUDGET"));

        assertEquals("Resuelto", GenerationWindow.statusLabel("PRESENT"));
        assertEquals("Faltante", GenerationWindow.statusLabel("MISSING"));
        assertEquals("Inválido", GenerationWindow.statusLabel("INVALID"));
    }

    @Test
    void combinesProblemDetailAndSuggestionWithoutDuplication() {
        assertEquals(
                "Error de plantilla. Corrige el DOCX en Word.",
                GenerationApiClient.formatProblem("Error de plantilla.", "Corrige el DOCX en Word.", "Fallback"));
        assertEquals(
                "Error de plantilla. Corrige el DOCX en Word.",
                GenerationApiClient.formatProblem("Error de plantilla. Corrige el DOCX en Word.", "Corrige el DOCX en Word.", "Fallback"));
        assertEquals(
                "Fallback",
                GenerationApiClient.formatProblem("", "", "Fallback"));
    }

    @Test
    void enrichesLegacyUnsupportedMarkerFailureWithActionableGuidance() {
        String guided = GenerationWindow.failureGuidance("La plantilla contiene marcadores no admitidos.");
        assertEquals(true, guided.contains("Confirmar documentos"));
        assertEquals(true, guided.contains("registra una nueva versión vigente"));

        String alreadyGuided = "Plantilla «Acta» (v1): La plantilla contiene marcadores no admitidos. Abre la plantilla y registra una nueva versión vigente.";
        assertEquals(alreadyGuided, GenerationWindow.failureGuidance(alreadyGuided));
    }
}
