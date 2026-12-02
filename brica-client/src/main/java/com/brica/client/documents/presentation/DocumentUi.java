package com.brica.client.documents.presentation;

import java.util.concurrent.CompletableFuture;
import java.util.function.Consumer;
import java.util.function.Supplier;
import javafx.application.Platform;
import javafx.scene.Node;
import javafx.scene.control.Label;

public final class DocumentUi {
    private DocumentUi() { }
    public static void style(javafx.scene.control.Dialog<?> dialog) {
        var css = DocumentUi.class.getResource("/com/brica/client/styles/app.css");
        if (css != null) { dialog.getDialogPane().getStylesheets().add(css.toExternalForm()); }
        dialog.getDialogPane().getStyleClass().add("client-dialog");
    }
    public static void style(javafx.scene.Scene scene) {
        var css = DocumentUi.class.getResource("/com/brica/client/styles/app.css");
        if (css != null) { scene.getStylesheets().add(css.toExternalForm()); }
    }
    public static Throwable cause(Throwable error) {
        while (error instanceof java.util.concurrent.CompletionException && error.getCause() != null) { error = error.getCause(); }
        return error;
    }
    public static void feedback(Label label, String state, String text) {
        label.getStyleClass().removeAll("feedback-success", "feedback-error");
        if ("success".equals(state)) { label.getStyleClass().add("feedback-success"); }
        if ("error".equals(state)) { label.getStyleClass().add("feedback-error"); }
        label.setText(text);
    }
    public static <T> void run(Node pane, Label message, Supplier<CompletableFuture<T>> task, Consumer<T> success) {
        if (pane.isDisable()) { return; }
        pane.setDisable(true); feedback(message, "info", "Procesando…");
        CompletableFuture<T> future;
        try { future = task.get(); }
        catch (Exception failure) { future = CompletableFuture.failedFuture(failure); }
        future.whenComplete((value, failure) -> Platform.runLater(() -> {
            pane.setDisable(false);
            if (failure != null) { feedback(message, "error", cause(failure).getMessage()); }
            else { feedback(message, "info", ""); success.accept(value); }
        }));
    }
    public static Long optionalId(String text) {
        if (text == null || text.isBlank()) { return null; }
        try { long id = Long.parseLong(text); if (id > 0) { return id; } }
        catch (NumberFormatException ignored) { }
        throw new IllegalArgumentException("Indica un identificador numérico positivo.");
    }
}
