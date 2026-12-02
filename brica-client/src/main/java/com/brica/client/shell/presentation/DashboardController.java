package com.brica.client.shell.presentation;

import java.util.Objects;

import com.brica.client.config.ClientConfig;
import com.brica.client.documents.presentation.DocumentUi;
import com.brica.client.works.api.WorkDto;
import com.brica.client.works.api.WorksApiClient;
import javafx.application.Platform;
import javafx.beans.property.ReadOnlyStringWrapper;
import javafx.fxml.FXML;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.TableColumn;
import javafx.scene.control.TableView;

public class DashboardController {

    @FXML private Button openClientsButton;
    @FXML private Button openWorksButton;
    @FXML private Label dashboardWorksStatusLabel;
    @FXML private TableView<WorkDto> worksTable;
    @FXML private TableColumn<WorkDto, String> workIdColumn, workNameColumn, workLocationColumn, workStartDateColumn;

    private Runnable openClients;
    private Runnable openWorks;
    private boolean clientsReadable;
    private boolean worksReadable;

    public void configure(
            Runnable openClients,
            Runnable openWorks,
            boolean clientsReadable,
            boolean worksReadable) {

        this.openClients = Objects.requireNonNull(openClients);
        this.openWorks = Objects.requireNonNull(openWorks);
        this.clientsReadable = clientsReadable;
        this.worksReadable = worksReadable;
        openClientsButton.setDisable(!clientsReadable);
        openWorksButton.setDisable(!worksReadable);
        configureWorksTable();
    }

    @FXML
    private void onOpenClients() {
        if (clientsReadable) {
            openClients.run();
        }
    }

    @FXML
    private void onOpenWorks() {
        if (worksReadable) {
            openWorks.run();
        }
    }

    private void configureWorksTable() {
        workIdColumn.setCellValueFactory(value -> new ReadOnlyStringWrapper(String.valueOf(value.getValue().id())));
        workNameColumn.setCellValueFactory(value -> new ReadOnlyStringWrapper(value.getValue().name()));
        workLocationColumn.setCellValueFactory(value -> new ReadOnlyStringWrapper(value.getValue().location()));
        workStartDateColumn.setCellValueFactory(value -> new ReadOnlyStringWrapper(value.getValue().startDate()));
        if (!worksReadable) {
            dashboardWorksStatusLabel.setText("No tienes permiso para consultar obras.");
            return;
        }
        dashboardWorksStatusLabel.setText("Cargando obras…");
        new WorksApiClient(ClientConfig.serverBaseUri()).list(0, 10).whenComplete((items, failure) -> Platform.runLater(() -> {
            if (failure != null) {
                dashboardWorksStatusLabel.getStyleClass().add("feedback-error");
                dashboardWorksStatusLabel.setText("Error al consultar obras: " + DocumentUi.cause(failure).getMessage());
                return;
            }
            worksTable.getItems().setAll(items);
            dashboardWorksStatusLabel.setText(items.isEmpty() ? "No hay obras registradas." : items.size() + " obra(s) reciente(s).");
        }));
    }
}
