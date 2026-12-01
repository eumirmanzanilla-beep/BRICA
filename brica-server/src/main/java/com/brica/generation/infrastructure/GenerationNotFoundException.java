package com.brica.generation.infrastructure;

public class GenerationNotFoundException extends RuntimeException {
    public GenerationNotFoundException(Long id) {
        super("No existe la generación documental solicitada: " + id);
    }
}
