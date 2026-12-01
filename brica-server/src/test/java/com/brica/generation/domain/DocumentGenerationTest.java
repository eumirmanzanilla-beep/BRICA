package com.brica.generation.domain;

import java.util.UUID;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class DocumentGenerationTest {
    private static final String FINGERPRINT = "a".repeat(64);

    @Test
    void shouldKeepTheFixedSelectionAndRequireTheExpectedLifecycle() {
        var generation = new DocumentGeneration(UUID.randomUUID(), 1L, 2L, 3L, "[{}]", FINGERPRINT, 4L);

        assertEquals(GenerationStatus.DRAFT, generation.getState());
        assertEquals("[{}]", generation.getSelectionJson());
        generation.beginRendering();
        generation.complete(5L);

        assertEquals(GenerationStatus.FINALIZED, generation.getState());
        assertEquals(5L, generation.getConfirmedBy());
        assertNotNull(generation.getConfirmedAt());
        assertThrows(GenerationRuleException.class, () -> generation.refreshReviewedSource(FINGERPRINT));
    }

    @Test
    void shouldAllowAnExplicitRetryAfterRenderingFailure() {
        var generation = new DocumentGeneration(UUID.randomUUID(), 1L, 2L, 3L, "[{}]", FINGERPRINT, 4L);

        generation.beginRendering();
        generation.fail("No se pudo guardar la salida.");
        generation.beginRendering();

        assertEquals(GenerationStatus.PROCESSING, generation.getState());
        assertNull(generation.getFailure());
    }

    @Test
    void shouldRejectAnInvalidSourceFingerprint() {
        assertThrows(IllegalArgumentException.class,
                () -> new DocumentGeneration(UUID.randomUUID(), 1L, 2L, 3L, "[]", "invalid", 4L));
    }
}
