package com.ozge.ledger.hold;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.util.UUID;

public record HoldRequest(
        @NotNull UUID accountId,       // parası bloke edilecek hesap
        @NotNull UUID toAccountId,     // capture'da parayı alacak hesap
        @Positive long amount,
        @Min(1) @Max(604_800) Long ttlSeconds   // en fazla 7 gün; boş bırakılırsa 10 dk
) {
    public long ttlOrDefault() {
        return ttlSeconds != null ? ttlSeconds : 600;
    }
}