package com.ozge.ledger.hold;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "holds")
public class Hold {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "account_id", nullable = false)
    private UUID accountId;

    @Column(name = "to_account_id", nullable = false)
    private UUID toAccountId;

    @Column(nullable = false)
    private long amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private HoldStatus status;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "capture_entry_id")
    private UUID captureEntryId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Hold() {
    }

    public Hold(UUID accountId, UUID toAccountId, long amount, Instant expiresAt) {
        this.accountId = accountId;
        this.toAccountId = toAccountId;
        this.amount = amount;
        this.expiresAt = expiresAt;
        this.status = HoldStatus.ACTIVE;
        this.createdAt = Instant.now();
    }

    // Durum geçişleri: sadece ACTIVE bir provizyon kapatılabilir
    public void markCaptured(UUID entryId) {
        requireActive();
        this.status = HoldStatus.CAPTURED;
        this.captureEntryId = entryId;
    }

    public void markVoided() {
        requireActive();
        this.status = HoldStatus.VOIDED;
    }

    public void markExpired() {
        requireActive();
        this.status = HoldStatus.EXPIRED;
    }

    private void requireActive() {
        if (status != HoldStatus.ACTIVE) {
            throw new HoldNotActiveException(id, status);
        }
    }

    public UUID getId() { return id; }
    public UUID getAccountId() { return accountId; }
    public UUID getToAccountId() { return toAccountId; }
    public long getAmount() { return amount; }
    public HoldStatus getStatus() { return status; }
    public Instant getExpiresAt() { return expiresAt; }
    public UUID getCaptureEntryId() { return captureEntryId; }
    public Instant getCreatedAt() { return createdAt; }
}