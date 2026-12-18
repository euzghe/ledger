package com.ozge.ledger.journal;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/entries")
public class EntryController {

    private final EntryQueryService entryQueryService;

    public EntryController(EntryQueryService entryQueryService) {
        this.entryQueryService = entryQueryService;
    }

    @GetMapping
    public List<EntryResponse> recent() {
        return entryQueryService.recent();
    }
}