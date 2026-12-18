package com.ozge.ledger.account;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "accounts")
public class Account {

    @Id
    private UUID id;

    @Column(nullable = false)
    private String name;

    @JdbcTypeCode(SqlTypes.CHAR)
    @Column(nullable = false, length = 3)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AccountKind kind;

    @Column(nullable = false)
    private long balance;

    @Column(name = "held_amount", nullable = false)
    private long heldAmount;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Account() {
        // JPA için gerekli
    }

    public Account(String name, String currency, AccountKind kind) {
        this.id = UUID.randomUUID();
        this.name = name;
        this.currency = currency;
        this.kind = kind;
        this.balance = 0;
        this.heldAmount = 0;
        this.createdAt = Instant.now();
    }

    /** Bakiyeyi değiştirmenin TEK yolu. Bloke tutara dokunulamaz. */
    public void applyPosting(long amount) {
        long newBalance = Math.addExact(this.balance, amount);
        if (kind == AccountKind.USER && newBalance < heldAmount) {
            throw new InsufficientFundsException(id);
        }
        this.balance = newBalance;
    }

    /** Provizyon: parayı bloke et (bakiye değişmez, kullanılabilir bakiye azalır). */
    public void placeHold(long amount) {
        if (getAvailableBalance() < amount) {
            throw new InsufficientFundsException(id);
        }
        this.heldAmount = Math.addExact(this.heldAmount, amount);
    }

    /** Blokeyi kaldır (capture, void veya expire sırasında). */
    public void releaseHold(long amount) {
        if (amount > heldAmount) {
            throw new IllegalStateException("Cannot release more than held amount");
        }
        this.heldAmount -= amount;
    }

    /** Harcanabilir para = bakiye - bloke */
    public long getAvailableBalance() {
        return balance - heldAmount;
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getCurrency() { return currency; }
    public AccountKind getKind() { return kind; }
    public long getBalance() { return balance; }
    public long getHeldAmount() { return heldAmount; }
    public Instant getCreatedAt() { return createdAt; }
}