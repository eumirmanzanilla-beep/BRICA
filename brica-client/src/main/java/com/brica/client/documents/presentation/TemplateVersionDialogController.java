package com.brica.client.documents.presentation;

import com.brica.client.shared.presentation.NameInputRules;
import java.nio.file.Path;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import com.brica.client.documents.api.DocumentDtos.*;
import com.brica.client.documents.api.DocumentsApiClient;
import javafx.application.Platform;
import javafx.fxml.FXML;
import javafx.scene.control.*;
import javafx.scene.layout.*;
import javafx.stage.FileChooser;
import javafx.stage.Stage;

public class TemplateVersionDialogController {
    private static final Pattern LOCATION_PATTERN = Pattern.compile(
            "^word/(document|header([0-9]+)|footer([0-9]+))\\.xml(?::t([0-9]+):r([0-9]+):c([0-9]+))?(?::p([0-9]+))?$");

    @FXML private VBox pane;
    @FXML private Label filename;
    @FXML private Label message;
    @FXML private ScrollPane diagnosticsScroll;
    @FXML private VBox diagnostics;
    @FXML private Label classificationsNote;
    @FXML private ScrollPane classificationsScroll;
    @FXML private VBox classifications;
    @FXML private CheckBox staticAccepted;
    @FXML private TitledPane recoveryPane;
    @FXML private TextField confirmation;
    @FXML private TextField versionName;
    @FXML private Button confirmButton;
    private DocumentsApiClient api;
    private long templateId;
    private Stage stage;
    private Runnable completed;
    private Path file;
    private Review review;
    private UUID confirmationId;
    private Map<Long, Boolean> lastRequired;
    private boolean lastStatic;
    private String lastName;
    private boolean busy;
    private final Map<Long, ToggleGroup> choices = new LinkedHashMap<>();

    void configure(DocumentsApiClient api, long templateId, Stage stage, Runnable completed) {
        this.api = api; this.templateId = templateId; this.stage = stage; this.completed = completed;
        confirmButton.setDisable(true);
        if (classificationsNote != null && classificationsScroll != null) {
            classificationsNote.setVisible(false);
            classificationsNote.setManaged(false);
            classificationsScroll.setVisible(false);
            classificationsScroll.setManaged(false);
        }
        NameInputRules.install(versionName);
        stage.setOnCloseRequest(event -> { if (busy) { event.consume(); message.setText("Espera el resultado antes de cerrar."); } });
    }
    @FXML private void choose() {
        var chooser = new FileChooser(); chooser.setTitle("Seleccionar plantilla DOCX");
        chooser.getExtensionFilters().add(new FileChooser.ExtensionFilter("Plantilla DOCX", "*.docx"));
        var selected = chooser.showOpenDialog(stage);
        if (selected == null) { return; }
        file = selected.toPath(); filename.setText(selected.getName()); versionName.setText(suggestedVersionName(selected.getName()));
        review = null; confirmationId = null;
        confirmButton.setDisable(true);
        run(() -> api.analyze(templateId, file), this::showReview);
    }
    private void showReview(Review value) {
        review = value; confirmationId = null; confirmation.clear(); choices.clear(); classifications.getChildren().clear();
        diagnostics.getChildren().clear();
        boolean hasErrors = !value.diagnostics().isEmpty();
        boolean hasFields = !value.fields().isEmpty();
        adjustLayoutForReview(hasErrors, hasFields);
        if (hasErrors) {
            int count = value.diagnostics().size();
            var summary = new Label(count == 1
                    ? "1 error impide registrar esta versión"
                    : count + " errores impiden registrar esta versión");
            summary.setWrapText(true);
            summary.setMaxWidth(Double.MAX_VALUE);
            summary.getStyleClass().add("diagnostics-summary-error");
            diagnostics.getChildren().add(summary);
            value.diagnostics().forEach(diagnostic -> diagnostics.getChildren().add(createDiagnosticItem(diagnostic)));
        }
        if (!value.occurrences().isEmpty() && !hasErrors) {
            var heading = new Label("Marcadores detectados (" + value.occurrences().size() + ")");
            heading.getStyleClass().add("diagnostics-heading");
            diagnostics.getChildren().add(heading);
            value.occurrences().forEach(occurrence -> {
                var detail = new Label(occurrence.marker() + " · " + formatLocation(occurrence.location()));
                detail.setWrapText(true);
                detail.setMaxWidth(Double.MAX_VALUE);
                detail.getStyleClass().add("diagnostic-occurrence");
                diagnostics.getChildren().add(detail);
            });
        }
        if (!hasErrors && value.occurrences().isEmpty()) {
            var detail = new Label("Sin marcadores: puedes registrar este archivo como documento estático.");
            detail.setWrapText(true);
            detail.setMaxWidth(Double.MAX_VALUE);
            detail.getStyleClass().add("diagnostic-success-note");
            diagnostics.getChildren().add(detail);
        }
        if (diagnosticsScroll != null) {
            diagnosticsScroll.setVvalue(0);
        }
        value.fields().forEach(field -> {
            var group = new ToggleGroup();
            var required = new RadioButton("Obligatorio"); required.setToggleGroup(group); required.setUserData(true);
            var optional = new RadioButton("Opcional"); optional.setToggleGroup(group); optional.setUserData(false);
            if (field.proposedRequired() != null) { (field.proposedRequired() ? required : optional).setSelected(true); }
            choices.put(field.id(), group);
            var label = new Label(field.key() + " · " + field.visibleName()); label.setWrapText(true);
            classifications.getChildren().add(new VBox(4, label, new HBox(12, required, optional)));
        });
        staticAccepted.setVisible(value.staticDocument()); staticAccepted.setManaged(value.staticDocument()); staticAccepted.setSelected(false);
        confirmButton.setDisable(hasErrors);
        if (hasErrors) {
            DocumentUi.feedback(message, "error", "Corrige el DOCX en Word y vuelve a seleccionarlo.");
        } else if (value.staticDocument()) {
            DocumentUi.feedback(message, "info", "Confirma que el documento es estático para continuar.");
        } else {
            DocumentUi.feedback(message, "info", "Clasifica los campos y confirma la versión.");
        }
    }
    private void adjustLayoutForReview(boolean hasErrors, boolean hasFields) {
        if (diagnosticsScroll == null || classificationsScroll == null || classificationsNote == null) {
            return;
        }
        boolean showClassifications = !hasErrors && hasFields;
        classificationsNote.setVisible(showClassifications);
        classificationsNote.setManaged(showClassifications);
        classificationsScroll.setVisible(showClassifications);
        classificationsScroll.setManaged(showClassifications);
        if (hasErrors) {
            VBox.setVgrow(diagnosticsScroll, Priority.ALWAYS);
            diagnosticsScroll.setMinHeight(200);
            diagnosticsScroll.setPrefHeight(320);
            VBox.setVgrow(classificationsScroll, Priority.NEVER);
        } else if (showClassifications) {
            VBox.setVgrow(diagnosticsScroll, Priority.NEVER);
            diagnosticsScroll.setMinHeight(95);
            diagnosticsScroll.setPrefHeight(135);
            VBox.setVgrow(classificationsScroll, Priority.ALWAYS);
            classificationsScroll.setMinHeight(140);
        } else {
            VBox.setVgrow(diagnosticsScroll, Priority.NEVER);
            diagnosticsScroll.setMinHeight(80);
            diagnosticsScroll.setPrefHeight(100);
            VBox.setVgrow(classificationsScroll, Priority.NEVER);
        }
    }
    private VBox createDiagnosticItem(Diagnostic diagnostic) {
        var item = new VBox(3);
        item.setMaxWidth(Double.MAX_VALUE);
        item.getStyleClass().add("diagnostic-error-card");

        var headline = new Label(errorHeadline(diagnostic));
        headline.setWrapText(true);
        headline.setMaxWidth(Double.MAX_VALUE);
        headline.getStyleClass().add("diagnostic-error-title");
        item.getChildren().add(headline);

        var guidance = new Label(formatLocation(diagnostic.location()) + " · " + quickFix(diagnostic));
        guidance.setWrapText(true);
        guidance.setMaxWidth(Double.MAX_VALUE);
        guidance.getStyleClass().add("diagnostic-field-value");
        item.getChildren().add(guidance);

        String snippet = extractSnippet(diagnostic.message());
        if (snippet != null) {
            var meta = new Label("Texto cercano: " + snippet);
            meta.setWrapText(true);
            meta.setMaxWidth(Double.MAX_VALUE);
            meta.getStyleClass().add("diagnostic-field-meta");
            item.getChildren().add(meta);
        }
        return item;
    }
    @FXML private void confirm() {
        if (review == null) { return; }
        try { NameInputRules.require(versionName.getText(), 150); }
        catch (IllegalArgumentException failure) { DocumentUi.feedback(message, "error", failure.getMessage()); return; }
        var required = new TreeMap<Long, Boolean>();
        for (var entry : choices.entrySet()) {
            if (entry.getValue().getSelectedToggle() == null) { DocumentUi.feedback(message, "error", "Clasifica todos los campos."); return; }
            required.put(entry.getKey(), (Boolean) entry.getValue().getSelectedToggle().getUserData());
        }
        if (review.staticDocument() && !staticAccepted.isSelected()) { DocumentUi.feedback(message, "error", "Confirma expresamente el documento estático."); return; }
        if (confirmationId == null || !required.equals(lastRequired) || lastStatic != staticAccepted.isSelected() || !versionName.getText().equals(lastName)) {
            confirmationId = UUID.randomUUID(); lastRequired = Map.copyOf(required); lastStatic = staticAccepted.isSelected();
            lastName = versionName.getText();
        }
        confirmation.setText(confirmationId.toString());
        run("Registrando la versión…",
                () -> api.confirm(templateId, file, confirmationId, review, required, staticAccepted.isSelected(), lastName),
                this::showOperation);
    }
    @FXML private void status() {
        if (confirmationId != null) { run(() -> api.registration(confirmationId.toString(), false), this::showOperation); }
    }
    @FXML private void recover() {
        if (confirmationId != null) { run(() -> api.registration(confirmationId.toString(), true), this::showOperation); }
    }
    @FXML private void newConfirmation() { confirmationId = null; confirmation.clear(); DocumentUi.feedback(message, "info", "La próxima confirmación será una operación nueva."); }
    private void showOperation(Operation operation) {
        DocumentUi.feedback(message, operation.failure() != null ? "error" : "COMPLETED".equals(operation.status()) ? "success" : "info",
                operation.status() + (operation.failure() == null ? "" : " · " + operation.failure()));
        if ("COMPLETED".equals(operation.status())) { completed.run(); stage.close(); }
        else {
            if (recoveryPane != null) { recoveryPane.setExpanded(true); }
            stage.show();
        }
    }
    private <T> void run(java.util.function.Supplier<java.util.concurrent.CompletableFuture<T>> action, java.util.function.Consumer<T> success) {
        run("Analizando…", action, success);
    }
    private <T> void run(String pendingMessage, java.util.function.Supplier<java.util.concurrent.CompletableFuture<T>> action,
            java.util.function.Consumer<T> success) {
        if (busy) { return; } busy = true; pane.setDisable(true); DocumentUi.feedback(message, "info", pendingMessage);
        java.util.concurrent.CompletableFuture<T> future;
        try { future = action.get(); } catch (Exception failure) { future = java.util.concurrent.CompletableFuture.failedFuture(failure); }
        future.whenComplete((value, error) -> Platform.runLater(() -> {
            busy = false; pane.setDisable(false);
            if (error == null) { success.accept(value); }
            else {
                var cause = DocumentUi.cause(error);
                if (cause instanceof DocumentsApiClient.DocumentApiException apiError && apiError.updatedAnalysis() != null) { showReview(apiError.updatedAnalysis()); }
                DocumentUi.feedback(message, "error", cause.getMessage());
                if (!stage.isShowing()) { stage.show(); }
            }
        }));
    }
    static String suggestedVersionName(String filename) {
        if (filename == null || filename.isBlank()) { return ""; }
        String base = filename.replaceFirst("(?i)\\.docx$", "");
        String normalized = base.replaceAll("[^A-Za-zÑñ0-9]+", "_")
                .replaceAll("_+", "_")
                .replaceAll("^_+|_+$", "");
        if (normalized.isBlank()) {
            return "Version_Nueva";
        }
        return normalized.matches(".*[A-Za-zÑñ].*") ? normalized : "Documento_" + normalized;
    }
    static String diagnosticDetails(Diagnostic diagnostic) {
        String snippet = extractSnippet(diagnostic.message());
        return errorHeadline(diagnostic)
                + "\n" + formatLocation(diagnostic.location()) + " · " + quickFix(diagnostic)
                + (snippet == null ? "" : "\nTexto cercano: " + snippet);
    }
    static String errorHeadline(Diagnostic diagnostic) {
        String marker = diagnostic.marker() == null ? "" : diagnostic.marker().trim();
        String code = diagnostic.code() == null ? "" : diagnostic.code();
        return switch (code) {
            case "UNKNOWN_MARKER" -> marker.isEmpty()
                    ? "No se reconoció una clave del documento"
                    : "No se reconoció la clave " + marker;
            case "INVALID_MARKER" -> {
                if ("}".equals(marker)) { yield "Llave '}' suelta sin apertura"; }
                if ("{".equals(marker)) { yield "Llave '{' suelta sin cierre"; }
                if ("{{".equals(marker)) { yield "Marcador '{{' sin cierre '}}'"; }
                if ("}}".equals(marker)) { yield "Cierre '}}' sin apertura '{{'"; }
                if (marker.startsWith("{") && marker.endsWith("}") && !marker.startsWith("{{")
                        && !marker.startsWith("{%") && !marker.startsWith("{#") && marker.length() > 2) {
                    yield "Llaves simples en " + marker;
                }
                if (!marker.isEmpty()) { yield "Clave inválida " + marker; }
                yield "Marcador con formato inválido";
            }
            case "UNSUPPORTED_REGION" -> marker.isEmpty()
                    ? "Marcador en zona no admitida"
                    : "Marcador " + marker + " en zona no admitida";
            case "INVALID_DOCX" -> "No se puede leer el archivo DOCX";
            default -> diagnostic.message() == null || diagnostic.message().isBlank()
                    ? "Error en el documento"
                    : diagnostic.message();
        };
    }
    static String quickFix(Diagnostic diagnostic) {
        String marker = diagnostic.marker() == null ? "" : diagnostic.marker().trim();
        String code = diagnostic.code() == null ? "" : diagnostic.code();
        return switch (code) {
            case "UNKNOWN_MARKER" -> "Registra este campo o sustitúyelo por una clave existente.";
            case "INVALID_MARKER" -> {
                if ("}".equals(marker) || "{".equals(marker) || "}}".equals(marker)) {
                    yield "Bórrala en Word y vuelve a seleccionar el archivo.";
                }
                if ("{{".equals(marker)) {
                    yield "Cierra el marcador con '}}' o bórralo en Word.";
                }
                if (marker.startsWith("{") && marker.endsWith("}") && !marker.startsWith("{{")
                        && !marker.startsWith("{%") && !marker.startsWith("{#") && marker.length() > 2) {
                    String inner = marker.substring(1, marker.length() - 1).toUpperCase(Locale.ROOT);
                    yield "Escríbelo con llaves dobles: {{" + inner + "}}.";
                }
                yield "Usa {{CLAVE}} con mayúsculas (A-Z), números o '_', sin espacios.";
            }
            case "UNSUPPORTED_REGION" -> "Muévelo a un párrafo normal o tabla (no cuadros de texto ni comentarios).";
            case "INVALID_DOCX" -> "Guárdalo como DOCX estándar sin macros ni protección y vuelve a intentar.";
            default -> "Corrige el documento en Word y vuelve a analizarlo.";
        };
    }
    private static String extractSnippet(String message) {
        if (message == null) { return null; }
        int index = message.indexOf("Fragmento:");
        if (index < 0) { return null; }
        String tail = message.substring(index + "Fragmento:".length()).trim();
        if (tail.endsWith(".")) { tail = tail.substring(0, tail.length() - 1).trim(); }
        return tail.isEmpty() ? null : tail;
    }
    static String formatLocation(String location) {
        if (location == null || location.isBlank()) {
            return "Documento";
        }
        if ("file".equals(location)) {
            return "Archivo DOCX";
        }
        if ("document".equals(location)) {
            return "Documento";
        }
        Matcher matcher = LOCATION_PATTERN.matcher(location);
        if (matcher.matches()) {
            String part = matcher.group(1);
            String section;
            if ("document".equals(part)) {
                section = matcher.group(4) != null ? "" : "Cuerpo";
            } else if (matcher.group(2) != null) {
                section = "Encabezado " + matcher.group(2);
            } else {
                section = "Pie de página " + matcher.group(3);
            }
            var parts = new ArrayList<String>();
            if (!section.isEmpty()) {
                parts.add(section);
            }
            if (matcher.group(4) != null) {
                parts.add("Tabla " + matcher.group(4) + ", fila " + matcher.group(5) + ", celda " + matcher.group(6));
            }
            if (matcher.group(7) != null) {
                parts.add("párrafo " + matcher.group(7));
            }
            return String.join(", ", parts);
        }
        return switch (location) {
            case "word/comments.xml" -> "Comentarios";
            case "word/footnotes.xml" -> "Notas al pie";
            case "word/endnotes.xml" -> "Notas al final";
            default -> location;
        };
    }
}
