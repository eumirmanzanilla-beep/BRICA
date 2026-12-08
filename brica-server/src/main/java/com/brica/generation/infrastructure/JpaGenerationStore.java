package com.brica.generation.infrastructure;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import com.brica.generation.application.port.GenerationStore;
import com.brica.generation.domain.DocumentGeneration;
import com.brica.generation.domain.GeneratedDocument;
import com.brica.generation.domain.GenerationStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.stereotype.Repository;

@Repository
public class JpaGenerationStore implements GenerationStore {
    private final EntityManager entityManager;

    public JpaGenerationStore(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    @Override
    public void add(Object entity) {
        entityManager.persist(entity);
    }

    @Override
    public void flush() {
        entityManager.flush();
    }

    @Override
    public Optional<DocumentGeneration> byCreationKey(UUID creationKey, boolean lock) {
        var query = entityManager.createQuery("""
                select generation from DocumentGeneration generation
                where generation.creationKey = :creationKey
                """, DocumentGeneration.class).setParameter("creationKey", creationKey);
        if (lock) {
            query.setLockMode(LockModeType.PESSIMISTIC_WRITE);
        }
        return query.getResultStream().findFirst();
    }

    @Override
    public DocumentGeneration generation(Long id, boolean lock) {
        var generation = entityManager.find(DocumentGeneration.class, id,
                lock ? LockModeType.PESSIMISTIC_WRITE : LockModeType.NONE);
        if (generation == null || generation.getDeletedAt() != null) {
            throw new GenerationNotFoundException(id);
        }
        return generation;
    }

    @Override
    public List<GeneratedDocument> documents(Long generationId) {
        return entityManager.createQuery("""
                select document from GeneratedDocument document
                where document.generationId = :generationId
                order by document.id
                """, GeneratedDocument.class).setParameter("generationId", generationId).getResultList();
    }

    @Override
    public List<DocumentGeneration> listForWork(Long workId, int page, int size) {
        return entityManager.createQuery("""
                select generation from DocumentGeneration generation
                where generation.workId = :workId and generation.deletedAt is null
                order by generation.createdAt desc, generation.id desc
                """, DocumentGeneration.class).setParameter("workId", workId)
                .setFirstResult(page * size).setMaxResults(size).getResultList();
    }

    @Override
    public List<HistoryRow> listFinalizedHistory(int page, int size, boolean includeDeleted) {
        var jpql = new StringBuilder("""
                select g, w.name, w.deletedAt, p.name
                from DocumentGeneration g
                join Work w on w.id = g.workId
                left join DocumentPackage p on p.id = g.packageId
                where g.state = :finalized and g.deletedAt is null
                """);
        if (!includeDeleted) {
            jpql.append(" and w.deletedAt is null");
        }
        jpql.append(" order by g.confirmedAt desc, g.id desc");
        return entityManager.createQuery(jpql.toString(), Object[].class)
                .setParameter("finalized", GenerationStatus.FINALIZED)
                .setFirstResult(page * size)
                .setMaxResults(size)
                .getResultList()
                .stream()
                .map(row -> new HistoryRow(
                        (DocumentGeneration) row[0],
                        (String) row[1],
                        row[2] != null,
                        (String) row[3]))
                .toList();
    }

    @Override
    public long countFinalizedHistory(boolean includeDeleted) {
        var jpql = new StringBuilder("""
                select count(g)
                from DocumentGeneration g
                join Work w on w.id = g.workId
                where g.state = :finalized and g.deletedAt is null
                """);
        if (!includeDeleted) {
            jpql.append(" and w.deletedAt is null");
        }
        return entityManager.createQuery(jpql.toString(), Long.class)
                .setParameter("finalized", GenerationStatus.FINALIZED)
                .getSingleResult();
    }

    @Override
    public Map<Long, List<GeneratedDocument>> documentsForGenerations(Collection<Long> generationIds) {
        if (generationIds == null || generationIds.isEmpty()) {
            return Map.of();
        }
        var grouped = new LinkedHashMap<Long, List<GeneratedDocument>>();
        entityManager.createQuery("""
                select document from GeneratedDocument document
                where document.generationId in :generationIds
                order by document.generationId asc, document.id asc
                """, GeneratedDocument.class)
                .setParameter("generationIds", generationIds)
                .getResultList()
                .forEach(doc -> grouped.computeIfAbsent(doc.getGenerationId(), ignored -> new ArrayList<>()).add(doc));
        return grouped;
    }
}
