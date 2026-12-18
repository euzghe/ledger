package com.ozge.ledger.reconciliation;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class ReconciliationService {

    private final JdbcTemplate jdbc;

    public ReconciliationService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public ReconciliationReport check() {
        List<AccountReconciliation> accounts = jdbc.query("""
                SELECT a.id, a.name, a.balance, COALESCE(SUM(p.amount), 0) AS postings_total
                FROM accounts a
                LEFT JOIN postings p ON p.account_id = a.id
                GROUP BY a.id, a.name, a.balance
                ORDER BY a.created_at
                """,
                (rs, rowNum) -> {
                    long balance = rs.getLong("balance");
                    long postingsTotal = rs.getLong("postings_total");
                    return new AccountReconciliation(
                            rs.getObject("id", UUID.class),
                            rs.getString("name"),
                            balance,
                            postingsTotal,
                            balance == postingsTotal);
                });

        long totalBalance = accounts.stream().mapToLong(AccountReconciliation::balance).sum();
        int mismatches = (int) accounts.stream().filter(a -> !a.matches()).count();
        boolean healthy = mismatches == 0 && totalBalance == 0;

        return new ReconciliationReport(healthy, totalBalance, accounts.size(),
                mismatches, accounts, Instant.now());
    }
}