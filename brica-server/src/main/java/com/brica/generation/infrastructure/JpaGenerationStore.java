package com.brica.generation.infrastructure;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.brica.generation.application.port.GenerationStore;
import com.brica.generation.domain.DocumentGeneration;
import com.brica.generation.domain.GeneratedDocument;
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
}
