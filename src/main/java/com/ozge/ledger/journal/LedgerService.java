package com.ozge.ledger.journal;

import com.ozge.ledger.account.Account;
import com.ozge.ledger.account.AccountKind;
import com.ozge.ledger.account.AccountRepository;
import com.ozge.ledger.idempotency.IdempotencyConflictException;
import com.ozge.ledger.idempotency.IdempotencyKey;
import com.ozge.ledger.idempotency.IdempotencyKeyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;

@Service
public class LedgerService {

    public static final UUID EXTERNAL_FUNDING_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");

    /** Transferin sonucu: işlem + bu cevap tekrar mı (replay) yoksa yeni mi? */
    public record TransferResult(JournalEntry entry, boolean replayed) {
    }

    private final AccountRepository accountRepository;
    private final JournalEntryRepository journalEntryRepository;
    private final IdempotencyKeyRepository idempotencyKeyRepository;

    public LedgerService(AccountRepository accountRepository,
                         JournalEntryRepository journalEntryRepository,
                         IdempotencyKeyRepository idempotencyKeyRepository) {
        this.accountRepository = accountRepository;
        this.journalEntryRepository = journalEntryRepository;
        this.idempotencyKeyRepository = idempotencyKeyRepository;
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
    public TransferResult transfer(String idempotencyKey, String requestHash,
                                   UUID fromId, UUID toId, long amount, String description) {
        // 1) Bu anahtar daha önce kullanıldı mı? Kullanıldıysa eski sonucu dön.
        Optional<TransferResult> previous = findPrevious(idempotencyKey, requestHash);
        if (previous.isPresent()) {
            return previous.get();
        }

        if (fromId.equals(toId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot transfer to the same account");
        }

        Map<UUID, Account> locked = lockInOrder(fromId, toId);

        // 2) Kilitleri aldıktan sonra TEKRAR bak: aynı anahtarla eşzamanlı gelen
        //    başka bir istek, biz kilidi beklerken işini bitirmiş olabilir.
        previous = findPrevious(idempotencyKey, requestHash);
        if (previous.isPresent()) {
            return previous.get();
        }

        Account from = requireUserAccount(locked, fromId);
        Account to = requireUserAccount(locked, toId);
        requireSameCurrency(from, to);

        JournalEntry entry = new JournalEntry(EntryType.TRANSFER, description);
        entry.addPosting(from.getId(), -amount);
        entry.addPosting(to.getId(), amount);
        entry.assertBalanced();

        from.applyPosting(-amount);
        to.applyPosting(amount);

        JournalEntry saved = journalEntryRepository.save(entry);

        // 3) Anahtarı AYNI transaction içinde kaydet.
        //    Anahtar zaten varsa PRIMARY KEY hata verir ve tüm işlem geri alınır.
        idempotencyKeyRepository.saveAndFlush(
                new IdempotencyKey(idempotencyKey, requestHash, saved.getId()));

        return new TransferResult(saved, false);
    }

    /** Anahtar kayıtlıysa eski işlemi döner. Aynı anahtar + farklı istek → hata. */
    @Transactional(readOnly = true)
    public Optional<TransferResult> findPrevious(String idempotencyKey, String requestHash) {
        return idempotencyKeyRepository.findById(idempotencyKey).map(stored -> {
            if (!stored.getRequestHash().equals(requestHash)) {
                throw new IdempotencyConflictException(idempotencyKey);
            }
            JournalEntry entry = journalEntryRepository
                    .findWithPostingsById(stored.getEntryId())
                    .orElseThrow();
            return new TransferResult(entry, true);
        });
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