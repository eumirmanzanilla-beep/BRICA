package com.brica.generation.application.port;

import java.util.List;

/** Produces page images for the internal, non-persistent review of a DOCX. */
public interface DocumentPreviewer {
    List<Page> preview(byte[] docx);

    record Page(byte[] png, int width, int height) { }
}
