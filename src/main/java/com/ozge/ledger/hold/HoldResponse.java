package com.ozge.ledger.hold;

import java.time.Instant;
import java.util.UUID;

public record HoldResponse(
        UUID id,
        UUID accountId,
        UUID toAccountId,
        long amount,
        HoldStatus status,
        Instant expiresAt,
        UUID captureEntryId,
        Instant createdAt
) {
    public static HoldResponse from(Hold h) {
        return new HoldResponse(
                h.getId(), h.getAccountId(), h.getToAccountId(), h.getAmount(),
                h.getStatus(), h.getExpiresAt(), h.getCaptureEntryId(), h.getCreatedAt()
        );
    }
}