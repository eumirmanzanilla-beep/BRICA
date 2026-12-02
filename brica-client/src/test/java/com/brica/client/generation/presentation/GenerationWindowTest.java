package com.brica.client.generation.presentation;

import java.util.List;
import com.brica.client.generation.api.GenerationApiClient;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class GenerationWindowTest {
    @Test
    void guidesAccordingToGenerationStateAndPermissions() {
        assertEquals(true, GenerationWindow.progressHint(null, true, false).contains("prepara un borrador"));
        assertEquals(true, GenerationWindow.progressHint(null, false, false).contains("historial"));
        assertEquals(true, GenerationWindow.progressHint("DRAFT", true, false).contains("usuario autorizado"));
        assertEquals(true, GenerationWindow.progressHint("DRAFT", true, true).contains("confirma"));
        assertEquals(true, GenerationWindow.progressHint("ERROR", true, true).contains("error"));
        assertEquals(true, GenerationWindow.progressHint("PROCESSING", true, true).contains("proceso"));
        assertEquals(true, GenerationWindow.progressHint("FINALIZED", false, false).contains("finalizada"));
    }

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

    @Test
    void preselectsPreferredPackageOrFallsBackToSingleOption() {
        var first = new com.brica.client.documents.api.DocumentDtos.PackageOption(1L, "Paquete A", 1L, List.of());
        var second = new com.brica.client.documents.api.DocumentDtos.PackageOption(2L, "JoseDLC", 3L, List.of());

        assertEquals(second, GenerationWindow.initialPackageSelection(List.of(first, second), 2L));
        assertEquals(first, GenerationWindow.initialPackageSelection(List.of(first), 99L));
        assertEquals(null, GenerationWindow.initialPackageSelection(List.of(first, second), 99L));
    }

    @Test
    void formatsActiveElaborationHeadingAndPackageMismatchContextHint() {
        var templateCurrent = new com.brica.client.documents.api.DocumentDtos.TemplateOption(10L, "02Acta_Ocupacion", "Acta", 2);
        var pkgJose = new com.brica.client.documents.api.DocumentDtos.PackageOption(2L, "JoseDLC", 3L, List.of(templateCurrent));

        var docV1 = new GenerationApiClient.Document(1L, 10L, "02_Acta_Ocupacion", 1, "02_v1", null, List.of(), List.of(), false);
        var docV2 = new GenerationApiClient.Document(2L, 10L, "02Acta_Ocupacion", 2, "02_v2", null, List.of(), List.of(), false);

        var otherPkgDraft = new GenerationApiClient.Generation(10L, 7L, 1L, 1L, "ERROR", 1L, "", "", "err", List.of(docV1));
        var staleVersionDraft = new GenerationApiClient.Generation(11L, 7L, 2L, 2L, "DRAFT", 0L, "", "", null, List.of(docV1));
        var matchingDraft = new GenerationApiClient.Generation(12L, 7L, 2L, 3L, "DRAFT", 0L, "", "", null, List.of(docV2));
        var finalized = new GenerationApiClient.Generation(6L, 7L, 1L, 1L, "FINALIZED", 2L, "", "", null, List.of(docV1));

        assertEquals("Documentos y valores revisados", GenerationWindow.reviewHeading(null));
        assertEquals("Elaboración #10 · Error · Documentos y valores revisados", GenerationWindow.reviewHeading(otherPkgDraft));

        String diffPkgHint = GenerationWindow.reviewContextHint(otherPkgDraft, pkgJose);
        assertEquals(true, diffPkgHint.contains("#10"));
        assertEquals(true, diffPkgHint.contains("JoseDLC"));
        assertEquals(true, diffPkgHint.contains("Preparar borrador"));

        String staleVersionHint = GenerationWindow.reviewContextHint(staleVersionDraft, pkgJose);
        assertEquals(true, staleVersionHint.contains("#11"));
        assertEquals(true, staleVersionHint.contains("versiones fijadas anteriores"));

        assertEquals("", GenerationWindow.reviewContextHint(matchingDraft, pkgJose));
        assertEquals("", GenerationWindow.reviewContextHint(finalized, pkgJose));
    }
}
