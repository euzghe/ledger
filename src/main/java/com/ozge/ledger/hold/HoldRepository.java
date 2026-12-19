package com.ozge.ledger.hold;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface HoldRepository extends JpaRepository<Hold, UUID> {

    /** Provizyonu kilitle: capture, void ve expire aynı anda çalışamasın. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select h from Hold h where h.id = :id")
    Optional<Hold> findByIdForUpdate(@Param("id") UUID id);

    /**
     * Süresi dolmuş SIRADAKİ aktif provizyonu kilitle.
     * SKIP LOCKED: başka biri kilitlediyse bekleme, onu atla.
     */
    @Query(value = """
            SELECT * FROM holds
            WHERE status = 'ACTIVE' AND expires_at < now()
            ORDER BY expires_at
            LIMIT 1
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    Optional<Hold> lockNextExpired();

    /** En yeni 50 provizyon. */
    List<Hold> findTop50ByOrderByCreatedAtDesc();
}