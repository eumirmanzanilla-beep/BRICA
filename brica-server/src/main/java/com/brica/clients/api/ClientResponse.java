package com.brica.clients.api;

import java.util.List;

import com.brica.clients.application.ClientRevision;
import com.brica.clients.application.ClientView;
import com.brica.clients.domain.Client;

public record ClientResponse(
        Long id,
        String name,
        String legalRepresentative,
        String documentName,
        String revision,
        List<ContactResponse> contacts,
        long workCount,
        List<Long> linkedPackageIds,
        List<LinkedPackageResponse> linkedPackages
) {
    public record ContactResponse(Long id, String name, String phone, String email) { }

    public record LinkedPackageResponse(Long id, String name, boolean ready, int activeTemplateCount) { }

    public static ClientResponse from(Client client) {
        var contacts = client.getContacts() == null ? List.<ContactResponse>of()
                : client.getContacts().stream()
                        .map(c -> new ContactResponse(c.getId(), c.getName(), c.getPhone(), c.getEmail()))
                        .toList();
        return new ClientResponse(
                client.getId(),
                client.getName(),
                client.getLegalRepresentative(),
                client.getDocumentName(),
                ClientRevision.etag(client),
                contacts,
                0L,
                List.of(),
                List.of()
        );
    }

    public static ClientResponse from(ClientView view) {
        Client client = view.client();
        var contacts = client.getContacts() == null ? List.<ContactResponse>of()
                : client.getContacts().stream()
                        .map(c -> new ContactResponse(c.getId(), c.getName(), c.getPhone(), c.getEmail()))
                        .toList();
        var linked = view.linkedPackages().stream()
                .map(p -> new LinkedPackageResponse(p.id(), p.name(), p.ready(), p.activeTemplateCount()))
                .toList();
        return new ClientResponse(
                client.getId(),
                client.getName(),
                client.getLegalRepresentative(),
                client.getDocumentName(),
                ClientRevision.etag(client),
                contacts,
                view.workCount(),
                view.linkedPackageIds(),
                linked
        );
    }
}
