package com.brica.works.api;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import com.brica.works.application.WorkView;
import com.brica.works.domain.Work;
import com.brica.works.domain.WorkStatus;

public record WorkResponse(
        Long id,
        Long clientId,
        String name,
        String location,
        String description,
        LocalDate startDate,
        LocalDate endDate,
        String documentName,
        boolean deleted,
        String clientName,
        boolean clientDeleted,
        WorkStatus status,
        OffsetDateTime updatedAt,
        boolean hasPendingDocs
) {

    public static WorkResponse from(Work work) {
        return from(work, false);
    }

    public static WorkResponse from(WorkView.WorkItem item) {
        return from(item.work(), item.hasPendingDocs());
    }

    public static WorkResponse from(Work work, boolean hasPendingDocs) {
        var client = work.getClient();
        return new WorkResponse(
            work.getId(),
            client.getId(),
            work.getName(),
            work.getLocation(),
            work.getDescription(),
            work.getStartDate(),
            work.getEndDate(),
            work.getDocumentName(),
            work.getDeletedAt() != null,
            client.getName(),
            client.getDeletedAt() != null,
            work.getStatus(),
            work.getUpdatedAt(),
            hasPendingDocs
        );
    }
}
