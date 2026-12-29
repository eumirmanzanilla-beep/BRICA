package com.brica.works.application.port;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import com.brica.works.domain.Work;

public interface WorkStore {
    Work save(Work entity);
    Optional<Work> findById(Long id);
    List<Work> list(int page, int size);
    List<Work> listDeleted(int page, int size);
    Optional<Work> findForUpdate(Long id);
    List<Work> search(int page, int size, String q, Long clientId, boolean deleted);
    long count(String q, Long clientId, boolean deleted);
    Set<Long> workIdsWithActiveDocuments(Collection<Long> workIds);
}
