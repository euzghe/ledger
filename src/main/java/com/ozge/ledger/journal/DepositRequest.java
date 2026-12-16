package com.ozge.ledger.journal;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.util.UUID;

public record DepositRequest(
        @NotNull UUID accountId,
        @Positive long amount,     // kuruş: 10000 = 100,00 TL
        String description
) {
}