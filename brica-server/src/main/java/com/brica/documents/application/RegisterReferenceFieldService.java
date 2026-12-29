package com.brica.documents.application;
import org.springframework.security.access.prepost.PreAuthorize;

import com.brica.documents.application.port.ReferenceFieldStore;
import com.brica.documents.domain.ReferenceAttribute;
import com.brica.documents.domain.ReferenceField;
import com.brica.documents.domain.ReferenceDataType;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN')")
public class RegisterReferenceFieldService {
    private final ReferenceFieldStore store;

    public RegisterReferenceFieldService(ReferenceFieldStore store) {
        this.store = store;
    }

    @Transactional
    public ReferenceField register(String key, String visibleName, ReferenceAttribute attribute) {
        return register(key, visibleName, attribute, null);
    }

    @Transactional
    public ReferenceField register(String key, String visibleName, ReferenceAttribute attribute, String description) {
        String effectiveName = (visibleName == null || visibleName.isBlank()) ? key : visibleName;
        var field = new ReferenceField(key, effectiveName, attribute);
        field.changeDescription(description);
        return save(field);
    }

    @Transactional
    public ReferenceField registerAdditional(String key, String visibleName, ReferenceDataType type) {
        return registerAdditional(key, visibleName, type, null);
    }

    @Transactional
    public ReferenceField registerAdditional(String key, String visibleName, ReferenceDataType type, String description) {
        String effectiveName = (visibleName == null || visibleName.isBlank()) ? key : visibleName;
        var field = ReferenceField.additional(key, effectiveName, type);
        field.changeDescription(description);
        return save(field);
    }

    @Transactional
    public ReferenceField registerInternal(String key, ReferenceDataType additionalType) {
        var attribute = ReferenceAttribute.forKey(key);
        return attribute.isPresent() ? register(key, key, attribute.get()) : registerAdditional(key, key, additionalType);
    }

    private ReferenceField save(ReferenceField field) {
        if (store.existsByKey(field.getKey())) {
            throw new DuplicateReferenceKeyException(field.getKey());
        }
        return store.save(field);
    }
}
