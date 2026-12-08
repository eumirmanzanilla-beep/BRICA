package com.brica.generation.api;

import java.util.List;

import com.brica.generation.application.GenerationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/generations")
public class GenerationHistoryController {
    private final GenerationService service;

    public GenerationHistoryController(GenerationService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<GenerationService.HistoryItemView>> list(
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size,
            @RequestParam(name = "includeDeleted", defaultValue = "false") boolean includeDeleted) {
        var result = service.listHistory(page, size, includeDeleted);
        return ResponseEntity.ok()
                .header("X-Total-Count", Long.toString(result.total()))
                .body(result.items());
    }
}
