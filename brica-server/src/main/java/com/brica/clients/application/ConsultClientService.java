package com.brica.clients.application;

import java.util.List;

import com.brica.clients.application.port.ClientStore;
import com.brica.clients.domain.Client;
import com.brica.server.shared.validation.domain.InputRules;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("@accessPolicy.hasPermission('CLIENTS_READ')")
public class ConsultClientService {

    private final ClientStore clientStore;

    public ConsultClientService(ClientStore clientStore) {
        this.clientStore = clientStore;
    }

    @Transactional(readOnly = true)
    public Client get(Long id) {

        InputRules.positiveId("id", id);

        return clientStore.findById(id)
                .orElseThrow(
                        () -> new ClientNotFoundException(id)
                );
    }

    @Transactional(readOnly = true)
    public ClientView getView(Long id) {
        Client client = get(id);
        List<Long> ids = List.of(client.getId());
        long workCount = clientStore.activeWorkCounts(ids).getOrDefault(client.getId(), 0L);
        var linked = clientStore.linkedPackages(ids).getOrDefault(client.getId(), List.of());
        var linkedIds = linked.stream().map(ClientView.LinkedPackageSummary::id).toList();
        return new ClientView(client, workCount, linkedIds, linked);
    }
}
