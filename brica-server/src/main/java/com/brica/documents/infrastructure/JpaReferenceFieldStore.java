package com.brica.documents.infrastructure;

import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

import com.brica.documents.application.DuplicateReferenceKeyException;
import com.brica.documents.application.port.ReferenceFieldStore;
import com.brica.documents.domain.ReferenceField;
import jakarta.persistence.EntityManager;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

@Repository
public class JpaReferenceFieldStore implements ReferenceFieldStore {
    private final ReferenceFieldRepository repository;
    private final EntityManager entityManager;

    public JpaReferenceFieldStore(ReferenceFieldRepository repository, EntityManager entityManager) {
        this.repository = repository;
        this.entityManager = entityManager;
    }

    @Override
    public ReferenceField save(ReferenceField field) {
        try {
            return repository.saveAndFlush(field);
        } catch (DataIntegrityViolationException exception) {
            for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
                if (cause instanceof ConstraintViolationException violation
                        && "uq_reference_fields_key".equals(violation.getConstraintName())) {
                    throw new DuplicateReferenceKeyException(field.getKey());
                }
            }
            throw exception;
        }
    }

    @Override
    public boolean existsByKey(String key) {
        return repository.existsByKey(key);
    }

    @Override
    public Optional<ReferenceField> findById(Long id) {
        return repository.findById(id);
    }

    @Override
    public List<ReferenceField> findAllById(Collection<Long> ids) {
        return repository.findAllById(ids);
    }

    @Override
    public List<ReferenceField> findAllByKey(Collection<String> keys) {
        return keys.isEmpty() ? List.of() : repository.findByKeyIn(keys);
    }

    @Override
    public List<ReferenceField> list(int page, int size) {
        return repository.findAll(PageRequest.of(page, size, Sort.by("id"))).getContent();
    }

    @Override
    public List<ReferenceField> search(int page, int size, String q) {
        String pattern = containsPattern(q);
        var jpql = new StringBuilder("SELECT f FROM ReferenceField f ");
        if (pattern != null) {
            jpql.append("WHERE CONCAT('{{', LOWER(f.key), '}}') LIKE :pattern ESCAPE '!' "
                    + "OR LOWER(f.visibleName) LIKE :pattern ESCAPE '!' "
                    + "OR (f.description IS NOT NULL AND LOWER(f.description) LIKE :pattern ESCAPE '!') ");
        }
        jpql.append("ORDER BY f.id ASC");
        var query = entityManager.createQuery(jpql.toString(), ReferenceField.class);
        if (pattern != null) {
            query.setParameter("pattern", pattern);
        }
        return query.setFirstResult(page * size).setMaxResults(size).getResultList();
    }

    @Override
    public long count(String q) {
        String pattern = containsPattern(q);
        var jpql = new StringBuilder("SELECT COUNT(f) FROM ReferenceField f ");
        if (pattern != null) {
            jpql.append("WHERE CONCAT('{{', LOWER(f.key), '}}') LIKE :pattern ESCAPE '!' "
                    + "OR LOWER(f.visibleName) LIKE :pattern ESCAPE '!' "
                    + "OR (f.description IS NOT NULL AND LOWER(f.description) LIKE :pattern ESCAPE '!')");
        }
        var query = entityManager.createQuery(jpql.toString(), Long.class);
        if (pattern != null) {
            query.setParameter("pattern", pattern);
        }
        return query.getSingleResult();
    }

    private static String containsPattern(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        String normalized = q.trim().toLowerCase(Locale.ROOT);
        String escaped = normalized.replace("!", "!!").replace("%", "!%").replace("_", "!_");
        return "%" + escaped + "%";
    }

    @Override
    public void delete(Long id) {
        try {
            repository.deleteById(id);
            repository.flush();
        } catch (DataIntegrityViolationException exception) {
            for (Throwable cause = exception; cause != null; cause = cause.getCause()) {
                if (cause instanceof ConstraintViolationException violation
                        && "template_version_fields_field_id_fkey".equals(violation.getConstraintName())) {
                    throw new com.brica.documents.domain.DocumentRuleException("REFERENCE_FIELD_IN_USE",
                            "El campo está vinculado a una versión registrada y no puede eliminarse, "
                                    + "aunque su plantilla ya no esté vigente o esté eliminada. Sus vínculos históricos se conservan.");
                }
            }
            throw exception;
        }
    }
}
