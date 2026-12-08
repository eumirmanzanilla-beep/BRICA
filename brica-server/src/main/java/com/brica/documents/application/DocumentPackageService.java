package com.brica.documents.application;

import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import com.brica.documents.application.port.DocumentConfigurationStore;
import com.brica.documents.domain.*;
import com.brica.server.shared.validation.domain.InputRules;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.parameters.P;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN')")
public class DocumentPackageService {
    private final DocumentConfigurationStore store;
    private final DocumentContextService context;
    private final PackageReadiness readiness;
    public DocumentPackageService(DocumentConfigurationStore store, DocumentContextService context, PackageReadiness readiness) { this.store = store; this.context = context; this.readiness = readiness; }

    @PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN') and @accessPolicy.hasPermission('WORKS_READ')")
    public PackageView createFromWork(Long workId, String name, List<Long> templates, boolean confirm) {
        var value = new DocumentPackage(); value.scope(workId);
        edit(value, clientOfWork(workId), name, templates, confirm);
        store.add(value); store.flush(); return view(value);
    }
    @PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN') and @accessPolicy.hasPermission('WORKS_READ')")
    public PackageView updateFromWork(Long id, String expected, Long workId, String name, List<Long> templates, boolean confirm) {
        var value = store.documentPackage(id, true); precondition(value, expected);
        value.scope(workId); edit(value, clientOfWork(workId), name, templates, confirm);
        store.flush(); return view(value);
    }
    private Long clientOfWork(Long workId) {
        InputRules.positiveId("workId", workId);
        return store.workClient(workId).orElseThrow(() -> new DocumentException(404,
                "WORK_NOT_FOUND", "Selecciona una obra vigente con un cliente vigente."));
    }

    public PackageView create(Long clientId, String name, List<Long> templates, boolean confirm) {
        var value = new DocumentPackage();
        edit(value, clientId, name, templates, confirm);
        store.add(value); store.flush();
        return view(value);
    }
    public PackageView update(Long id, String expected, Long clientId, String name, List<Long> templates, boolean confirm) {
        var value = store.documentPackage(id, true);
        precondition(value, expected);
        // Omitting workId while editing an existing work package must not widen its scope.
        edit(value, clientId, name, templates, confirm);
        store.flush();
        return view(value);
    }
    public PackageView pin(Long id, String expected, boolean pinned) {
        var value = store.documentPackage(id, true);
        precondition(value, expected);
        value.setPinned(pinned);
        store.flush();
        return view(value);
    }
    @PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN') "
            + "and (#clientIds == null or #clientIds.isEmpty() or @accessPolicy.hasPermission('CLIENTS_READ'))")
    public PackageView updateClients(Long id, String expected, @P("clientIds") List<Long> clientIds) {
        var value = store.documentPackage(id, true);
        precondition(value, expected);
        if (value.getWorkId() != null) {
            throw new DocumentException(409, "PACKAGE_WORK_SCOPED",
                    "Un paquete específico de obra no puede modificar sus clientes enlazados.");
        }
        Set<Long> target = new LinkedHashSet<>();
        if (clientIds != null) {
            for (Long cid : clientIds) {
                InputRules.positiveId("clientIds", cid);
                if (!store.activeClient(cid)) {
                    throw new DocumentException(400, "PACKAGE_CLIENT_UNAVAILABLE", "Selecciona un cliente vigente.");
                }
                target.add(cid);
            }
        }
        for (Long tid : value.getTemplateIds()) {
            var t = store.template(tid, false);
            if (t.getDeletedAt() == null && t.getClientId() != null
                    && (!target.contains(t.getClientId()) || target.size() > 1)) {
                throw new DocumentException(409, "TEMPLATE_SCOPE_MISMATCH",
                        "La plantilla pertenece exclusivamente a otro cliente.");
            }
        }
        value.replaceLinkedClients(target);
        Long legacyClient = (value.getClientId() != null && target.contains(value.getClientId()))
                ? value.getClientId()
                : target.stream().min(Long::compareTo).orElse(null);
        value.syncLegacyClientId(legacyClient);
        store.flush();
        return view(value);
    }
    public void discard(Long id, String expected) {
        var value = store.documentPackage(id, true);
        precondition(value, expected);
        store.discard(value);
    }
    public PackageView confirmReady(Long id, String expected) {
        var value = store.documentPackage(id, true);
        precondition(value, expected);
        String problem = readiness.problem(value, true);
        if (problem != null) { throw new DocumentException(409, "PACKAGE_NOT_READY", problem); }
        value.markReady(); store.flush(); return view(value);
    }
    public CreatedTemplate createTemplate(Long id, String expected, String name, String type) {
        var value = store.documentPackage(id, true); precondition(value, expected);
        DocumentTemplate template;
        if (value.getWorkId() != null) {
            if (value.getClientId() == null) {
                throw new DocumentException(400, "PACKAGE_CLIENT_REQUIRED", "Guarda primero el paquete en una obra o cliente.");
            }
            context.client(value.getClientId(), value.getWorkId());
            template = new DocumentTemplate(name, type, TemplateState.CURRENT, value.getClientId(), value.getWorkId());
        } else {
            template = new DocumentTemplate(name, type, TemplateState.CURRENT, null, null);
        }
        store.add(template); store.flush();
        value.addTemplate(template.getId());
        readiness.recalculate(value, true);
        store.flush();
        return new CreatedTemplate(view(value), new TemplateManagementService.TemplateView(template.getId(), template.getName(),
                template.getDocumentType(), template.getState(), false, null, template.getClientId(), template.getWorkId()));
    }
    public record CreatedTemplate(PackageView documentPackage, TemplateManagementService.TemplateView template) { }
    @Transactional(readOnly = true)
    public PackageView get(Long id) { return view(store.documentPackage(id, false)); }
    @Transactional(readOnly = true)
    public List<PackageView> list(int page, int size) {
        return search(page, size, null).items();
    }
    @Transactional(readOnly = true)
    public PackagePage search(int page, int size, String q) {
        TemplateManagementService.pagination(page, size);
        var items = store.packages(page, size, null, false, q).stream().map(this::view).toList();
        long total = store.countPackages(null, false, q);
        return new PackagePage(items, total);
    }
    @Transactional(readOnly = true)
    @PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN') and @accessPolicy.hasPermission('WORKS_READ')")
    public List<PackageView> listForWork(Long workId, int page, int size) {
        return searchForWork(workId, page, size, null).items();
    }
    @Transactional(readOnly = true)
    @PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN') and @accessPolicy.hasPermission('WORKS_READ')")
    public PackagePage searchForWork(Long workId, int page, int size, String q) {
        TemplateManagementService.pagination(page, size);
        Long client = clientOfWork(workId);
        var items = store.scopedPackages(page, size, client, workId, q).stream().map(this::view).toList();
        long total = store.countScopedPackages(client, workId, q);
        return new PackagePage(items, total);
    }
    @Transactional(readOnly = true)
    @PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN') and @accessPolicy.hasPermission('CLIENTS_READ')")
    public List<PackageView> listForClient(Long clientId, int page, int size) {
        return searchForClient(clientId, page, size, null).items();
    }
    @Transactional(readOnly = true)
    @PreAuthorize("@accessPolicy.hasPermission('DOCUMENT_CONFIG_ADMIN') and @accessPolicy.hasPermission('CLIENTS_READ')")
    public PackagePage searchForClient(Long clientId, int page, int size, String q) {
        InputRules.positiveId("clientId", clientId);
        TemplateManagementService.pagination(page, size);
        if (!store.activeClient(clientId)) { throw new DocumentException(404, "CLIENT_NOT_FOUND", "Selecciona un cliente vigente."); }
        var items = store.scopedPackages(page, size, clientId, null, q).stream().map(this::view).toList();
        long total = store.countScopedPackages(clientId, null, q);
        return new PackagePage(items, total);
    }
    private void edit(DocumentPackage value, Long client, String name, List<Long> templates, boolean confirm) {
        value.edit(client, name, templates, confirm);
        if (client != null && !store.activeClient(client)) {
            throw new DocumentException(400, "PACKAGE_CLIENT_UNAVAILABLE", "Selecciona un cliente vigente.");
        }
        for (Long id : templates.stream().sorted().toList()) {
            var t = store.template(id, true);
            if (value.getWorkId() != null) {
                if (!t.appliesTo(client, value.getWorkId())) {
                    throw new DocumentException(409, "TEMPLATE_SCOPE_MISMATCH", "La plantilla pertenece a otra obra o cliente.");
                }
            } else if (t.getWorkId() != null || (t.getClientId() != null
                    && !(value.getLinkedClientIds().size() == 1 && value.getLinkedClientIds().contains(t.getClientId())))) {
                throw new DocumentException(409, "TEMPLATE_SCOPE_MISMATCH", "La plantilla pertenece a otra obra o cliente.");
            }
            if (t.getDeletedAt() != null) {
                throw new DocumentException(409, "TEMPLATE_NOT_ELIGIBLE",
                        "La plantilla «" + t.getName() + "» está eliminada y no se puede incluir en el paquete.");
            }
        }
        if (confirm) {
            String problem = readiness.problem(value, true);
            if (problem != null) { throw new DocumentException(409, "PACKAGE_NOT_READY", problem); }
        }
        readiness.recalculate(value, true);
    }
    private void precondition(DocumentPackage value, String expected) {
        if (expected == null) { throw new DocumentException(428, "PRECONDITION_REQUIRED", "Consulta el paquete y envía su ETag en If-Match."); }
        if (!etag(value.getRevision()).equals(expected)) {
            throw new DocumentException(412, "STALE_PACKAGE", "Otro usuario modificó el paquete. Recarga y revisa tus cambios.");
        }
    }
    private PackageView view(DocumentPackage value) {
        var templates = value.getTemplateIds().stream().map(id -> store.template(id, false))
                .filter(t -> t.getDeletedAt() == null)
                .sorted(Comparator.comparing(DocumentTemplate::getName).thenComparing(DocumentTemplate::getId))
                .map(t -> new PackageTemplate(t.getId(), t.getName(), t.getState(), t.getDeletedAt() != null)).toList();
        var linkedClients = value.getLinkedClientIds().stream().sorted().toList();
        return new PackageView(value.getId(), value.getClientId(), value.getName(), value.getState(),
                value.getRevision(), templates, value.getWorkId(), value.isReady(), value.isPinned(), linkedClients);
    }
    public static String etag(Long revision) { return "\"" + revision + "\""; }
    public record PackageTemplate(Long id, String name, TemplateState state, boolean deleted) { }
    public record PackageView(Long id, Long clientId, String name, DocumentPackage.State state, Long revision,
            List<PackageTemplate> templates, Long workId, boolean ready, boolean pinned, List<Long> linkedClientIds) { }
    public record PackagePage(List<PackageView> items, long total) { }
}
