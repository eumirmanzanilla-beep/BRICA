package com.brica.works.application;

import com.brica.clients.domain.Client;
import com.brica.documents.application.DocumentException;
import com.brica.documents.application.port.DocumentFileStore;
import com.brica.works.application.port.WorkAttachmentStore;
import com.brica.works.application.port.WorkStore;
import com.brica.works.domain.Work;
import com.brica.works.domain.WorkAttachment;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class WorkAttachmentServiceTest {
    @Test
    void storageFailureDoesNotRetireExistingAttachment() {
        var works = mock(WorkStore.class);
        var store = mock(WorkAttachmentStore.class);
        var files = mock(DocumentFileStore.class);
        var work = new Work(new Client("Cliente", "Representante"), "Obra", null, null, null, null);
        when(works.findForUpdate(1L)).thenReturn(Optional.of(work));
        doThrow(new DocumentException(503, "STORAGE_UNAVAILABLE", "No disponible"))
                .when(files).put(any(), any());

        var service = new WorkAttachmentService(works, store, files);
        assertThrows(DocumentException.class, () -> service.upload(1L, WorkAttachment.Kind.CONTRACT,
                "contrato.pdf", "%PDF-1.7".getBytes(StandardCharsets.UTF_8)));
        verify(store, never()).retireActive(anyLong(), any());
        verify(store, never()).save(any());
    }
}
