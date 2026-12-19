package com.ozge.ledger.hold;

import com.ozge.ledger.account.Account;
import com.ozge.ledger.account.AccountKind;
import com.ozge.ledger.account.AccountRepository;
import com.ozge.ledger.journal.EntryType;
import com.ozge.ledger.journal.JournalEntry;
import com.ozge.ledger.journal.JournalEntryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

@Service
public class HoldService {

    private final HoldRepository holdRepository;
    private final AccountRepository accountRepository;
    private final JournalEntryRepository journalEntryRepository;

    public HoldService(HoldRepository holdRepository,
                       AccountRepository accountRepository,
                       JournalEntryRepository journalEntryRepository) {
        this.holdRepository = holdRepository;
        this.accountRepository = accountRepository;
        this.journalEntryRepository = journalEntryRepository;
    }

    /** Provizyon al: para bloke edilir, bakiye değişmez, defter kaydı YOK. */
    @Transactional
    public Hold create(UUID accountId, UUID toAccountId, long amount, long ttlSeconds) {
        if (accountId.equals(toAccountId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot hold for the same account");
        }
        Map<UUID, Account> locked = lockAccountsInOrder(accountId, toAccountId);
        Account account = requireUserAccount(locked, accountId);
        Account to = requireUserAccount(locked, toAccountId);
        if (!account.getCurrency().equals(to.getCurrency())) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT, "Currency mismatch");
        }

        account.placeHold(amount); // kullanılabilir bakiye yetmezse InsufficientFundsException

        Hold hold = new Hold(accountId, toAccountId, amount, Instant.now().plusSeconds(ttlSeconds));
        return holdRepository.save(hold);
    }

    /** Tahsil: bloke kalkar, para GERÇEKTEN el değiştirir → CAPTURE defter kaydı. */
    @Transactional
    public Hold capture(UUID holdId) {
        Hold hold = lockHold(holdId);
        requireActive(hold);
        if (hold.getExpiresAt().isBefore(Instant.now())) {
            // Süresi dolmuş ama arka plan işi henüz kapatmamış olabilir
            throw new HoldNotActiveException(hold.getId(), HoldStatus.EXPIRED);
        }

        Map<UUID, Account> locked = lockAccountsInOrder(hold.getAccountId(), hold.getToAccountId());
        Account from = locked.get(hold.getAccountId());
        Account to = locked.get(hold.getToAccountId());

        JournalEntry entry = new JournalEntry(EntryType.CAPTURE, "Capture of hold " + hold.getId());
        entry.addPosting(from.getId(), -hold.getAmount());
        entry.addPosting(to.getId(), hold.getAmount());
        entry.assertBalanced();

        from.releaseHold(hold.getAmount());   // 1) önce blokeyi kaldır
        from.applyPosting(-hold.getAmount()); // 2) sonra parayı çek
        to.applyPosting(hold.getAmount());

        JournalEntry saved = journalEntryRepository.save(entry);
        hold.markCaptured(saved.getId());
        return hold;
    }

    /** İptal: bloke kalkar, para hiç hareket etmez. */
    @Transactional
    public Hold voidHold(UUID holdId) {
        Hold hold = lockHold(holdId);
        requireActive(hold);

        Account account = accountRepository.findByIdForUpdate(hold.getAccountId()).orElseThrow();
        account.releaseHold(hold.getAmount());

        hold.markVoided();
        return hold;
    }

    /** Süresi dolmuş SIRADAKİ provizyonu kapatır. İşlenecek bir şey yoksa false döner. */
    @Transactional
    public boolean expireNext() {
        Optional<Hold> next = holdRepository.lockNextExpired();
        if (next.isEmpty()) {
            return false;
        }
        Hold hold = next.get();
        Account account = accountRepository.findByIdForUpdate(hold.getAccountId()).orElseThrow();
        account.releaseHold(hold.getAmount());
        hold.markExpired();
        return true;
    }
    @Transactional(readOnly = true)
    public java.util.List<Hold> list() {
        return holdRepository.findTop50ByOrderByCreatedAtDesc();
    }
    @Transactional(readOnly = true)
    public Hold get(UUID holdId) {
        return holdRepository.findById(holdId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hold not found"));
    }

    // ---- yardımcı metodlar ----

    private Hold lockHold(UUID holdId) {
        return holdRepository.findByIdForUpdate(holdId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Hold not found"));
    }

    private void requireActive(Hold hold) {
        if (hold.getStatus() != HoldStatus.ACTIVE) {
            throw new HoldNotActiveException(hold.getId(), hold.getStatus());
        }
    }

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

    /** Deadlock'a karşı: hesapları her zaman ID sırasına göre kilitle. */
    private Map<UUID, Account> lockAccountsInOrder(UUID... ids) {
        Map<UUID, Account> result = new HashMap<>();
        Stream.of(ids).distinct().sorted().forEach(id ->
                accountRepository.findByIdForUpdate(id).ifPresent(a -> result.put(id, a)));
        return result;
    }
}