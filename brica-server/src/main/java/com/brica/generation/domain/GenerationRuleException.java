package com.brica.generation.domain;

public class GenerationRuleException extends RuntimeException {
    private final String code;

    public GenerationRuleException(String code, String message) {
        super(message);
        this.code = code;
    }

    public String code() { return code; }
}
