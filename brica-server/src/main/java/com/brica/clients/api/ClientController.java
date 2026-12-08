package com.brica.clients.api;

import java.util.List;

import com.brica.clients.application.ClientView;
import com.brica.clients.application.ConsultClientService;
import com.brica.clients.application.DeleteClientService;
import com.brica.clients.application.ListClientsService;
import com.brica.clients.application.RegisterClientService;
import com.brica.clients.application.UpdateClientService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/clients")
public class ClientController {

    private final RegisterClientService registerClientService;
    private final ListClientsService listClientsService;
    private final ConsultClientService consultClientService;
    private final UpdateClientService updateClientService;
    private final DeleteClientService deleteClientService;

    public ClientController(
            RegisterClientService registerClientService,
            ListClientsService listClientsService,
            ConsultClientService consultClientService,
            UpdateClientService updateClientService,
            DeleteClientService deleteClientService) {

        this.registerClientService = registerClientService;
        this.listClientsService = listClientsService;
        this.consultClientService = consultClientService;
        this.updateClientService = updateClientService;
        this.deleteClientService = deleteClientService;
    }

    @GetMapping
    public ResponseEntity<List<ClientResponse>> listClients(
            @RequestParam(value = "page", required = false) Integer page,
            @RequestParam(value = "size", required = false) Integer size,
            @RequestParam(value = "q", required = false) String q) {

        int resolvedPage = page == null ? 0 : page;
        int resolvedSize = size == null ? 50 : size;
        var result = listClientsService.search(resolvedPage, resolvedSize, q);
        var body = result.items().stream().map(ClientResponse::from).toList();
        return ResponseEntity.ok()
                .header("X-Total-Count", Long.toString(result.total()))
                .body(body);
    }

    @GetMapping("/{id}")
    public ResponseEntity<ClientResponse> getClient(@PathVariable("id") Long id) {
        var view = consultClientService.getView(id);
        var body = ClientResponse.from(view);
        return ResponseEntity.ok().eTag(body.revision()).body(body);
    }

    @PostMapping
    public ResponseEntity<ClientResponse> registerClient(@Valid @RequestBody RegisterClientRequest request) {
        var view = registerClientService.register(
                request.name(),
                request.legalRepresentative(),
                request.documentName(),
                toContactInputs(request.contacts()),
                request.linkedPackageIds()
        );
        var body = ClientResponse.from(view);
        return ResponseEntity.status(HttpStatus.CREATED).eTag(body.revision()).body(body);
    }

    @PutMapping("/{id}")
    public ResponseEntity<ClientResponse> updateClient(
            @PathVariable("id") Long id,
            @RequestHeader(value = "If-Match", required = false) String expected,
            @Valid @RequestBody UpdateClientRequest request) {
        var view = updateClientService.update(
                id,
                expected,
                request.name(),
                request.legalRepresentative(),
                request.documentName(),
                toContactInputs(request.contacts()),
                request.linkedPackageIds()
        );
        var body = ClientResponse.from(view);
        return ResponseEntity.ok().eTag(body.revision()).body(body);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteClient(
            @PathVariable("id") Long id,
            @RequestHeader(value = "If-Match", required = false) String expected) {

        deleteClientService.delete(id, expected);
    }

    public record DocumentNameRequest(@com.fasterxml.jackson.annotation.JsonProperty(required = true) String documentName) { }

    @PutMapping("/{id}/document-name")
    public ResponseEntity<ClientResponse> documentName(@PathVariable("id") Long id,
            @RequestHeader(value = "If-Match", required = false) String expected,
            @RequestBody DocumentNameRequest request) {
        var body = ClientResponse.from(updateClientService.updateDocumentNameView(id, expected, request.documentName()));
        return ResponseEntity.ok().eTag(body.revision()).body(body);
    }

    private static List<ClientView.ContactInput> toContactInputs(List<ClientContactRequest> requests) {
        if (requests == null) {
            return null;
        }
        return requests.stream()
                .map(c -> c == null ? null : new ClientView.ContactInput(c.id(), c.name(), c.phone(), c.email()))
                .toList();
    }
}
