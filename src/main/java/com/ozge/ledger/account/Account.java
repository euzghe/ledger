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
        this.createdAt = Instant.now();
    }


    /** Bakiyeyi değiştirmenin tek yolu. Sadece defter servisi çağırır. */
    public void applyPosting(long amount) {
        long newBalance = Math.addExact(this.balance, amount);
        if (kind == AccountKind.USER && newBalance < 0) {
            throw new IllegalStateException("Insufficient funds");
        }
        this.balance = newBalance;
    }


    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getCurrency() { return currency; }
    public AccountKind getKind() { return kind; }
    public long getBalance() { return balance; }
    public Instant getCreatedAt() { return createdAt; }
}