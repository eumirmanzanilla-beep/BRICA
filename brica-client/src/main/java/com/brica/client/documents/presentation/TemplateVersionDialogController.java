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
            String summaryText = count == 1
                    ? "Se encontró 1 error que impide registrar la versión. Corrige el documento y vuelve a analizarlo."
                    : "Se encontraron " + count + " errores que impiden registrar la versión. Corrige el documento y vuelve a analizarlo.";
            var summary = new Label(summaryText);
            summary.setWrapText(true);
            summary.setMaxWidth(Double.MAX_VALUE);
            summary.getStyleClass().add("diagnostics-summary-error");
            diagnostics.getChildren().add(summary);
            for (int index = 0; index < count; index++) {
                diagnostics.getChildren().add(createDiagnosticCard(index + 1, value.diagnostics().get(index)));
            }
        }
        if (!value.occurrences().isEmpty()) {
            var heading = new Label(hasErrors ? "Marcadores detectados sin problemas" : "Marcadores detectados");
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
            var detail = new Label("No se detectaron marcadores. Puedes confirmar este archivo como documento estático.");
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
            var label = new Label(field.key() + " · " + field.visibleName() + " · " + field.origin()); label.setWrapText(true);
            classifications.getChildren().add(new VBox(5, label, new HBox(12, required, optional)));
        });
        staticAccepted.setVisible(value.staticDocument()); staticAccepted.setManaged(value.staticDocument()); staticAccepted.setSelected(false);
        confirmButton.setDisable(hasErrors);
        if (hasErrors) {
            message.setText("El documento tiene errores. Revisa el detalle arriba, corrige el DOCX y vuelve a seleccionarlo.");
        } else if (value.staticDocument()) {
            message.setText("El archivo no tiene marcadores. Confirma expresamente si es estático.");
        } else {
            message.setText("Revisa cada campo antes de confirmar.");
        }
    }
    private void adjustLayoutForReview(boolean hasErrors, boolean hasFields) {
        if (diagnosticsScroll == null || classificationsScroll == null || classificationsNote == null) {
            return;
        }
        if (hasErrors) {
            VBox.setVgrow(diagnosticsScroll, Priority.ALWAYS);
            diagnosticsScroll.setMinHeight(hasFields ? 220 : 280);
            diagnosticsScroll.setPrefHeight(hasFields ? 260 : 340);
            classificationsNote.setVisible(hasFields);
            classificationsNote.setManaged(hasFields);
            classificationsScroll.setVisible(hasFields);
            classificationsScroll.setManaged(hasFields);
            VBox.setVgrow(classificationsScroll, hasFields ? Priority.SOMETIMES : Priority.NEVER);
            classificationsScroll.setMinHeight(hasFields ? 100 : 0);
        } else {
            VBox.setVgrow(diagnosticsScroll, Priority.NEVER);
            diagnosticsScroll.setMinHeight(95);
            diagnosticsScroll.setPrefHeight(135);
            classificationsNote.setVisible(true);
            classificationsNote.setManaged(true);
            classificationsScroll.setVisible(true);
            classificationsScroll.setManaged(true);
            VBox.setVgrow(classificationsScroll, Priority.ALWAYS);
            classificationsScroll.setMinHeight(120);
        }
    }
    private VBox createDiagnosticCard(int index, Diagnostic diagnostic) {
        var card = new VBox(5);
        card.setMaxWidth(Double.MAX_VALUE);
        card.getStyleClass().add("diagnostic-error-card");

        var title = new Label("Error #" + index + " · " + errorTitle(diagnostic.code()));
        title.setWrapText(true);
        title.setMaxWidth(Double.MAX_VALUE);
        title.getStyleClass().add("diagnostic-error-title");
        card.getChildren().add(title);

        card.getChildren().add(diagnosticRow("Clave / Marcador:", keySummary(diagnostic.marker())));
        card.getChildren().add(diagnosticRow("Ubicación:", formatLocation(diagnostic.location())));
        card.getChildren().add(diagnosticRow("Norma incumplida:", ruleFor(diagnostic.code())));
        card.getChildren().add(diagnosticRow("Problema:", diagnostic.message()));
        card.getChildren().add(diagnosticRow("Cómo corregirlo:", solutionFor(diagnostic.code())));
        return card;
    }
    private static VBox diagnosticRow(String labelText, String valueText) {
        var label = new Label(labelText);
        label.getStyleClass().add("diagnostic-field-label");
        var value = new Label(valueText == null || valueText.isBlank() ? "No disponible" : valueText);
        value.setWrapText(true);
        value.setMaxWidth(Double.MAX_VALUE);
        value.getStyleClass().add("diagnostic-field-value");
        var row = new VBox(1, label, value);
        row.setMaxWidth(Double.MAX_VALUE);
        return row;
    }
    @FXML private void confirm() {
        if (review == null) { return; }
        try { NameInputRules.require(versionName.getText(), 150); }
        catch (IllegalArgumentException failure) { message.setText(failure.getMessage()); return; }
        var required = new TreeMap<Long, Boolean>();
        for (var entry : choices.entrySet()) {
            if (entry.getValue().getSelectedToggle() == null) { message.setText("Clasifica todos los campos."); return; }
            required.put(entry.getKey(), (Boolean) entry.getValue().getSelectedToggle().getUserData());
        }
        if (review.staticDocument() && !staticAccepted.isSelected()) { message.setText("Confirma expresamente el documento estático."); return; }
        if (confirmationId == null || !required.equals(lastRequired) || lastStatic != staticAccepted.isSelected() || !versionName.getText().equals(lastName)) {
            confirmationId = UUID.randomUUID(); lastRequired = Map.copyOf(required); lastStatic = staticAccepted.isSelected();
            lastName = versionName.getText();
        }
        confirmation.setText(confirmationId.toString());
        run("Registrando la versión… espera antes de confirmar el paquete.",
                () -> api.confirm(templateId, file, confirmationId, review, required, staticAccepted.isSelected(), lastName),
                this::showOperation);
    }
    @FXML private void status() {
        if (confirmationId != null) { run(() -> api.registration(confirmationId.toString(), false), this::showOperation); }
    }
    @FXML private void recover() {
        if (confirmationId != null) { run(() -> api.registration(confirmationId.toString(), true), this::showOperation); }
    }
    @FXML private void newConfirmation() { confirmationId = null; confirmation.clear(); message.setText("La próxima confirmación será una operación nueva."); }
    private void showOperation(Operation operation) {
        message.setText(operation.status() + (operation.failure() == null ? "" : " · " + operation.failure()));
        if ("COMPLETED".equals(operation.status())) { completed.run(); stage.close(); }
        else { stage.show(); }
    }
    private <T> void run(java.util.function.Supplier<java.util.concurrent.CompletableFuture<T>> action, java.util.function.Consumer<T> success) {
        run("Procesando…", action, success);
    }
    private <T> void run(String pendingMessage, java.util.function.Supplier<java.util.concurrent.CompletableFuture<T>> action,
            java.util.function.Consumer<T> success) {
        if (busy) { return; } busy = true; pane.setDisable(true); message.setText(pendingMessage);
        java.util.concurrent.CompletableFuture<T> future;
        try { future = action.get(); } catch (Exception failure) { future = java.util.concurrent.CompletableFuture.failedFuture(failure); }
        future.whenComplete((value, error) -> Platform.runLater(() -> {
            busy = false; pane.setDisable(false);
            if (error == null) { success.accept(value); }
            else {
                var cause = DocumentUi.cause(error);
                if (cause instanceof DocumentsApiClient.DocumentApiException apiError && apiError.updatedAnalysis() != null) { showReview(apiError.updatedAnalysis()); }
                message.setText(cause.getMessage());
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
        return "Tipo: " + errorTitle(diagnostic.code())
                + "\nClave / Marcador: " + keySummary(diagnostic.marker())
                + "\nUbicación: " + formatLocation(diagnostic.location())
                + "\nNorma incumplida: " + ruleFor(diagnostic.code())
                + "\nProblema: " + diagnostic.message()
                + "\nCómo corregirlo: " + solutionFor(diagnostic.code());
    }
    static String formatLocation(String location) {
        if (location == null || location.isBlank()) {
            return "No disponible";
        }
        if ("file".equals(location)) {
            return "Archivo DOCX completo";
        }
        if ("document".equals(location)) {
            return "Estructura general del documento";
        }
        Matcher matcher = LOCATION_PATTERN.matcher(location);
        if (matcher.matches()) {
            String part = matcher.group(1);
            String section;
            if ("document".equals(part)) {
                section = "Cuerpo del documento";
            } else if (matcher.group(2) != null) {
                section = "Encabezado " + matcher.group(2);
            } else {
                section = "Pie de página " + matcher.group(3);
            }
            var parts = new ArrayList<String>();
            parts.add(section);
            if (matcher.group(4) != null) {
                parts.add("Tabla " + matcher.group(4) + ", fila " + matcher.group(5) + ", celda " + matcher.group(6));
            }
            if (matcher.group(7) != null) {
                parts.add("Párrafo " + matcher.group(7));
            }
            return String.join(" · ", parts);
        }
        return switch (location) {
            case "word/comments.xml" -> "Comentarios del documento (word/comments.xml)";
            case "word/footnotes.xml" -> "Notas al pie (word/footnotes.xml)";
            case "word/endnotes.xml" -> "Notas al final (word/endnotes.xml)";
            default -> location;
        };
    }
    static String errorTitle(String code) {
        if (code == null) {
            return "Error de validación del documento";
        }
        return switch (code) {
            case "UNKNOWN_MARKER" -> "Clave no registrada";
            case "INVALID_MARKER" -> "Marcador con formato inválido";
            case "UNSUPPORTED_REGION" -> "Ubicación no admitida en el documento";
            case "INVALID_DOCX" -> "Archivo DOCX no válido o no procesable";
            default -> "Error de validación del documento";
        };
    }
    static String keySummary(String marker) {
        if (marker == null || marker.isBlank()) {
            return "No identificada";
        }
        if (marker.startsWith("{{") && marker.endsWith("}}")) {
            String key = marker.substring(2, marker.length() - 2);
            return key.isEmpty() ? "Vacía (marcador: {{}})" : key + " (marcador: " + marker + ")";
        }
        if (marker.startsWith("{") && marker.endsWith("}")
                && !marker.startsWith("{%") && !marker.startsWith("{#") && marker.length() > 2) {
            String key = marker.substring(1, marker.length() - 1);
            return key + " (escrito con llaves simples: " + marker + ")";
        }
        if ("{".equals(marker) || "}".equals(marker) || "{{".equals(marker) || "}}".equals(marker)) {
            return "Sin clave (llave suelta '" + marker + "')";
        }
        return marker;
    }
    static String ruleFor(String code) {
        if (code == null) {
            return "El documento debe cumplir las reglas de estructura y marcadores de BRICA.";
        }
        return switch (code) {
            case "UNKNOWN_MARKER" -> "Todo marcador de la plantilla debe corresponder a un campo de referencia registrado previamente en BRICA.";
            case "INVALID_MARKER" -> "Los marcadores deben escribirse exactamente como {{CLAVE}} con 1 a 50 letras mayúsculas (A-Z), números (0-9) o guion bajo (_), sin espacios ni llaves sueltas.";
            case "UNSUPPORTED_REGION" -> "Los marcadores solo se admiten en párrafos normales del cuerpo, tablas, encabezados o pies de página (no en cuadros de texto, comentarios, controles de contenido ni control de cambios).";
            case "INVALID_DOCX" -> "El archivo debe ser un DOCX estándar válido, sin cifrado, sin macros ni relaciones externas.";
            default -> "El documento debe cumplir las reglas de estructura y marcadores de BRICA.";
        };
    }
    static String solutionFor(String code) {
        if (code == null) {
            return "Corrige el documento y vuelve a analizarlo.";
        }
        return switch (code) {
            case "UNKNOWN_MARKER" -> "Registra primero el campo de referencia con esa clave o sustitúyelo por un marcador ya registrado.";
            case "INVALID_MARKER" -> "Corrige el marcador a {{CLAVE}} (solo mayúsculas A-Z, números 0-9 o _) o elimina las llaves sueltas.";
            case "UNSUPPORTED_REGION" -> "Mueve el marcador a un párrafo normal del cuerpo, tabla, encabezado o pie de página y vuelve a analizar.";
            case "INVALID_DOCX" -> "Guarda el archivo nuevamente como DOCX estándar, sin macros ni protección, y vuelve a analizarlo.";
            default -> "Corrige el documento y vuelve a analizarlo.";
        };
    }
}
