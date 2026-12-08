package com.brica.clients.application;

import java.util.List;
import java.util.Objects;

import com.brica.clients.application.port.ClientStore;
import com.brica.clients.domain.Client;
import com.brica.clients.domain.ClientContact;
import com.brica.server.shared.validation.domain.InputRules;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.parameters.P;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("@accessPolicy.hasPermission('CLIENTS_WRITE')")
public class UpdateClientService {

    private final ClientStore clientStore;

    public UpdateClientService(ClientStore clientStore) {
        this.clientStore = clientStore;
    }

    @Transactional
    public Client update(
            Long id,
            String expectedEtag,
            String name,
            String legalRepresentative) {

        InputRules.positiveId("id", id);

        Client client = clientStore.findForUpdate(id)
                .orElseThrow(
                        () -> new ClientNotFoundException(id)
                );

        ClientRevision.check(client, expectedEtag);
        client.updateDetails(name, legalRepresentative);

        return clientStore.save(client);
    }

    @Transactional
    @PreAuthorize("@accessPolicy.hasPermission('CLIENTS_WRITE') "
            + "and (#linkedPackageIds == null or @accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN'))")
    public ClientView update(
            Long id,
            String expectedEtag,
            String name,
            String legalRepresentative,
            String documentName,
            List<ClientView.ContactInput> contacts,
            @P("linkedPackageIds") List<Long> linkedPackageIds) {
        InputRules.positiveId("id", id);
        var normalizedContacts = ClientView.validateContacts(contacts);
        Client client = clientStore.findForUpdate(id)
                .orElseThrow(() -> new ClientNotFoundException(id));
        ClientRevision.check(client, expectedEtag);

        String beforeSignature = contactsSignature(client.getContacts());
        client.updateDetails(name, legalRepresentative);
        if (documentName != null) {
            client.changeDocumentName(documentName);
        }
        if (normalizedContacts != null) {
            ClientView.applyContacts(client, normalizedContacts);
        }
        String afterSignature = contactsSignature(client.getContacts());
        if (!Objects.equals(beforeSignature, afterSignature)) {
            clientStore.forceVersionIncrement(client);
        }
        Client saved = clientStore.save(client);
        if (linkedPackageIds != null) {
            clientStore.syncLinkedPackages(saved.getId(), linkedPackageIds);
        }
        return enrichedView(saved);
    }

    @Transactional
    public Client updateDocumentName(Long id, String expectedEtag, String value) {
        InputRules.positiveId("id", id);
        var client = clientStore.findForUpdate(id).orElseThrow(() -> new ClientNotFoundException(id));
        ClientRevision.check(client, expectedEtag);
        client.changeDocumentName(value);
        return clientStore.save(client);
    }

    @Transactional
    public ClientView updateDocumentNameView(Long id, String expectedEtag, String value) {
        return enrichedView(updateDocumentName(id, expectedEtag, value));
    }

    private ClientView enrichedView(Client client) {
        List<Long> ids = List.of(client.getId());
        long workCount = clientStore.activeWorkCounts(ids).getOrDefault(client.getId(), 0L);
        var linked = clientStore.linkedPackages(ids).getOrDefault(client.getId(), List.of());
        var linkedIds = linked.stream().map(ClientView.LinkedPackageSummary::id).toList();
        return new ClientView(client, workCount, linkedIds, linked);
    }

    private static String contactsSignature(List<ClientContact> contacts) {
        if (contacts == null || contacts.isEmpty()) {
            return "";
        }
        var text = new StringBuilder();
        for (var contact : contacts) {
            text.append(contact.getId()).append('|')
                    .append(contact.getName()).append('|')
                    .append(contact.getPhone()).append('|')
                    .append(contact.getEmail()).append('\n');
        }
        return text.toString();
    }
}
