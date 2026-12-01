package com.brica.client.generation.presentation;

import java.io.ByteArrayInputStream;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.CompletableFuture;

import com.brica.client.config.ClientConfig;
import com.brica.client.core.http.ServerSession;
import com.brica.client.documents.api.DocumentDtos;
import com.brica.client.documents.api.DocumentsApiClient;
import com.brica.client.documents.presentation.DocumentUi;
import com.brica.client.generation.api.GenerationApiClient;
import javafx.application.Platform;
import javafx.beans.property.ReadOnlyStringWrapper;
import javafx.collections.FXCollections;
import javafx.geometry.Insets;
import javafx.scene.Scene;
import javafx.scene.control.*;
import javafx.scene.image.Image;
import javafx.scene.image.ImageView;
import javafx.scene.layout.*;
import javafx.stage.FileChooser;
import javafx.stage.Modality;
import javafx.stage.Stage;
import javafx.stage.Window;

/**
 * Work-scoped generation desk. Values are read-only snapshots; any proposal
 * stays with the generation and is sent back to the server for validation.
 */
public final class GenerationWindow {
    private final long workId;
    private final GenerationApiClient api = new GenerationApiClient(ClientConfig.serverBaseUri());
    private final DocumentsApiClient documents = new DocumentsApiClient(ClientConfig.serverBaseUri());
    private final boolean mayDraft;
    private final boolean mayConfirm;
    private final boolean mayDownload;
    private final ComboBox<DocumentDtos.PackageOption> packageOptions = new ComboBox<>();
    private final ListView<GenerationApiClient.Generation> history = new ListView<>();
    private final ComboBox<GenerationApiClient.Document> document = new ComboBox<>();
    private final TableView<GenerationApiClient.Field> fields = new TableView<>();
    private final Label message = new Label();
    private final Button prepare = new Button("Preparar borrador");
    private final Button refresh = new Button("Actualizar desde el origen");
    private final Button substitute = new Button("Proponer sustitución");
    private final Button removeSubstitution = new Button("Quitar sustitución");
    private final Button preview = new Button("Vista previa");
    private final Button download = new Button("Descargar DOCX");
    private final Button downloadZip = new Button("Descargar ZIP");
    private final Button confirm = new Button("Confirmar documentos");
    private final Map<String, GenerationApiClient.SubstitutionInput> substitutions = new LinkedHashMap<>();
    private GenerationApiClient.Generation current;
    private final Stage stage = new Stage();

    private GenerationWindow(Window owner, long workId, String workName) {
        this.workId = workId;
        var user = ServerSession.shared(ClientConfig.serverBaseUri()).user();
        mayDraft = can(user, "GENERATION_DRAFT_WRITE") && can(user, "DOCUMENT_VALUES_READ");
        mayConfirm = can(user, "GENERATION_CONFIRM") && can(user, "DOCUMENT_VALUES_READ");
        mayDownload = can(user, "GENERATED_DOCUMENT_DOWNLOAD");

        stage.initOwner(owner);
        stage.initModality(Modality.WINDOW_MODAL);
        stage.setTitle("Elaborar documentos · " + workName);
        configureFields();
        configureHistory();
        configureActions();
        packageOptions.setPromptText("Selecciona un paquete listo");
        packageOptions.setMaxWidth(Double.MAX_VALUE);
        packageOptions.valueProperty().addListener((ignored, previous, selected) -> controls());
        message.setWrapText(true);
        message.getStyleClass().add("package-feedback");
        message.visibleProperty().bind(message.textProperty().isNotEmpty());
        message.managedProperty().bind(message.visibleProperty());

        var preparation = new VBox(8, new Label("Paquete documental"), packageOptions, prepare);
        preparation.getStyleClass().add("package-step-pane");
        var review = new VBox(8, new Label("Documentos y valores revisados"), document, fields,
                new FlowPane(8, 8, refresh, substitute, removeSubstitution, preview, download, downloadZip, confirm));
        review.getStyleClass().add("package-step-pane");
        VBox.setVgrow(fields, Priority.ALWAYS);
        var historyPane = new VBox(8, new Label("Historial de elaboraciones"), history);
        historyPane.getStyleClass().add("package-step-pane");
        VBox.setVgrow(history, Priority.ALWAYS);
        var split = new SplitPane(historyPane, review);
        split.setDividerPositions(.30);
        var root = new VBox(14, new Label("Las versiones se fijan al preparar el borrador. Las correcciones de origen requieren actualizar y revisar de nuevo."),
                preparation, split, message);
        root.getStyleClass().addAll("app-root", "package-context-root");
        root.setPadding(new Insets(16));
        VBox.setVgrow(split, Priority.ALWAYS);
        stage.setScene(new Scene(root, 1100, 720));
        DocumentUi.style(stage.getScene());
        stage.show();
        loadOptions();
        loadHistory();
    }

    public static void show(Window owner, long workId, String workName) {
        new GenerationWindow(owner, workId, workName);
    }

    private void configureFields() {
        var marker = new TableColumn<GenerationApiClient.Field, String>("Marcador");
        marker.setCellValueFactory(value -> new ReadOnlyStringWrapper(value.getValue().key()));
        var value = new TableColumn<GenerationApiClient.Field, String>("Valor");
        value.setCellValueFactory(cell -> new ReadOnlyStringWrapper(displayValue(cell.getValue())));
        var origin = new TableColumn<GenerationApiClient.Field, String>("Origen");
        origin.setCellValueFactory(cell -> new ReadOnlyStringWrapper(cell.getValue().origin()));
        var status = new TableColumn<GenerationApiClient.Field, String>("Estado");
        status.setCellValueFactory(cell -> new ReadOnlyStringWrapper((cell.getValue().required() ? "Obligatorio · " : "Opcional · ")
                + cell.getValue().status()));
        fields.getColumns().setAll(marker, value, origin, status);
        fields.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN);
        fields.getSelectionModel().selectedItemProperty().addListener((ignored, previous, selected) -> controls());
        document.valueProperty().addListener((ignored, previous, selected) -> {
            fields.getItems().setAll(selected == null ? List.of() : selected.fields());
            controls();
        });
    }

    private String displayValue(GenerationApiClient.Field field) {
        if (field.substitution() != null) {
            return field.substitution().proposedValue() + " (sustituye «" + field.presentationValue() + "»)";
        }
        return field.presentationValue() == null || field.presentationValue().isBlank() ? "—" : field.presentationValue();
    }

    private void configureHistory() {
        history.setCellFactory(view -> new ListCell<>() {
            @Override protected void updateItem(GenerationApiClient.Generation item, boolean empty) {
                super.updateItem(item, empty);
                setText(empty || item == null ? null : "#" + item.id() + " · " + item.state() + " · "
                        + item.documents().size() + " documento(s)");
            }
        });
        history.getSelectionModel().selectedItemProperty().addListener((ignored, previous, selected) -> select(selected));
    }

    private void configureActions() {
        prepare.getStyleClass().add("primary-button");
        confirm.getStyleClass().add("primary-button");
        prepare.setOnAction(event -> prepare());
        refresh.setOnAction(event -> reviewSourceChanges());
        substitute.setOnAction(event -> substitutionDialog());
        removeSubstitution.setOnAction(event -> removeSubstitution());
        preview.setOnAction(event -> preview());
        download.setOnAction(event -> {
            var selected = document.getValue();
            download(selected != null && !selected.finalized());
        });
        downloadZip.setOnAction(event -> downloadZip());
        confirm.setOnAction(event -> confirm());
    }

    private void loadOptions() {
        if (!mayDraft) {
            packageOptions.setDisable(true);
            message.setText("Tu rol solo puede consultar el historial disponible.");
            controls();
            return;
        }
        documents.options(workId).whenComplete((options, error) -> Platform.runLater(() -> {
            if (error != null) {
                message.setText(DocumentUi.cause(error).getMessage());
                return;
            }
            packageOptions.setItems(FXCollections.observableArrayList(options));
            if (options.isEmpty()) {
                message.setText("No hay paquetes listos para esta obra.");
            }
            controls();
        }));
    }

    private void loadHistory() {
        api.list(workId, 0).whenComplete((values, error) -> Platform.runLater(() -> {
            if (error != null) {
                message.setText(DocumentUi.cause(error).getMessage());
                return;
            }
            history.getItems().setAll(values);
            if (current != null) {
                history.getItems().stream().filter(value -> value.id().equals(current.id())).findFirst()
                        .ifPresent(value -> history.getSelectionModel().select(value));
            }
        }));
    }

    private void prepare() {
        var option = packageOptions.getValue();
        if (option == null) {
            message.setText("Selecciona un paquete antes de preparar el borrador.");
            return;
        }
        busy(true, "Resolviendo valores y fijando versiones…");
        api.start(workId, UUID.randomUUID(), option).whenComplete((value, error) -> Platform.runLater(() -> {
            busy(false, error == null ? "Borrador preparado. Revisa los valores antes de confirmar." : DocumentUi.cause(error).getMessage());
            if (error == null) {
                merge(value);
                history.getSelectionModel().select(current);
            }
        }));
    }

    private void select(GenerationApiClient.Generation generation) {
        current = generation;
        substitutions.clear();
        if (generation != null) {
            for (var generated : generation.documents()) {
                for (var replacement : generated.substitutions()) {
                    substitutions.put(key(generated.id(), replacement.key()),
                            new GenerationApiClient.SubstitutionInput(generated.id(), replacement.key(),
                                    replacement.proposedValue(), replacement.reason()));
                }
            }
        }
        document.getItems().setAll(generation == null ? List.of() : generation.documents());
        if (generation != null && !generation.documents().isEmpty()) {
            document.getSelectionModel().selectFirst();
        }
        controls();
    }

    private void substitutionDialog() {
        var target = document.getValue();
        var field = fields.getSelectionModel().getSelectedItem();
        if (target == null || field == null) {
            message.setText("Selecciona un documento y un campo para proponer una sustitución.");
            return;
        }
        var dialog = new Dialog<ButtonType>();
        dialog.initOwner(stage);
        dialog.setTitle("Proponer sustitución · " + field.key());
        var value = new TextField(field.substitution() == null ? field.presentationValue() : field.substitution().proposedValue());
        var reason = new TextArea(field.substitution() == null ? "" : field.substitution().reason());
        reason.setPrefRowCount(3);
        var error = new Label();
        error.setWrapText(true);
        dialog.getDialogPane().setContent(new VBox(8, new Label("Valor de origen: " + displaySource(field)),
                new Label("Valor propuesto (" + field.type() + ")"), value, new Label("Motivo"), reason, error));
        var save = new ButtonType("Guardar propuesta", ButtonBar.ButtonData.OK_DONE);
        dialog.getDialogPane().getButtonTypes().setAll(save, ButtonType.CANCEL);
        dialog.getDialogPane().lookupButton(save).addEventFilter(javafx.event.ActionEvent.ACTION, event -> {
            event.consume();
            if (value.getText().length() > 500 || reason.getText().isBlank() || reason.getText().length() > 500) {
                error.setText("Indica un valor de hasta 500 caracteres y un motivo.");
                return;
            }
            substitutions.put(key(target.id(), field.key()),
                    new GenerationApiClient.SubstitutionInput(target.id(), field.key(), value.getText(), reason.getText().trim()));
            dialog.close();
            saveReview(false);
        });
        DocumentUi.style(dialog);
        dialog.show();
    }

    private String displaySource(GenerationApiClient.Field field) {
        return field.presentationValue() == null || field.presentationValue().isBlank() ? "sin valor" : field.presentationValue();
    }

    private void removeSubstitution() {
        var target = document.getValue();
        var field = fields.getSelectionModel().getSelectedItem();
        if (target == null || field == null || field.substitution() == null) {
            message.setText("Selecciona un campo que tenga una sustitución.");
            return;
        }
        substitutions.remove(key(target.id(), field.key()));
        saveReview(false);
    }

    private void saveReview(boolean refreshSource) {
        if (current == null) {
            return;
        }
        busy(true, refreshSource ? "Actualizando valores desde el origen…" : "Guardando revisión…");
        api.review(workId, current, refreshSource, List.copyOf(substitutions.values())).whenComplete((value, error) -> Platform.runLater(() -> {
            busy(false, error == null ? "Borrador revisado." : DocumentUi.cause(error).getMessage());
            if (error == null) {
                merge(value);
                history.getSelectionModel().select(current);
            }
        }));
    }

    private void reviewSourceChanges() {
        if (current == null) {
            return;
        }
        busy(true, "Comparando con la información de origen…");
        api.sourceChanges(workId, current.id()).whenComplete((changes, error) -> Platform.runLater(() -> {
            busy(false, error == null ? "" : DocumentUi.cause(error).getMessage());
            if (error != null) {
                return;
            }
            if (!changes.stale()) {
                message.setText("Los valores de origen siguen vigentes.");
                return;
            }
            var detail = new StringBuilder("La información de origen cambió. Actualizar reemplaza la instantánea y exige revisar de nuevo:\n\n");
            for (var document : changes.documents()) {
                detail.append(document.templateName()).append('\n');
                for (var field : document.fields()) {
                    detail.append("• ").append(field.key()).append(": «").append(text(field.previousValue()))
                            .append("» → «").append(text(field.currentValue())).append("»\n");
                }
            }
            var confirmUpdate = new Alert(Alert.AlertType.CONFIRMATION, detail.toString(), ButtonType.OK, ButtonType.CANCEL);
            confirmUpdate.initOwner(stage);
            confirmUpdate.setHeaderText("Revisar cambios de origen");
            if (confirmUpdate.showAndWait().orElse(ButtonType.CANCEL) == ButtonType.OK) {
                saveReview(true);
            }
        }));
    }

    private static String text(String value) {
        return value == null || value.isBlank() ? "sin valor" : value;
    }

    private void preview() {
        var target = document.getValue();
        if (current == null || target == null) {
            return;
        }
        busy(true, "Preparando vista previa…");
        api.preview(workId, current.id(), target.id()).whenComplete((value, error) -> Platform.runLater(() -> {
            busy(false, error == null ? "" : DocumentUi.cause(error).getMessage());
            if (error == null) {
                showPreview(value);
            }
        }));
    }

    private void showPreview(GenerationApiClient.Preview pages) {
        var dialog = new Dialog<ButtonType>();
        dialog.initOwner(stage);
        dialog.setTitle("Vista previa interna · " + pages.pages().size() + " página(s)");
        var content = new VBox(16);
        for (var page : pages.pages()) {
            var image = new Image(new ByteArrayInputStream(Base64.getDecoder().decode(page.pngBase64())));
            var view = new ImageView(image);
            view.setPreserveRatio(true);
            view.setFitWidth(720);
            content.getChildren().add(view);
        }
        dialog.getDialogPane().setContent(new ScrollPane(content));
        dialog.getDialogPane().getButtonTypes().setAll(ButtonType.CLOSE);
        DocumentUi.style(dialog);
        dialog.show();
    }

    private void download(boolean draft) {
        var target = document.getValue();
        if (current == null || target == null) {
            return;
        }
        var chooser = new FileChooser();
        chooser.setTitle(draft ? "Guardar borrador DOCX" : "Guardar documento DOCX");
        chooser.setInitialFileName(draft ? target.templateName() + "-BORRADOR.docx" : target.outputName());
        chooser.getExtensionFilters().add(new FileChooser.ExtensionFilter("Documento Word", "*.docx"));
        var file = chooser.showSaveDialog(stage);
        if (file == null) {
            return;
        }
        busy(true, "Descargando documento…");
        api.download(workId, current.id(), target.id(), draft, file.toPath()).whenComplete((ignored, error) ->
                Platform.runLater(() -> busy(false, error == null ? "Documento guardado." : DocumentUi.cause(error).getMessage())));
    }

    private void downloadZip() {
        if (current == null) {
            return;
        }
        var ids = current.documents().stream().filter(GenerationApiClient.Document::finalized).map(GenerationApiClient.Document::id).toList();
        if (ids.isEmpty()) {
            message.setText("La elaboración no tiene salidas definitivas para descargar.");
            return;
        }
        var chooser = new FileChooser();
        chooser.setTitle("Guardar ZIP de documentos");
        chooser.setInitialFileName("generacion-" + current.id() + ".zip");
        chooser.getExtensionFilters().add(new FileChooser.ExtensionFilter("Archivo ZIP", "*.zip"));
        var file = chooser.showSaveDialog(stage);
        if (file == null) {
            return;
        }
        busy(true, "Preparando descarga completa…");
        api.downloadZip(workId, current.id(), ids, file.toPath()).whenComplete((ignored, error) ->
                Platform.runLater(() -> busy(false, error == null ? "ZIP guardado." : DocumentUi.cause(error).getMessage())));
    }

    private void confirm() {
        if (current == null) {
            return;
        }
        boolean hasSubstitutions = !substitutions.isEmpty();
        if (hasSubstitutions) {
            var answer = new Alert(Alert.AlertType.CONFIRMATION,
                    "Revisé cada sustitución, su valor de origen y su motivo. ¿Confirmar los documentos definitivos?",
                    ButtonType.OK, ButtonType.CANCEL);
            answer.initOwner(stage);
            if (answer.showAndWait().orElse(ButtonType.CANCEL) != ButtonType.OK) {
                return;
            }
        }
        busy(true, "Generando documentos definitivos…");
        api.confirm(workId, current, hasSubstitutions).whenComplete((value, error) -> Platform.runLater(() -> {
            busy(false, error == null ? "Generación finalizada. El historial conserva las salidas." : DocumentUi.cause(error).getMessage());
            if (error == null) {
                merge(value);
                history.getSelectionModel().select(current);
            }
        }));
    }

    private void merge(GenerationApiClient.Generation updated) {
        current = updated;
        int index = -1;
        for (int i = 0; i < history.getItems().size(); i++) {
            if (history.getItems().get(i).id().equals(updated.id())) {
                index = i;
                break;
            }
        }
        if (index >= 0) {
            history.getItems().set(index, updated);
        } else {
            history.getItems().add(0, updated);
        }
        select(updated);
    }

    private void controls() {
        boolean editable = current != null && ("DRAFT".equals(current.state()) || "ERROR".equals(current.state()));
        boolean selected = document.getValue() != null;
        prepare.setDisable(!mayDraft || packageOptions.getValue() == null);
        refresh.setDisable(!mayDraft || !editable);
        substitute.setDisable(!mayDraft || !editable || fields.getSelectionModel().getSelectedItem() == null);
        removeSubstitution.setDisable(!mayDraft || !editable || fields.getSelectionModel().getSelectedItem() == null
                || fields.getSelectionModel().getSelectedItem().substitution() == null);
        preview.setDisable(!selected);
        download.setText(selected && !document.getValue().finalized() ? "Descargar borrador DOCX" : "Descargar DOCX");
        download.setDisable(!mayDownload || !selected);
        downloadZip.setDisable(!mayDownload || current == null || !"FINALIZED".equals(current.state()));
        confirm.setDisable(!mayConfirm || !editable);
    }

    private void busy(boolean busy, String text) {
        packageOptions.setDisable(busy || !mayDraft);
        history.setDisable(busy);
        document.setDisable(busy);
        fields.setDisable(busy);
        if (text != null) {
            message.setText(text);
        }
        if (!busy) {
            controls();
        } else {
            prepare.setDisable(true); refresh.setDisable(true); substitute.setDisable(true); removeSubstitution.setDisable(true);
            preview.setDisable(true); download.setDisable(true); downloadZip.setDisable(true); confirm.setDisable(true);
        }
    }

    private static boolean can(ServerSession.SessionUser user, String permission) {
        return user != null && user.can(permission);
    }

    private static String key(long documentId, String marker) {
        return documentId + "\u0000" + marker;
    }
}
