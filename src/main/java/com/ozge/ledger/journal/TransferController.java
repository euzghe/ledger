package com.ozge.ledger.journal;

import com.ozge.ledger.idempotency.RequestHasher;
import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/transfers")
public class TransferController {

    private final LedgerService ledgerService;

    public TransferController(LedgerService ledgerService) {
        this.ledgerService = ledgerService;
    }

    @PostMapping
    public ResponseEntity<EntryResponse> transfer(
            @RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody TransferRequest request) {

        // İsteğin parmak izi: aynı anahtar farklı içerikle gelirse bunu yakalayacağız
        String requestHash = RequestHasher.sha256(
                request.fromAccountId() + "|" + request.toAccountId() + "|"
                        + request.amount() + "|" + request.description());

        LedgerService.TransferResult result;
        try {
            result = ledgerService.transfer(idempotencyKey, requestHash,
                    request.fromAccountId(), request.toAccountId(),
                    request.amount(), request.description());
        } catch (DataIntegrityViolationException e) {
            // Aynı anahtarla eşzamanlı gelen başka bir istek bizden önce kaydetti.
            // Bizim işlemimiz geri alındı, onun sonucunu dönüyoruz.
            result = ledgerService.findPrevious(idempotencyKey, requestHash)
                    .orElseThrow(() -> e);
        }

        return ResponseEntity.status(HttpStatus.CREATED)
                .header("Idempotent-Replayed", String.valueOf(result.replayed()))
                .body(EntryResponse.from(result.entry()));
    }
}