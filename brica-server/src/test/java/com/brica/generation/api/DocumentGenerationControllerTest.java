package com.brica.generation.api;

import java.lang.reflect.Method;
import java.lang.reflect.Parameter;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.brica.documents.application.DocumentSelectionService;
import com.brica.generation.application.GenerationService;
import com.brica.generation.domain.GenerationStatus;
import com.brica.server.security.infrastructure.AppUserRepository;
import com.brica.server.security.infrastructure.PasswordConfiguration;
import com.brica.server.security.infrastructure.SecurityConfiguration;
import com.brica.server.shared.error.api.ApiExceptionHandler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({DocumentGenerationController.class, GenerationHistoryController.class})
@WithMockUser
@Import({ApiExceptionHandler.class, SecurityConfiguration.class, PasswordConfiguration.class})
class DocumentGenerationControllerTest {
    @MockitoBean
    private AppUserRepository securityUsers;
    @MockitoBean
    private GenerationService generationService;
    @Autowired
    private WebApplicationContext context;
    private MockMvc mockMvc;

    @BeforeEach
    void prepareAuthenticatedRequests() {
        mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(SecurityMockMvcConfigurers.springSecurity())
                .defaultRequest(get("/").secure(true).with(SecurityMockMvcRequestPostProcessors.csrf()))
                .build();
    }

    @Test
    void shouldDeclareExplicitNamesOnAllPathAndQueryParameters() {
        for (Class<?> controller : List.of(DocumentGenerationController.class, GenerationHistoryController.class)) {
            for (Method method : controller.getDeclaredMethods()) {
                for (Parameter parameter : method.getParameters()) {
                    PathVariable path = parameter.getAnnotation(PathVariable.class);
                    if (path != null) {
                        assertFalse(path.value().isBlank() && path.name().isBlank(),
                                () -> "Missing explicit @PathVariable name in " + controller.getSimpleName() + "." + method.getName());
                    }
                    RequestParam query = parameter.getAnnotation(RequestParam.class);
                    if (query != null) {
                        assertFalse(query.value().isBlank() && query.name().isBlank(),
                                () -> "Missing explicit @RequestParam name in " + controller.getSimpleName() + "." + method.getName());
                    }
                }
            }
        }
    }

    @Test
    void shouldStartAndListGenerationsThroughHttp() throws Exception {
        UUID key = UUID.randomUUID();
        var view = sampleView(11L, 7L, GenerationStatus.DRAFT, 0L);
        when(generationService.start(7L, key, 3L, 2L, List.of(new DocumentSelectionService.Selection(5L, 1))))
                .thenReturn(view);
        when(generationService.list(7L, 0, 50)).thenReturn(List.of(view));

        mockMvc.perform(post("/api/v1/works/7/generations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "creationKey": "%s",
                                  "packageId": 3,
                                  "packageRevision": 2,
                                  "selections": [{"templateId": 5, "version": 1}]
                                }
                                """.formatted(key)))
                .andExpect(status().isCreated())
                .andExpect(header().string("ETag", "\"0\""))
                .andExpect(jsonPath("$.id").value(11))
                .andExpect(jsonPath("$.workId").value(7));

        mockMvc.perform(get("/api/v1/works/7/generations?page=0&size=50"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(11));

        verify(generationService).start(7L, key, 3L, 2L, List.of(new DocumentSelectionService.Selection(5L, 1)));
        verify(generationService).list(7L, 0, 50);
    }

    @Test
    void shouldBindGetReviewConfirmPreviewAndDownloads() throws Exception {
        var draft = sampleView(11L, 7L, GenerationStatus.DRAFT, 1L);
        var finalized = sampleView(11L, 7L, GenerationStatus.FINALIZED, 2L);
        when(generationService.get(7L, 11L)).thenReturn(draft);
        when(generationService.sourceChanges(7L, 11L)).thenReturn(new GenerationService.SourceChanges(false, List.of()));
        when(generationService.review(7L, 11L, "\"1\"", false, List.of())).thenReturn(draft);
        when(generationService.confirm(7L, 11L, "\"1\"", true)).thenReturn(finalized);
        when(generationService.preview(7L, 11L, 21L)).thenReturn(new GenerationService.Preview(21L, List.of()));
        when(generationService.downloadDraft(7L, 11L, 21L))
                .thenReturn(new GenerationService.Download("acta-BORRADOR.docx",
                        "application/vnd.openxmlformats-officedocument.wordprocessingml.document", new byte[]{1, 2}));
        when(generationService.download(7L, 11L, 21L))
                .thenReturn(new GenerationService.Download("acta.docx",
                        "application/vnd.openxmlformats-officedocument.wordprocessingml.document", new byte[]{3, 4}));
        when(generationService.downloadZip(7L, 11L, List.of(21L, 22L)))
                .thenReturn(new GenerationService.Download("generacion-11.zip", "application/zip", new byte[]{5, 6}));

        mockMvc.perform(get("/api/v1/works/7/generations/11"))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", "\"1\""));
        mockMvc.perform(get("/api/v1/works/7/generations/11/review"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stale").value(false));
        mockMvc.perform(put("/api/v1/works/7/generations/11/review")
                        .header("If-Match", "\"1\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshSource\":false,\"substitutions\":[]}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/works/7/generations/11/confirmation")
                        .header("If-Match", "\"1\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"substitutionsReviewed\":true}"))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", "\"2\""));
        mockMvc.perform(get("/api/v1/works/7/generations/11/documents/21/preview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.documentId").value(21));
        mockMvc.perform(get("/api/v1/works/7/generations/11/documents/21/draft-file"))
                .andExpect(status().isOk())
                .andExpect(content().bytes(new byte[]{1, 2}));
        mockMvc.perform(get("/api/v1/works/7/generations/11/documents/21/file"))
                .andExpect(status().isOk())
                .andExpect(content().bytes(new byte[]{3, 4}));
        mockMvc.perform(get("/api/v1/works/7/generations/11/downloads?documentId=21&documentId=22"))
                .andExpect(status().isOk())
                .andExpect(content().bytes(new byte[]{5, 6}));
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/v1/works/7/generations/11")
                        .header("If-Match", "\"1\""))
                .andExpect(status().isNoContent());

        verify(generationService).discard(7L, 11L, "\"1\"");
    }

    @Test
    void shouldReturnActionableSuggestionForRenderRejection() throws Exception {
        when(generationService.confirm(7L, 11L, "\"1\"", false))
                .thenThrow(new com.brica.documents.application.DocumentException(409, "GENERATION_RENDER_REJECTED",
                        "Plantilla «Acta» (v1): La plantilla contiene marcadores no admitidos (cuerpo, párrafo 2, «{X}»)."));

        mockMvc.perform(post("/api/v1/works/7/generations/11/confirmation")
                        .header("If-Match", "\"1\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"substitutionsReviewed\":false}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("GENERATION_RENDER_REJECTED"))
                .andExpect(jsonPath("$.detail").value(
                        "Plantilla «Acta» (v1): La plantilla contiene marcadores no admitidos (cuerpo, párrafo 2, «{X}»)."))
                .andExpect(jsonPath("$.suggestion").value(
                        com.brica.documents.application.DocumentException.suggestionFor("GENERATION_RENDER_REJECTED")));
    }

    @Test
    void shouldReturnInternalServerErrorInsteadOfForbiddenOnUnexpectedException() throws Exception {
        when(generationService.list(7L, 0, 50)).thenThrow(new IllegalStateException("internal-secret-detail"));

        mockMvc.perform(get("/api/v1/works/7/generations?page=0&size=50"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.code").value("INTERNAL_ERROR"))
                .andExpect(jsonPath("$.detail").value("Ocurrió un error interno al procesar la solicitud."));
    }

    @Test
    void shouldPreviewFinalizedOutputAndListGlobalHistory() throws Exception {
        OffsetDateTime confirmedAt = OffsetDateTime.parse("2026-12-01T15:30:00Z");
        when(generationService.outputPreview(7L, 11L, 21L))
                .thenReturn(new GenerationService.Preview(21L, List.of(new GenerationService.PreviewPage("cG5n", 800, 1100))));
        when(generationService.listHistory(0, 20, true))
                .thenReturn(new GenerationService.HistoryPage(List.of(new GenerationService.HistoryItemView(
                        11L, 7L, "Obra Baja", true, 3L, "Paquete A", 2L,
                        GenerationStatus.FINALIZED, 2L, confirmedAt, confirmedAt, confirmedAt, List.of())), 1L));

        mockMvc.perform(get("/api/v1/works/7/generations/11/documents/21/output-preview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.documentId").value(21))
                .andExpect(jsonPath("$.pages[0].pngBase64").value("cG5n"))
                .andExpect(jsonPath("$.pages[0].width").value(800));

        mockMvc.perform(get("/api/v1/generations?page=0&size=20&includeDeleted=true"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Total-Count", "1"))
                .andExpect(jsonPath("$[0].id").value(11))
                .andExpect(jsonPath("$[0].workId").value(7))
                .andExpect(jsonPath("$[0].workName").value("Obra Baja"))
                .andExpect(jsonPath("$[0].workDeleted").value(true))
                .andExpect(jsonPath("$[0].packageName").value("Paquete A"));

        verify(generationService).outputPreview(7L, 11L, 21L);
        verify(generationService).listHistory(0, 20, true);
    }

    private static GenerationService.View sampleView(Long id, Long workId, GenerationStatus state, Long revision) {
        OffsetDateTime now = OffsetDateTime.parse("2026-12-01T12:00:00Z");
        return new GenerationService.View(id, workId, 3L, 2L, state, revision, now, now, null, List.of());
    }
}
