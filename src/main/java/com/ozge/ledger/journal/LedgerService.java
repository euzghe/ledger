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
        Map<UUID, Account> locked = lockInOrder(EXTERNAL_FUNDING_ID, accountId);
        Account funding = locked.get(EXTERNAL_FUNDING_ID);
        Account target = requireUserAccount(locked, accountId);
        requireSameCurrency(funding, target);

        JournalEntry entry = new JournalEntry(EntryType.DEPOSIT, description);
        entry.addPosting(funding.getId(), -amount);
        entry.addPosting(target.getId(), amount);
        entry.assertBalanced();

        funding.applyPosting(-amount);
        target.applyPosting(amount);

        return journalEntryRepository.save(entry);
    }

    @Transactional
    public JournalEntry transfer(UUID fromId, UUID toId, long amount, String description) {
        if (fromId.equals(toId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot transfer to the same account");
        }

        Map<UUID, Account> locked = lockInOrder(fromId, toId);
        Account from = requireUserAccount(locked, fromId);
        Account to = requireUserAccount(locked, toId);
        requireSameCurrency(from, to);

        JournalEntry entry = new JournalEntry(EntryType.TRANSFER, description);
        entry.addPosting(from.getId(), -amount);
        entry.addPosting(to.getId(), amount);
        entry.assertBalanced();

        from.applyPosting(-amount);   // bakiye yetmezse burada InsufficientFundsException
        to.applyPosting(amount);

        return journalEntryRepository.save(entry);
    }

    // ---- yardımcı metodlar ----

    private Account requireUserAccount(Map<UUID, Account> locked, UUID id) {
        Account account = locked.get(id);
        if (account == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found: " + id);
        }
        if (account.getKind() != AccountKind.USER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only USER accounts allowed: " + id);
        }
        return account;
    }

    private void requireSameCurrency(Account a, Account b) {
        if (!a.getCurrency().equals(b.getCurrency())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "Currency mismatch");
        }
    }

    /** Deadlock'u önlemek için kilitleri her zaman ID sırasına göre al. */
    private Map<UUID, Account> lockInOrder(UUID... ids) {
        Map<UUID, Account> result = new HashMap<>();
        Stream.of(ids).distinct().sorted().forEach(id ->
                accountRepository.findByIdForUpdate(id).ifPresent(a -> result.put(id, a)));
        return result;
    }
}