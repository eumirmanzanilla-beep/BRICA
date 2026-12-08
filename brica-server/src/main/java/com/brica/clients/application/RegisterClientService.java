package com.brica.clients.application;

import java.util.List;

import com.brica.clients.application.port.ClientStore;
import com.brica.clients.domain.Client;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.parameters.P;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("@accessPolicy.hasPermission('CLIENTS_WRITE')")
public class RegisterClientService {
    private final ClientStore clientRepository;

    public RegisterClientService(ClientStore clientRepository) {
        this.clientRepository = clientRepository;
    }

    @Transactional
    public Client registerClient(
            String name,
            String legalRepresentative) {
        Client client = new Client(name, legalRepresentative);
        return clientRepository.save(client);
    }

    @Transactional
    @PreAuthorize("@accessPolicy.hasPermission('CLIENTS_WRITE') "
            + "and (#linkedPackageIds == null or @accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN'))")
    public ClientView register(
            String name,
            String legalRepresentative,
            String documentName,
            List<ClientView.ContactInput> contacts,
            @P("linkedPackageIds") List<Long> linkedPackageIds) {
        var normalizedContacts = ClientView.validateContacts(contacts);
        Client client = new Client(name, legalRepresentative);
        if (documentName != null) {
            client.changeDocumentName(documentName);
        }
        ClientView.applyContacts(client, normalizedContacts);
        Client saved = clientRepository.save(client);
        if (linkedPackageIds != null) {
            clientRepository.syncLinkedPackages(saved.getId(), linkedPackageIds);
        }
        List<Long> ids = List.of(saved.getId());
        var linked = clientRepository.linkedPackages(ids).getOrDefault(saved.getId(), List.of());
        var linkedIds = linked.stream().map(ClientView.LinkedPackageSummary::id).toList();
        return new ClientView(saved, 0L, linkedIds, linked);
    }
}
