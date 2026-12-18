package com.ozge.ledger.reconciliation;

import java.time.Instant;
import java.util.List;

/** Bütün sistemin mutabakat raporu. */
public record ReconciliationReport(
        boolean healthy,          // her şey yolunda mı?
        long totalBalance,        // tüm bakiyelerin toplamı (0 olmalı)
        int accountCount,
        int mismatchCount,        // bakiyesi deftere uymayan hesap sayısı (0 olmalı)
        List<AccountReconciliation> accounts,
        Instant checkedAt
) {
}