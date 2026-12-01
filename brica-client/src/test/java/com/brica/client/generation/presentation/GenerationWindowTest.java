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
        assertEquals("Contrato", GenerationWindow.originLabel("CONTRACT"));
        assertEquals("Presupuesto", GenerationWindow.originLabel("BUDGET"));

        assertEquals("Resuelto", GenerationWindow.statusLabel("PRESENT"));
        assertEquals("Faltante", GenerationWindow.statusLabel("MISSING"));
        assertEquals("Inválido", GenerationWindow.statusLabel("INVALID"));
    }
}
