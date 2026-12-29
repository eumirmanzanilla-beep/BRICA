package com.brica.documents.application;

import java.util.List;
import java.util.Map;

import com.brica.documents.application.port.ReferenceFieldStore;
import com.brica.documents.domain.ReferenceAttribute;
import com.brica.documents.domain.ReferenceField;
import com.brica.server.shared.validation.domain.InputRules;
import com.brica.server.shared.validation.domain.InvalidDataException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN')")
public class ListReferenceFieldsService {
    private final ReferenceFieldStore store;

    public ListReferenceFieldsService(ReferenceFieldStore store) {
        this.store = store;
    }

    public List<ReferenceAttribute> listApprovedAttributes() {
        return List.of(ReferenceAttribute.values());
    }

    @Transactional(readOnly = true)
    public List<ReferenceField> list(int page, int size) {
        validatePagination(page, size);
        return store.list(page, size);
    }

    @Transactional(readOnly = true)
    public FieldPage search(int page, int size, String q) {
        validatePagination(page, size);
        return new FieldPage(store.search(page, size, q), store.count(q));
    }

    @Transactional(readOnly = true)
    public ReferenceField get(Long id) {
        InputRules.positiveId("fieldId", id);
        return store.findById(id).orElseThrow(() -> new ReferenceFieldNotFoundException(id));
    }

    private static void validatePagination(int page, int size) {
        if (page < 0 || size < 1 || size > 200) {
            throw new InvalidDataException(Map.of("pagination", "Página o tamaño inválidos (máximo 200)."));
        }
    }

    public record FieldPage(List<ReferenceField> items, long total) { }
}
