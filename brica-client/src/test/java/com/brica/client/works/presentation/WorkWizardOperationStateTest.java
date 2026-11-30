package com.brica.client.works.presentation;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class WorkWizardOperationStateTest {
    @Test
    void blocksClosingDuringRequestsAndIgnoresResponsesAfterClose() {
        var state = new WorkWizardOperationState();
        assertTrue(state.canClose());
        state.setBusy(true);
        assertFalse(state.canClose());
        assertTrue(state.acceptsResponse());
        state.setBusy(false);
        assertTrue(state.canClose());
        state.closed();
        assertFalse(state.acceptsResponse());
    }
}
