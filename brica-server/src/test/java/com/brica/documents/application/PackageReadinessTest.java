package com.brica.documents.application;

import com.brica.documents.application.port.DocumentConfigurationStore;
import com.brica.documents.application.port.DocumentFileStore;
import com.brica.documents.domain.DocumentFile;
import com.brica.documents.domain.DocumentPackage;
import com.brica.documents.domain.DocumentTemplate;
import com.brica.documents.domain.TemplateState;
import com.brica.documents.domain.TemplateVersion;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PackageReadinessTest {
    private final DocumentConfigurationStore store = mock(DocumentConfigurationStore.class);
    private final DocumentFileStore files = mock(DocumentFileStore.class);
    private final PackageReadiness readiness = new PackageReadiness(store, files);

    @Test
    void emptyAndIneligibleTemplatesDoNotBlockReadiness() {
        var value = new DocumentPackage();
        value.edit(1L, "Paquete", List.of(), false);
        assertNull(readiness.problem(value, true));
        value.edit(1L, "Paquete", List.of(1L, 2L), false);
        when(store.template(1L, true)).thenReturn(new DocumentTemplate("Borrador", "TIPO", TemplateState.DRAFT));
        when(store.template(2L, true)).thenReturn(new DocumentTemplate("No_disponible", "TIPO", TemplateState.UNAVAILABLE));
        assertNull(readiness.problem(value, true));
    }

    @Test
    void currentTemplateRequiresAnIntactCurrentVersion() {
        var value = new DocumentPackage();
        value.edit(1L, "Paquete", List.of(1L), false);
        when(store.template(1L, true)).thenReturn(new DocumentTemplate("Plantilla", "TIPO", TemplateState.CURRENT));
        assertNotNull(readiness.problem(value, true));
        byte[] content = "docx de prueba".getBytes(StandardCharsets.UTF_8);
        var version = new TemplateVersion(1L, 1, 10L, true, "{}");
        when(store.versions(1L)).thenReturn(List.of(version));
        when(store.file(10L)).thenReturn(new DocumentFile("a.docx", "a", content.length, DocumentHashes.sha256(content)));
        when(files.read("a")).thenReturn(content);
        assertNull(readiness.problem(value, true));
        when(files.read("a")).thenReturn("dañado".getBytes(StandardCharsets.UTF_8));
        assertNotNull(readiness.problem(value, true));
        version.setCurrent(false);
        assertNotNull(readiness.problem(value, true));
    }

    @Test
    void fallsBackToNewestIntactCurrentVersion() {
        byte[] content = "válido".getBytes(StandardCharsets.UTF_8);
        var older = new TemplateVersion(1L, 1, 10L, true, "{}");
        var newer = new TemplateVersion(1L, 2, 20L, true, "{}");
        when(store.versions(1L)).thenReturn(List.of(newer, older));
        when(store.file(10L)).thenReturn(new DocumentFile("a.docx", "a", content.length, DocumentHashes.sha256(content)));
        when(store.file(20L)).thenReturn(new DocumentFile("b.docx", "b", content.length, DocumentHashes.sha256(content)));
        when(files.read("a")).thenReturn(content);
        when(files.read("b")).thenReturn(new byte[0]);
        assertEquals(1, readiness.availableVersion(1L).orElseThrow().getId().number());
    }
}
