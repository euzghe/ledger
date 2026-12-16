package com.ozge.ledger.journal;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/deposits")
public class DepositController {

    private final LedgerService ledgerService;

    public DepositController(LedgerService ledgerService) {
        this.ledgerService = ledgerService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EntryResponse deposit(@Valid @RequestBody DepositRequest request) {
        JournalEntry entry = ledgerService.deposit(
                request.accountId(), request.amount(), request.description());
        return EntryResponse.from(entry);
    }
}