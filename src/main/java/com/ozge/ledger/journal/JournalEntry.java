package com.ozge.ledger.journal;

import jakarta.persistence.*;
import org.hibernate.annotations.Immutable;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Entity
@Immutable
@Table(name = "journal_entries")
public class JournalEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private EntryType type;

    private String description;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @OneToMany(mappedBy = "entry", cascade = CascadeType.PERSIST)
    private List<Posting> postings = new ArrayList<>();

    protected JournalEntry() {
    }

    public JournalEntry(EntryType type, String description) {
        this.type = type;
        this.description = description;
        this.createdAt = Instant.now();
    }

    public void addPosting(UUID accountId, long amount) {
        postings.add(new Posting(this, accountId, amount));
    }

    /** Çift kayıt kuralı: en az 2 hareket ve toplam her zaman 0. */
    public void assertBalanced() {
        if (postings.size() < 2) {
            throw new IllegalStateException("Entry must have at least 2 postings");
        }
        long sum = postings.stream().mapToLong(Posting::getAmount).sum();
        if (sum != 0) {
            throw new IllegalStateException("Unbalanced entry, sum = " + sum);
        }
    }

    public UUID getId() { return id; }
    public EntryType getType() { return type; }
    public String getDescription() { return description; }
    public Instant getCreatedAt() { return createdAt; }
    public List<Posting> getPostings() { return Collections.unmodifiableList(postings); }
}