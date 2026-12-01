package com.brica.client.works.presentation;

/** State is accessed on the JavaFX application thread. */
final class WorkWizardOperationState {
    private boolean busy;
    private boolean closed;

    void setBusy(boolean value) { busy = value; }
    boolean canClose() { return !busy; }
    void closed() { closed = true; }
    boolean acceptsResponse() { return !closed; }
}
