
package com.brica.clients.infrastructure;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import com.brica.clients.application.ClientView;
import com.brica.clients.application.port.ClientStore;
import com.brica.clients.domain.Client;
import com.brica.documents.application.DocumentException;
import com.brica.documents.domain.DocumentPackage;
import com.brica.documents.domain.DocumentTemplate;
import com.brica.server.shared.validation.domain.InputRules;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

@Repository
public class JpaClientStore implements ClientStore {

    private final ClientRepository repository;
    private final EntityManager entityManager;

    public JpaClientStore(ClientRepository repository, EntityManager entityManager) {
        this.repository = repository;
        this.entityManager = entityManager;
    }

    @Override
    public Client save(Client client) {
        return initializeContacts(repository.saveAndFlush(client));
    }

    @Override
    public Optional<Client> findById(Long id) {
        return repository.findByIdAndDeletedAtIsNull(id).map(this::initializeContacts);
    }

    @Override
    public Optional<Client> findForUpdate(Long id) {
        return repository.findForUpdate(id).map(this::initializeContacts);
    }

    @Override
    public List<Client> list(int page, int size) {
        var pageable = PageRequest.of(
                page,
                size,
                Sort.by("id")
        );

        var clients = repository
                .findAllByDeletedAtIsNull(pageable)
                .getContent();
        clients.forEach(this::initializeContacts);
        return clients;
    }

    @Override
    public List<Client> search(int page, int size, String q) {
        String pattern = containsPattern(q);
        String jpql = pattern == null
                ? "SELECT c FROM Client c WHERE c.deletedAt IS NULL ORDER BY c.id ASC"
                : "SELECT c FROM Client c WHERE c.deletedAt IS NULL "
                        + "AND (LOWER(c.name) LIKE :pattern ESCAPE '!' "
                        + "OR LOWER(c.legalRepresentative) LIKE :pattern ESCAPE '!') "
                        + "ORDER BY c.id ASC";
        var query = entityManager.createQuery(jpql, Client.class);
        if (pattern != null) {
            query.setParameter("pattern", pattern);
        }
        var clients = query.setFirstResult(page * size).setMaxResults(size).getResultList();
        clients.forEach(this::initializeContacts);
        return clients;
    }

    @Override
    public long count(String q) {
        String pattern = containsPattern(q);
        String jpql = pattern == null
                ? "SELECT COUNT(c) FROM Client c WHERE c.deletedAt IS NULL"
                : "SELECT COUNT(c) FROM Client c WHERE c.deletedAt IS NULL "
                        + "AND (LOWER(c.name) LIKE :pattern ESCAPE '!' "
                        + "OR LOWER(c.legalRepresentative) LIKE :pattern ESCAPE '!')";
        var query = entityManager.createQuery(jpql, Long.class);
        if (pattern != null) {
            query.setParameter("pattern", pattern);
        }
        return query.getSingleResult();
    }

    @Override
    public Map<Long, Long> activeWorkCounts(Collection<Long> clientIds) {
        if (clientIds == null || clientIds.isEmpty()) {
            return Map.of();
        }
        var result = new LinkedHashMap<Long, Long>();
        entityManager.createQuery("""
                SELECT w.client.id, COUNT(w)
                FROM Work w
                WHERE w.deletedAt IS NULL AND w.client.id IN :clientIds
                GROUP BY w.client.id
                """, Object[].class)
                .setParameter("clientIds", clientIds)
                .getResultList()
                .forEach(row -> result.put((Long) row[0], (Long) row[1]));
        return result;
    }

    @Override
    public Map<Long, List<ClientView.LinkedPackageSummary>> linkedPackages(Collection<Long> clientIds) {
        if (clientIds == null || clientIds.isEmpty()) {
            return Map.of();
        }
        var packageRows = entityManager.createQuery("""
                SELECT cid, p.id, p.name, p.ready
                FROM DocumentPackage p
                JOIN p.linkedClientIds cid
                WHERE cid IN :clientIds
                  AND p.deletedAt IS NULL
                  AND p.workId IS NULL
                ORDER BY p.pinned DESC, p.name ASC, p.id ASC
                """, Object[].class)
                .setParameter("clientIds", clientIds)
                .getResultList();
        if (packageRows.isEmpty()) {
            return Map.of();
        }
        var pkgIds = new LinkedHashSet<Long>();
        for (Object[] row : packageRows) {
            pkgIds.add((Long) row[1]);
        }
        var activeTemplateCounts = new LinkedHashMap<Long, Integer>();
        entityManager.createQuery("""
                SELECT p.id, COUNT(t.id)
                FROM DocumentPackage p
                JOIN p.templateIds tid
                JOIN DocumentTemplate t ON t.id = tid
                WHERE p.id IN :pkgIds AND t.deletedAt IS NULL
                GROUP BY p.id
                """, Object[].class)
                .setParameter("pkgIds", pkgIds)
                .getResultList()
                .forEach(row -> activeTemplateCounts.put((Long) row[0], ((Long) row[1]).intValue()));

        var byClient = new LinkedHashMap<Long, List<ClientView.LinkedPackageSummary>>();
        for (Object[] row : packageRows) {
            Long clientId = (Long) row[0];
            Long pkgId = (Long) row[1];
            String name = (String) row[2];
            boolean ready = Boolean.TRUE.equals(row[3]);
            int templateCount = activeTemplateCounts.getOrDefault(pkgId, 0);
            byClient.computeIfAbsent(clientId, ignored -> new java.util.ArrayList<>())
                    .add(new ClientView.LinkedPackageSummary(pkgId, name, ready, templateCount));
        }
        return byClient;
    }

    @Override
    public void syncLinkedPackages(Long clientId, List<Long> packageIds) {
        if (packageIds == null) {
            return;
        }
        Set<Long> targetIds = new LinkedHashSet<>();
        for (Long packageId : packageIds) {
            InputRules.positiveId("linkedPackageIds", packageId);
            targetIds.add(packageId);
        }
        List<Long> currentIds = entityManager.createQuery("""
                SELECT p.id
                FROM DocumentPackage p
                JOIN p.linkedClientIds cid
                WHERE cid = :clientId AND p.deletedAt IS NULL AND p.workId IS NULL
                ORDER BY p.id ASC
                """, Long.class)
                .setParameter("clientId", clientId)
                .getResultList();

        var allIds = new LinkedHashSet<Long>();
        allIds.addAll(currentIds);
        allIds.addAll(targetIds);
        List<Long> sortedIds = allIds.stream().sorted().toList();
        for (Long pkgId : sortedIds) {
            var pkg = entityManager.find(DocumentPackage.class, pkgId, LockModeType.PESSIMISTIC_WRITE);
            if (targetIds.contains(pkgId)) {
                if (pkg == null || pkg.getDeletedAt() != null) {
                    throw new DocumentException(404, "DOCUMENT_RESOURCE_NOT_FOUND", "No existe el paquete documental solicitado.");
                }
                if (pkg.getWorkId() != null) {
                    throw new DocumentException(409, "PACKAGE_WORK_SCOPED",
                            "Un paquete específico de obra no puede enlazarse a múltiples clientes.");
                }
            }
            if (pkg == null || pkg.getDeletedAt() != null || pkg.getWorkId() != null) {
                continue;
            }
            pkg.getLinkedClientIds().size();
            var nextClients = new LinkedHashSet<>(pkg.getLinkedClientIds());
            if (targetIds.contains(pkgId)) {
                nextClients.add(clientId);
            } else {
                nextClients.remove(clientId);
            }
            if (!pkg.getTemplateIds().isEmpty()) {
                List<DocumentTemplate> pkgTemplates = entityManager.createQuery("""
                        SELECT t FROM DocumentTemplate t WHERE t.id IN :ids
                        """, DocumentTemplate.class)
                        .setParameter("ids", pkg.getTemplateIds())
                        .getResultList();
                for (DocumentTemplate t : pkgTemplates) {
                    if (t.getDeletedAt() == null && t.getClientId() != null
                            && (!nextClients.contains(t.getClientId()) || nextClients.size() > 1)) {
                        throw new DocumentException(409, "TEMPLATE_SCOPE_MISMATCH",
                                "La plantilla pertenece exclusivamente a otro cliente.");
                    }
                }
            }
            pkg.replaceLinkedClients(nextClients);
            Long legacyClient = (pkg.getClientId() != null && nextClients.contains(pkg.getClientId()))
                    ? pkg.getClientId()
                    : nextClients.stream().min(Long::compareTo).orElse(null);
            pkg.syncLegacyClientId(legacyClient);
        }
        entityManager.flush();
    }

    @Override
    public void forceVersionIncrement(Client client) {
        if (client != null && client.getId() != null) {
            entityManager.lock(client, LockModeType.OPTIMISTIC_FORCE_INCREMENT);
        }
    }

    private Client initializeContacts(Client client) {
        client.getContacts().size();
        return client;
    }

    private static String containsPattern(String query) {
        if (query == null) {
            return null;
        }
        String trimmed = query.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        String escaped = trimmed.toLowerCase(Locale.ROOT)
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_");
        return "%" + escaped + "%";
    }
}
