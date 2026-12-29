package com.brica.clients.application.port;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import com.brica.clients.application.ClientView;
import com.brica.clients.domain.Client;

public interface ClientStore {
    Client save(Client entity);
    Optional<Client> findById(Long id);
    List<Client> list(int page, int size);
    Optional<Client> findForUpdate(Long id);
    List<Client> search(int page, int size, String q);
    long count(String q);
    Map<Long, Long> activeWorkCounts(Collection<Long> clientIds);
    Map<Long, List<ClientView.LinkedPackageSummary>> linkedPackages(Collection<Long> clientIds);
    void syncLinkedPackages(Long clientId, List<Long> packageIds);
    void forceVersionIncrement(Client client);
}
