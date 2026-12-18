package com.ozge.ledger.account;

import java.time.Instant;
import java.util.UUID;

public record AccountResponse(
        UUID id,
        String name,
        String currency,
        AccountKind kind,
        long balance,
        long heldAmount,
        long availableBalance,
        Instant createdAt
) {
    public static AccountResponse from(Account a) {
        return new AccountResponse(
                a.getId(), a.getName(), a.getCurrency(), a.getKind(),
                a.getBalance(), a.getHeldAmount(), a.getAvailableBalance(),
                a.getCreatedAt()
        );
    }
}