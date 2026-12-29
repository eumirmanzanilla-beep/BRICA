package com.brica.works.infrastructure;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

import com.brica.works.application.port.WorkStore;
import com.brica.works.domain.Work;
import com.brica.works.domain.WorkAttachment;
import jakarta.persistence.EntityManager;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

@Repository
public class JpaWorkStore implements WorkStore {

    private final WorkRepository repository;
    private final EntityManager entityManager;

    public JpaWorkStore(WorkRepository repository, EntityManager entityManager) {
        this.repository = repository;
        this.entityManager = entityManager;
    }

    @Override
    public Work save(Work work) {
        return repository.saveAndFlush(work);
    }

    @Override
    public Optional<Work> findById(Long id) {
        return repository.findByIdAndDeletedAtIsNull(id);
    }

    @Override
    public List<Work> list(int page, int size) {
        return page(page, size, false);
    }

    @Override
    public List<Work> listDeleted(int page, int size) {
        return page(page, size, true);
    }

    private List<Work> page(int page, int size, boolean deleted) {
        var pageable = PageRequest.of(
                page,
                size,
                Sort.by("id")
        );

        return (deleted ? repository.findAllByDeletedAtIsNotNull(pageable) : repository.findAllByDeletedAtIsNull(pageable))
                .getContent();
    }

    @Override
    public Optional<Work> findForUpdate(Long id) {
        return repository.findForUpdate(id);
    }

    @Override
    public List<Work> search(int page, int size, String q, Long clientId, boolean deleted) {
        String pattern = containsPattern(q);
        Long numericId = positiveNumericId(q);
        var jpql = new StringBuilder("SELECT w FROM Work w JOIN FETCH w.client WHERE ")
                .append(deleted ? "w.deletedAt IS NOT NULL" : "w.deletedAt IS NULL");
        if (clientId != null) {
            jpql.append(" AND w.client.id = :clientId");
        }
        if (pattern != null) {
            jpql.append(" AND (LOWER(w.name) LIKE :pattern ESCAPE '!' OR LOWER(w.client.name) LIKE :pattern ESCAPE '!'");
            if (numericId != null) {
                jpql.append(" OR w.id = :numericId");
            }
            jpql.append(")");
        }
        jpql.append(" ORDER BY w.id ASC");
        var query = entityManager.createQuery(jpql.toString(), Work.class);
        if (clientId != null) {
            query.setParameter("clientId", clientId);
        }
        if (pattern != null) {
            query.setParameter("pattern", pattern);
            if (numericId != null) {
                query.setParameter("numericId", numericId);
            }
        }
        return query.setFirstResult(page * size).setMaxResults(size).getResultList();
    }

    @Override
    public long count(String q, Long clientId, boolean deleted) {
        String pattern = containsPattern(q);
        Long numericId = positiveNumericId(q);
        var jpql = new StringBuilder("SELECT COUNT(w) FROM Work w WHERE ")
                .append(deleted ? "w.deletedAt IS NOT NULL" : "w.deletedAt IS NULL");
        if (clientId != null) {
            jpql.append(" AND w.client.id = :clientId");
        }
        if (pattern != null) {
            jpql.append(" AND (LOWER(w.name) LIKE :pattern ESCAPE '!' OR LOWER(w.client.name) LIKE :pattern ESCAPE '!'");
            if (numericId != null) {
                jpql.append(" OR w.id = :numericId");
            }
            jpql.append(")");
        }
        var query = entityManager.createQuery(jpql.toString(), Long.class);
        if (clientId != null) {
            query.setParameter("clientId", clientId);
        }
        if (pattern != null) {
            query.setParameter("pattern", pattern);
            if (numericId != null) {
                query.setParameter("numericId", numericId);
            }
        }
        return query.getSingleResult();
    }

    @Override
    public Set<Long> workIdsWithActiveDocuments(Collection<Long> workIds) {
        if (workIds == null || workIds.isEmpty()) {
            return Set.of();
        }
        return new HashSet<>(entityManager.createQuery("""
                SELECT DISTINCT a.workId
                FROM WorkAttachment a
                WHERE a.workId IN :workIds
                  AND a.deletedAt IS NULL
                  AND a.kind IN :kinds
                """, Long.class)
                .setParameter("workIds", workIds)
                .setParameter("kinds", List.of(WorkAttachment.Kind.CONTRACT, WorkAttachment.Kind.BASE_BUDGET))
                .getResultList());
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

    private static Long positiveNumericId(String query) {
        if (query == null) {
            return null;
        }
        String trimmed = query.trim();
        if (trimmed.isEmpty() || !trimmed.chars().allMatch(Character::isDigit)) {
            return null;
        }
        try {
            long parsed = Long.parseLong(trimmed);
            return parsed > 0 ? parsed : null;
        } catch (NumberFormatException ignored) {
            return null;
        }
    }
}
