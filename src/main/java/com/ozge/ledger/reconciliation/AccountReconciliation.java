package com.ozge.ledger.reconciliation;

import java.util.UUID;

/** Tek bir hesabın mutabakat sonucu. */
public record AccountReconciliation(
        UUID accountId,
        String name,
        long balance,         // accounts tablosundaki önbellek
        long postingsTotal,   // defterdeki gerçek toplam
        boolean matches
) {
}