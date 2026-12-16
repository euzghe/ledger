package com.ozge.ledger.journal;

import jakarta.persistence.*;
import org.hibernate.annotations.Immutable;

import java.time.Instant;
import java.util.UUID;

@Entity
@Immutable
@Table(name = "postings")
public class Posting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "entry_id", nullable = false)
    private JournalEntry entry;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Column(nullable = false)
    private long amount;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Posting() {
    }

    Posting(JournalEntry entry, UUID accountId, long amount) {
        if (amount == 0) {
            throw new IllegalArgumentException("Posting amount cannot be 0");
        }
        this.entry = entry;
        this.accountId = accountId;
        this.amount = amount;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public UUID getAccountId() { return accountId; }
    public long getAmount() { return amount; }
    public Instant getCreatedAt() { return createdAt; }
}