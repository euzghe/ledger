package com.ozge.ledger.journal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record EntryResponse(
        UUID id,
        EntryType type,
        String description,
        Instant createdAt,
        List<PostingResponse> postings
) {
    public static EntryResponse from(JournalEntry e) {
        return new EntryResponse(
                e.getId(), e.getType(), e.getDescription(), e.getCreatedAt(),
                e.getPostings().stream().map(PostingResponse::from).toList()
        );
    }
}