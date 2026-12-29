package com.brica.documents.application;

import com.brica.documents.application.port.ReferenceFieldStore;
import com.brica.documents.domain.DocumentRuleException;
import com.brica.documents.domain.ReferenceField;
import com.brica.documents.domain.ReferenceOrigin;
import com.brica.server.shared.validation.domain.InputRules;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN')")
public class UpdateReferenceFieldService {
    private final ReferenceFieldStore store;

    public UpdateReferenceFieldService(ReferenceFieldStore store) {
        this.store = store;
    }

    @Transactional
    public ReferenceField rename(Long id, String visibleName) {
        InputRules.positiveId("fieldId", id);
        var field = store.findById(id).orElseThrow(() -> new ReferenceFieldNotFoundException(id));
        field.rename(visibleName);
        return store.save(field);
    }

    @Transactional
    public ReferenceField update(Long id, String visibleName, String description) {
        InputRules.positiveId("fieldId", id);
        var field = store.findById(id).orElseThrow(() -> new ReferenceFieldNotFoundException(id));
        field.rename(visibleName);
        field.changeDescription(description);
        return store.save(field);
    }

    @Transactional
    public void delete(Long id) {
        InputRules.positiveId("fieldId", id);
        var field = store.findById(id).orElseThrow(() -> new ReferenceFieldNotFoundException(id));
        if (field.getOrigin() != ReferenceOrigin.ADDITIONAL) {
            throw new DocumentRuleException("SYSTEM_REFERENCE_FIELD_PROTECTED",
                    "Los campos predefinidos de obra o cliente no pueden eliminarse.");
        }
        store.delete(id);
    }

    @Transactional
    public ReferenceField alignName(Long id) {
        InputRules.positiveId("fieldId", id);
        var field = store.findById(id).orElseThrow(() -> new ReferenceFieldNotFoundException(id));
        field.rename(field.getKey());
        return store.save(field);
    }
}
