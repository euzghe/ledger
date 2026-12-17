package com.ozge.ledger.idempotency;

import jakarta.persistence.*;
import org.springframework.data.domain.Persistable;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "idempotency_keys")
public class IdempotencyKey implements Persistable<String> {

    @Id
    @Column(name = "key")
    private String idempotencyKey;

    @Column(name = "request_hash", nullable = false)
    private String requestHash;

    @Column(name = "entry_id", nullable = false)
    private UUID entryId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Transient
    private boolean isNew = true;

    protected IdempotencyKey() {
    }

    public IdempotencyKey(String idempotencyKey, String requestHash, UUID entryId) {
        this.idempotencyKey = idempotencyKey;
        this.requestHash = requestHash;
        this.entryId = entryId;
        this.createdAt = Instant.now();
    }

    // Spring Data'ya "bu her zaman YENİ bir kayıt, INSERT et" diyoruz
    @Override
    public String getId() { return idempotencyKey; }

    @Override
    public boolean isNew() { return isNew; }

    @PostLoad
    @PostPersist
    void markNotNew() { this.isNew = false; }

    public String getIdempotencyKey() { return idempotencyKey; }
    public String getRequestHash() { return requestHash; }
    public UUID getEntryId() { return entryId; }
    public Instant getCreatedAt() { return createdAt; }
}