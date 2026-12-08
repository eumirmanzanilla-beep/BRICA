package com.brica.documents.application;

import com.brica.documents.application.port.DocumentConfigurationStore;
import com.brica.documents.application.port.DocumentFileStore;
import com.brica.documents.domain.DocumentPackage;
import com.brica.documents.domain.TemplateVersion;
import java.util.Comparator;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class PackageReadiness {
    private final DocumentConfigurationStore store;
    private final DocumentFileStore files;
    public PackageReadiness(DocumentConfigurationStore store, DocumentFileStore files) {
        this.store = store; this.files = files;
    }

    public String problem(DocumentPackage value, boolean lock) {
        for (Long id : value.getTemplateIds().stream().sorted().toList()) {
            var template = store.template(id, lock);
            if (!template.isEligible()) { continue; }
            if (availableVersion(id).isEmpty()) {
                return "La plantilla «" + template.getName() + "» necesita una versión vigente y disponible.";
            }
        }
        return null;
    }
    public Optional<TemplateVersion> availableVersion(Long templateId) {
        return store.versions(templateId).stream()
                .filter(v -> v.isCurrent() && v.getDeletedAt() == null)
                .sorted(Comparator.comparing((TemplateVersion v) -> v.getId().number()).reversed())
                .filter(this::available).findFirst();
    }
    private boolean available(TemplateVersion version) {
        try {
            var file = store.file(version.getFileId());
            var content = files.read(file.getRelativePath());
            return content.length == file.getSizeBytes() && DocumentHashes.sha256(content).equals(file.getSha256());
        } catch (DocumentException exception) {
            return false;
        }
    }
    public void invalidateIfNecessary(DocumentPackage value) {
        if (value.isReady() && problem(value, true) != null) { value.invalidateReadiness(); }
    }
    public void recalculate(DocumentPackage value, boolean lock) {
        if (value.getState() != DocumentPackage.State.CONFIRMED) {
            value.setReady(false);
            return;
        }
        int eligibleCount = 0;
        for (Long id : value.getTemplateIds().stream().sorted().toList()) {
            var template = store.template(id, lock);
            if (template.isEligible()) {
                eligibleCount++;
            }
        }
        value.setReady(eligibleCount > 0 && problem(value, lock) == null);
    }
    public void templateChanged(Long id) {
        store.flush();
        for (Long packageId : store.packageIdsContaining(id)) {
            recalculate(store.documentPackage(packageId, true), true);
        }
    }
}
