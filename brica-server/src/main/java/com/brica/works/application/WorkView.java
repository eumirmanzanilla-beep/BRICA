package com.brica.works.application;

import java.util.List;

import com.brica.works.domain.Work;

public final class WorkView {
    private WorkView() { }

    public record WorkItem(Work work, boolean hasPendingDocs) { }

    public record WorkSearchPage(List<WorkItem> items, long total) { }
}
