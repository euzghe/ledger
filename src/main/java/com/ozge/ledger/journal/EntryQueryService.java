package com.ozge.ledger.journal;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class EntryQueryService {

    private final JournalEntryRepository journalEntryRepository;

    public EntryQueryService(JournalEntryRepository journalEntryRepository) {
        this.journalEntryRepository = journalEntryRepository;
    }

    /** Cevaba dönüştürme transaction İÇİNDE yapılıyor, böylece posting'ler yüklenebiliyor. */
    @Transactional(readOnly = true)
    public List<EntryResponse> recent() {
        return journalEntryRepository.findTop50ByOrderByCreatedAtDesc().stream()
                .map(EntryResponse::from)
                .toList();
    }
}