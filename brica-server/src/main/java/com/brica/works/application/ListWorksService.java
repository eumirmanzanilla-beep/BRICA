package com.brica.works.application;

import java.util.List;
import java.util.Map;
import java.util.Set;

import com.brica.works.application.port.WorkStore;
import com.brica.works.domain.Work;
import com.brica.server.shared.validation.domain.InputRules;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@PreAuthorize("@accessPolicy.hasPermission('WORKS_READ')")
public class ListWorksService {

    private final WorkStore workRepository;

    public ListWorksService(WorkStore workRepository) {
        this.workRepository = workRepository;
    }

    @Transactional(readOnly = true)
    public List<Work> listWorks() {
        return listWorks(0, 50);
    }

    @Transactional(readOnly = true)
    public List<Work> listWorks(int page, int size) {
        return listWorks(page, size, false);
    }

    @Transactional(readOnly = true)
    public List<Work> listWorks(int page, int size, boolean deleted) {
        validatePagination(page, size);
        return deleted ? workRepository.listDeleted(page, size) : workRepository.list(page, size);
    }

    @Transactional(readOnly = true)
    public WorkView.WorkSearchPage search(int page, int size, String q, Long clientId, boolean deleted) {
        validatePagination(page, size);
        if (clientId != null) {
            InputRules.positiveId("clientId", clientId);
        }
        List<Work> works = workRepository.search(page, size, q, clientId, deleted);
        long total = workRepository.count(q, clientId, deleted);
        if (works.isEmpty()) {
            return new WorkView.WorkSearchPage(List.of(), total);
        }
        List<Long> ids = works.stream().map(Work::getId).toList();
        Set<Long> withDocs = workRepository.workIdsWithActiveDocuments(ids);
        List<WorkView.WorkItem> items = works.stream()
                .map(w -> new WorkView.WorkItem(w, !withDocs.contains(w.getId())))
                .toList();
        return new WorkView.WorkSearchPage(items, total);
    }

    private static void validatePagination(int page, int size) {
        if (page < 0 || size < 1 || size > 200) {
            throw new com.brica.server.shared.validation.domain.InvalidDataException(
                    Map.of("pagination", "Usa page >= 0 y size entre 1 y 200."));
        }
    }
}
