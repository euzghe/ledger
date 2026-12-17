package com.ozge.ledger.journal;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface JournalEntryRepository extends JpaRepository<JournalEntry, UUID> {

    /** Entry'yi posting'leriyle birlikte TEK sorguda getirir. */
    @EntityGraph(attributePaths = "postings")
    Optional<JournalEntry> findWithPostingsById(UUID id);
}