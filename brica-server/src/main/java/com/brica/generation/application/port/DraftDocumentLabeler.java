package com.brica.generation.application.port;

/** Adds the visible draft designation to an ephemeral generated DOCX. */
public interface DraftDocumentLabeler {
    byte[] label(byte[] docx);
}
