package com.ozge.ledger.journal;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/transfers")
public class TransferController {

    private final LedgerService ledgerService;

    public TransferController(LedgerService ledgerService) {
        this.ledgerService = ledgerService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EntryResponse transfer(@Valid @RequestBody TransferRequest request) {
        JournalEntry entry = ledgerService.transfer(
                request.fromAccountId(), request.toAccountId(),
                request.amount(), request.description());
        return EntryResponse.from(entry);
    }
}