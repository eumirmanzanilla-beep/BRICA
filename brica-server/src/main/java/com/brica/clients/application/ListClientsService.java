package com.brica.clients.application;

import java.util.List;
import java.util.Map;

import com.brica.clients.application.port.ClientStore;
import com.brica.clients.domain.Client;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("@accessPolicy.hasPermission('CLIENTS_READ')")
public class ListClientsService {

    private final ClientStore clientRepository;

    public ListClientsService(ClientStore clientRepository) {
        this.clientRepository = clientRepository;
    }

    @Transactional(readOnly = true)
    public List<Client> listClients() {
        return listClients(0, 50);
    }

    @Transactional(readOnly = true)
    public List<Client> listClients(int page, int size) {
        validatePagination(page, size);
        return clientRepository.list(page, size);
    }

    @Transactional(readOnly = true)
    public ClientView.ClientPage search(int page, int size, String q) {
        validatePagination(page, size);
        List<Client> clients = clientRepository.search(page, size, q);
        long total = clientRepository.count(q);
        if (clients.isEmpty()) {
            return new ClientView.ClientPage(List.of(), total);
        }
        List<Long> ids = clients.stream().map(Client::getId).toList();
        Map<Long, Long> workCounts = clientRepository.activeWorkCounts(ids);
        Map<Long, List<ClientView.LinkedPackageSummary>> packages = clientRepository.linkedPackages(ids);
        List<ClientView> items = clients.stream().map(c -> {
            var linked = packages.getOrDefault(c.getId(), List.of());
            var linkedIds = linked.stream().map(ClientView.LinkedPackageSummary::id).toList();
            return new ClientView(c, workCounts.getOrDefault(c.getId(), 0L), linkedIds, linked);
        }).toList();
        return new ClientView.ClientPage(items, total);
    }

    private static void validatePagination(int page, int size) {
        if (page < 0 || size < 1 || size > 200) {
            throw new com.brica.server.shared.validation.domain.InvalidDataException(
                    Map.of("pagination", "Usa page >= 0 y size entre 1 y 200."));
        }
    }
}
