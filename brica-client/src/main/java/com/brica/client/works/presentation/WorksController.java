package com.brica.client.works.presentation;

import java.util.*;
import java.util.concurrent.CompletableFuture;
import com.brica.client.clients.api.ClientDto;
import com.brica.client.clients.api.ClientsApiClient;
import com.brica.client.config.ClientConfig;
import com.brica.client.core.http.ServerSession;
import com.brica.client.core.ui.UiPagination;
import com.brica.client.documents.api.DocumentDtos;
import com.brica.client.documents.api.DocumentsApiClient;
import com.brica.client.documents.presentation.ContextDocumentsWindow;
import com.brica.client.documents.presentation.DocumentContextAccess;
import com.brica.client.documents.presentation.DocumentUi;
import com.brica.client.extraction.presentation.ExtractionWindow;
import com.brica.client.generation.presentation.GenerationWindow;
import com.brica.client.works.api.WorkDto;
import com.brica.client.works.api.WorksApiClient;
import javafx.application.Platform;
import javafx.beans.property.ReadOnlyStringWrapper;
import javafx.collections.FXCollections;
import javafx.collections.ObservableList;
import javafx.fxml.FXML;
import javafx.scene.control.*;
import javafx.scene.layout.*;

public final class WorksController {
    private static final int PAGE_SIZE = 50;
    private final WorksApiClient api = new WorksApiClient(ClientConfig.serverBaseUri());
    private final ClientsApiClient clientsApi = new ClientsApiClient(ClientConfig.serverBaseUri());
    private final ObservableList<WorkDto> works = FXCollections.observableArrayList();
    private final ObservableList<ClientDto> clients = FXCollections.observableArrayList();
    private final Map<Integer, List<WorkDto>> cache = new HashMap<>();
    private CompletableFuture<List<DocumentDtos.Field>> fields;
    @FXML private TableView<WorkDto> worksTable;
    @FXML private TableColumn<WorkDto, String> nameColumn, clientColumn, descriptionColumn;
    @FXML private TableColumn<WorkDto, Void> actionsColumn;
    @FXML private Button newWorkButton, deleteWorkButton, refreshButton, previousPageButton, nextPageButton;
    @FXML private ToggleButton archivedWorksButton;
    @FXML private Label pageLabel, statusLabel;
    private int page;
    private long generation;
    private boolean busy, hasNext;

    @FXML private void initialize() {
        nameColumn.setCellValueFactory(c -> new ReadOnlyStringWrapper(c.getValue().name()));
        clientColumn.setCellValueFactory(c -> new ReadOnlyStringWrapper(clientName(c.getValue().clientId())));
        descriptionColumn.setCellValueFactory(c -> new ReadOnlyStringWrapper(c.getValue().description()));
        worksTable.setItems(works); worksTable.getSelectionModel().selectedItemProperty().addListener((o, a, b) -> buttons());
        worksTable.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN);
        actionsColumn.setCellFactory(column -> new TableCell<>() {
            private final Button edit = icon("edit", "Editar toda la información", () -> detail(getTableRow().getItem(), 0));
            private final Button capture = icon("capture", "Documentos, información y revisión", () -> detail(getTableRow().getItem(), 1));
            private final Button view = icon("view", "Ver información completa", () -> detail(getTableRow().getItem(), 2));
            private final Button documents = icon("documents", "Paquetes, plantillas y versiones", () -> {
                var value = getTableRow().getItem(); if (value != null) { ContextDocumentsWindow.showForWork(worksTable.getScene().getWindow(), value.id(), value.name()); }
            });
            private final Tooltip documentsTooltip = new Tooltip();
             private final Button extract = new Button("Extraer datos");
             private final Button generate = new Button("Generar documentos");
            {
                documents.setTooltip(documentsTooltip);
                 extract.setOnAction(e -> { var value=getTableRow().getItem(); if(value!=null) { com.brica.client.extraction.presentation.ExtractionWindow.show(worksTable.getScene().getWindow(),value.id(),value.name(),null); } });
                 generate.setOnAction(e -> { var value=getTableRow().getItem(); if(value!=null) { GenerationWindow.show(worksTable.getScene().getWindow(), value.id(), value.name()); } });
             }
             private final HBox box = new HBox(5, edit, capture, view, documents, extract, generate);
            { box.setAlignment(javafx.geometry.Pos.CENTER); }
            @Override protected void updateItem(Void value, boolean empty) {
                super.updateItem(value, empty); setGraphic(empty ? null : box);
                var work = getTableRow().getItem();
                boolean historical = work != null && work.deleted();
                edit.setDisable(historical || !can("WORKS_WRITE")); capture.setDisable(historical || !canUseAssistant());
                capture.setTooltip(new Tooltip(canUseAssistant()
                        ? "Documentos, información y revisión"
                        : "Requiere CLIENTS_READ, WORKS_READ y WORKS_WRITE."));
                boolean canConfigureDocuments = DocumentContextAccess.canConfigureForWork(ServerSession.shared(ClientConfig.serverBaseUri()).user());
                documents.setDisable(historical || !canConfigureDocuments);
                documentsTooltip.setText(canConfigureDocuments
                        ? "Paquetes, plantillas y versiones de esta obra"
                        : "Requiere WORKS_READ y DOCUMENT_CONFIG_ADMIN.");
                  extract.setDisable(historical || !can("WORKS_READ"));
                  generate.setDisable(!can("GENERATION_READ") || !can("WORKS_READ"));
            }
        });
        buttons(); load(0, false); loadClients(0);
    }
    private Button icon(String text, String tip, Runnable action) {
        var button = new Button(); button.setGraphic(WorkActionIcon.create(text)); button.setTooltip(new Tooltip(tip)); button.setAccessibleText(tip);
        button.getStyleClass().add("work-icon-button"); button.setOnAction(e -> action.run()); return button;
    }
    private boolean can(String permission) {
        var user = ServerSession.shared(ClientConfig.serverBaseUri()).user(); return user != null && user.can(permission);
    }
    private boolean canUseAssistant() {
        return WorkCreationAccess.canUseAssistant(ServerSession.shared(ClientConfig.serverBaseUri()).user());
    }
    private String clientName(Long id) { return clients.stream().filter(c -> c.id().equals(id)).map(ClientDto::name).findFirst().orElse("Cliente #" + id); }
    private void loadClients(int p) {
        if (!can("CLIENTS_READ")) { return; }
        clientsApi.list(p, 200).whenComplete((items, error) -> Platform.runLater(() -> {
            if (error != null) { statusLabel.setText(DocumentUi.cause(error).getMessage()); return; }
            if (p == 0) { clients.clear(); } clients.addAll(items); worksTable.refresh(); if (items.size() == 200) { loadClients(p + 1); }
        }));
    }
    private void load(int target, boolean force) {
        long epoch = ++generation; page = target;
        hasNext = cache.containsKey(target + 1) && !cache.get(target + 1).isEmpty();
        if (!force && cache.containsKey(target)) { display(cache.get(target)); }
        else { busy = true; buttons(); statusLabel.setText("Cargando obras…"); }
        api.list(target, PAGE_SIZE, archivedWorksButton.isSelected()).whenComplete((items, error) -> Platform.runLater(() -> {
            if (epoch != generation) { return; }
            busy = false;
            if (error != null) { statusLabel.setText(DocumentUi.cause(error).getMessage()); buttons(); return; }
            cache.put(target, items); display(items);
        }));
        api.list(target + 1, PAGE_SIZE, archivedWorksButton.isSelected()).whenComplete((items, error) -> Platform.runLater(() -> {
            if (epoch != generation || error != null) { return; }
            cache.put(target + 1, items); hasNext = !items.isEmpty(); buttons();
        }));
    }
    private void display(List<WorkDto> items) {
        works.setAll(items); busy = false; pageLabel.setText("Página " + (page + 1));
        statusLabel.setText(items.size() + (archivedWorksButton.isSelected() ? " obra(s) dada(s) de baja · solo lectura" : " obra(s)")); buttons();
    }
    private void buttons() {
        boolean historical = archivedWorksButton.isSelected();
        newWorkButton.setDisable(historical || !canUseAssistant());
        newWorkButton.setTooltip(new Tooltip(canUseAssistant()
                ? "Registrar una obra"
                : "Requiere CLIENTS_READ, WORKS_READ y WORKS_WRITE."));
        deleteWorkButton.setDisable(historical || busy || !can("WORKS_WRITE") || worksTable.getSelectionModel().getSelectedItem() == null);
        refreshButton.setDisable(busy); previousPageButton.setDisable(busy); nextPageButton.setDisable(busy);
        UiPagination.update(previousPageButton, nextPageButton, pageLabel, page, hasNext);
    }
    @FXML private void onRefresh() { fields = null; cache.clear(); load(page, true); loadClients(0); }
    @FXML private void onToggleArchived() { cache.clear(); load(0, true); }
    @FXML private void onPreviousPage() { if (page > 0) { load(page - 1, false); } }
    @FXML private void onNextPage() { if (hasNext) { load(page + 1, false); } }
    @FXML private void onNewWork() {
        if (!canUseAssistant()) {
            statusLabel.setText("Crear una obra requiere CLIENTS_READ, WORKS_READ y WORKS_WRITE.");
            return;
        }
        if (clients.isEmpty()) {
            statusLabel.setText("Carga los clientes vigentes antes de crear una obra.");
            loadClients(0);
            return;
        }
        if (fields == null) { fields = fields(0, new ArrayList<>()); }
        fields.whenComplete((definitions, failure) -> Platform.runLater(() -> {
            if (failure != null) {
                statusLabel.setText(DocumentUi.cause(failure).getMessage());
                return;
            }
            WorkCreationWizard.show(worksTable.getScene().getWindow(), api, List.copyOf(clients), definitions, statusLabel,
                    value -> {
                        cache.clear();
                        works.add(value.work());
                        worksTable.getSelectionModel().select(value.work());
                        worksTable.scrollTo(value.work());
                    });
        }));
    }
    private CompletableFuture<List<DocumentDtos.Field>> fields(int p, List<DocumentDtos.Field> result) {
        if (!can("DOCUMENT_CONFIG_ADMIN")) { return CompletableFuture.completedFuture(List.of()); }
        return new DocumentsApiClient(ClientConfig.serverBaseUri()).fields(p).thenCompose(items -> {
            result.addAll(items); return items.size() < 50 ? CompletableFuture.completedFuture(List.copyOf(result)) : fields(p + 1, result);
        });
    }
    private void detail(WorkDto work, int mode) {
        if (work == null) { return; }
        if (mode == 1 && !canUseAssistant()) {
            statusLabel.setText("Completar una obra requiere CLIENTS_READ, WORKS_READ y WORKS_WRITE.");
            return;
        }
        var loading = new Dialog<ButtonType>(); loading.initOwner(worksTable.getScene().getWindow()); loading.setTitle(work.name());
        loading.getDialogPane().setContent(new HBox(10, new ProgressIndicator(), new Label("Cargando información…")));
        loading.getDialogPane().getButtonTypes().add(ButtonType.CANCEL); DocumentUi.style(loading); loading.show();
        if (fields == null) { fields = fields(0, new ArrayList<>()); }
        api.getInformation(work.id()).thenCombine(fields, (versioned, definitions) -> {
            Platform.runLater(() -> {
                if (!loading.isShowing()) { return; } loading.close();
                if (mode == 1) { WorkCreationWizard.showExisting(worksTable.getScene().getWindow(), api, versioned, definitions, statusLabel, this::updated); }
                else { WorkDocumentInformationDialog.show(worksTable.getScene().getWindow(), versioned.information().work(), api,
                        new WorksApiClient.VersionedDocumentInformation(versioned.information().documentInformation(), versioned.etag()),
                        definitions, mode == 0 && can("WORKS_WRITE"), statusLabel, this::updated); }
            }); return null;
        }).exceptionally(error -> { Platform.runLater(() -> { loading.close(); statusLabel.setText(DocumentUi.cause(error).getMessage()); fields = null; }); return null; });
    }
    private void updated(WorksApiClient.CompleteInformation value) {
        cache.clear(); for (int i = 0; i < works.size(); i++) { if (works.get(i).id().equals(value.work().id())) { works.set(i, value.work()); return; } }
    }
    @FXML private void onDeleteWork() {
        var value = worksTable.getSelectionModel().getSelectedItem(); if (value == null) { return; }
        var confirm = new Alert(Alert.AlertType.CONFIRMATION, "¿Eliminar la obra «" + value.name() + "»? Se conservará su historial.", ButtonType.OK, ButtonType.CANCEL);
        confirm.initOwner(worksTable.getScene().getWindow());
        if (confirm.showAndWait().orElse(ButtonType.CANCEL) != ButtonType.OK) { return; }
        statusLabel.setText("Eliminando…"); busy = true; buttons();
        api.delete(value.id()).whenComplete((ignored, error) -> Platform.runLater(() -> {
            busy = false; buttons();
            if (error != null) { statusLabel.setText(DocumentUi.cause(error).getMessage()); return; }
            works.remove(value); cache.clear(); statusLabel.setText("Obra eliminada."); if (works.isEmpty() && page > 0) { load(page - 1, true); }
        }));
    }
}
