package com.brica.generation.application.port;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import com.brica.generation.domain.DocumentGeneration;
import com.brica.generation.domain.GeneratedDocument;

public interface GenerationStore {
    record HistoryRow(DocumentGeneration generation, String workName, boolean workDeleted, String packageName) { }

    void add(Object entity);
    void flush();
    Optional<DocumentGeneration> byCreationKey(UUID creationKey, boolean lock);
    DocumentGeneration generation(Long id, boolean lock);
    List<GeneratedDocument> documents(Long generationId);
    List<DocumentGeneration> listForWork(Long workId, int page, int size);
    List<HistoryRow> listFinalizedHistory(int page, int size, boolean includeDeleted);
    long countFinalizedHistory(boolean includeDeleted);
    Map<Long, List<GeneratedDocument>> documentsForGenerations(Collection<Long> generationIds);
}
