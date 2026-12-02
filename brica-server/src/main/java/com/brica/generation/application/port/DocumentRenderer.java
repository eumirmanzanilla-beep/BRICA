package com.brica.generation.application.port;

import java.util.Map;

public interface DocumentRenderer {
    RenderedDocument render(byte[] template, Map<String, String> values);

    record RenderedDocument(byte[] content, String sha256) { }
}
