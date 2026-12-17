package com.ozge.ledger;

import com.ozge.ledger.account.AccountRepository;
import com.ozge.ledger.account.AccountService;
import com.ozge.ledger.journal.LedgerService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.*;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class IdempotencyTest {

    @Autowired AccountService accountService;
    @Autowired AccountRepository accountRepository;
    @Autowired LedgerService ledgerService;
    @Autowired JdbcTemplate jdbc;

    @Test
    void sameKeySentConcurrently_movesMoneyOnlyOnce() throws Exception {
        // GIVEN: 100 TL'si olan bir gönderici
        UUID sender = accountService.create("Sender", "TRY").getId();
        UUID receiver = accountService.create("Receiver", "TRY").getId();
        ledgerService.deposit(sender, 10_000, "seed");

        String key = "retry-" + UUID.randomUUID();
        String hash = "same-request";
        int retries = 10;

        ExecutorService pool = Executors.newFixedThreadPool(retries);
        CountDownLatch startGun = new CountDownLatch(1);
        List<Future<UUID>> futures = new ArrayList<>();

        // WHEN: AYNI anahtarla 10 istek AYNI ANDA geliyor (butona 10 kez basıldı)
        for (int i = 0; i < retries; i++) {
            futures.add(pool.submit(() -> {
                startGun.await();
                try {
                    return ledgerService.transfer(key, hash, sender, receiver, 1_000, "retry")
                            .entry().getId();
                } catch (DataIntegrityViolationException e) {
                    // Controller'daki davranışın aynısı: önce kaydedenin sonucunu dön
                    return ledgerService.findPrevious(key, hash).orElseThrow().entry().getId();
                }
            }));
        }
        startGun.countDown();

        Set<UUID> entryIds = new HashSet<>();
        for (Future<UUID> f : futures) {
            entryIds.add(f.get(60, TimeUnit.SECONDS));
        }
        pool.shutdown();

        long senderBalance = accountRepository.findById(sender).orElseThrow().getBalance();
        long receiverBalance = accountRepository.findById(receiver).orElseThrow().getBalance();
        System.out.printf("%n=== IDEMPOTENCY: %d istek -> %d farkli islem | gonderen=%d, alici=%d ===%n%n",
                retries, entryIds.size(), senderBalance, receiverBalance);

        // THEN: 10 isteğin hepsi AYNI işlemi gördü
        assertThat(entryIds).hasSize(1);

        // Para sadece BİR kez gitti
        assertThat(senderBalance).isEqualTo(9_000);
        assertThat(receiverBalance).isEqualTo(1_000);

        // Veritabanında anahtar tek satır
        Integer keyRows = jdbc.queryForObject(
                "SELECT COUNT(*) FROM idempotency_keys WHERE key = ?", Integer.class, key);
        assertThat(keyRows).isEqualTo(1);
    }
}