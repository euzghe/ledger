package com.ozge.ledger.journal;

import java.util.UUID;

public record PostingResponse(UUID accountId, long amount) {

    public static PostingResponse from(Posting p) {
        return new PostingResponse(p.getAccountId(), p.getAmount());
    }
}