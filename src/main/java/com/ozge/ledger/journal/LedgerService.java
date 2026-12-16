package com.ozge.ledger.journal;

import com.ozge.ledger.account.Account;
import com.ozge.ledger.account.AccountKind;
import com.ozge.ledger.account.AccountRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

@Service
public class LedgerService {

    public static final UUID EXTERNAL_FUNDING_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");

    private final AccountRepository accountRepository;
    private final JournalEntryRepository journalEntryRepository;

    public LedgerService(AccountRepository accountRepository,
                         JournalEntryRepository journalEntryRepository) {
        this.accountRepository = accountRepository;
        this.journalEntryRepository = journalEntryRepository;
    }

    @Transactional
    public JournalEntry deposit(UUID accountId, long amount, String description) {
        // 1) İlgili hesapları kilitle (her zaman aynı sırayla)
        Map<UUID, Account> locked = lockInOrder(EXTERNAL_FUNDING_ID, accountId);
        Account funding = locked.get(EXTERNAL_FUNDING_ID);
        Account target = locked.get(accountId);

        // 2) Kuralları kontrol et
        if (target == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found");
        }
        if (target.getKind() != AccountKind.USER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Can only deposit to USER accounts");
        }
        if (!target.getCurrency().equals(funding.getCurrency())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "Currency mismatch");
        }

        // 3) Çift kayıt: biri eksi, biri artı, toplam 0
        JournalEntry entry = new JournalEntry(EntryType.DEPOSIT, description);
        entry.addPosting(funding.getId(), -amount);
        entry.addPosting(target.getId(), amount);
        entry.assertBalanced();

        // 4) Bakiyeleri güncelle (aynı transaction içinde)
        funding.applyPosting(-amount);
        target.applyPosting(amount);

        return journalEntryRepository.save(entry);
    }


    private Map<UUID, Account> lockInOrder(UUID... ids) {
        Map<UUID, Account> result = new HashMap<>();
        Stream.of(ids).distinct().sorted().forEach(id ->
                accountRepository.findByIdForUpdate(id).ifPresent(a -> result.put(id, a)));
        return result;
    }
}