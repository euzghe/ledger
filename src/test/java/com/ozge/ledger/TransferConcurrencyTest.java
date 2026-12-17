package com.ozge.ledger;

import com.ozge.ledger.account.AccountRepository;
import com.ozge.ledger.account.AccountService;
import com.ozge.ledger.account.InsufficientFundsException;
import com.ozge.ledger.journal.LedgerService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class TransferConcurrencyTest {

    @Autowired AccountService accountService;
    @Autowired AccountRepository accountRepository;
    @Autowired LedgerService ledgerService;
    @Autowired JdbcTemplate jdbc;

    @Test
    void concurrentTransfers_neverOverdraw_andLedgerStaysBalanced() throws Exception {
        // GIVEN: 50 TL'si olan bir gönderici, boş bir alıcı
        UUID sender = accountService.create("Sender", "TRY").getId();
        UUID receiver = accountService.create("Receiver", "TRY").getId();
        ledgerService.deposit(sender, 5_000, "seed");

        int attempts = 100;
        long amount = 100; // 1 TL
        ExecutorService pool = Executors.newFixedThreadPool(20);
        CountDownLatch startGun = new CountDownLatch(1);
        AtomicInteger succeeded = new AtomicInteger();
        AtomicInteger rejected = new AtomicInteger();
        List<Future<?>> futures = new ArrayList<>();

        // WHEN: 100 thread aynı anda 1'er TL göndermeye çalışıyor
        for (int i = 0; i < attempts; i++) {
            futures.add(pool.submit(() -> {
                startGun.await(); // herkes hazır olana kadar bekle
                try {
                    ledgerService.transfer(UUID.randomUUID().toString(), "test-hash", sender, receiver, amount, "concurrent");
                    succeeded.incrementAndGet();
                } catch (InsufficientFundsException e) {
                    rejected.incrementAndGet();
                }
                return null;
            }));
        }
        startGun.countDown(); // başla!
        for (Future<?> f : futures) {
            f.get(60, TimeUnit.SECONDS);
        }
        pool.shutdown();

        long senderBalance = accountRepository.findById(sender).orElseThrow().getBalance();
        long receiverBalance = accountRepository.findById(receiver).orElseThrow().getBalance();

        System.out.printf("%n=== SONUC: %d basarili, %d reddedildi | gonderen=%d, alici=%d ===%n%n",
                succeeded.get(), rejected.get(), senderBalance, receiverBalance);

        // THEN: tam 50 başarılı, 50 reddedildi
        assertThat(succeeded.get()).isEqualTo(50);
        assertThat(rejected.get()).isEqualTo(50);

        // Bakiyeler doğru, kimse eksiye düşmedi
        assertThat(senderBalance).isZero();
        assertThat(receiverBalance).isEqualTo(5_000);

        // Defterin altın kuralı: tüm bakiyelerin toplamı 0
        assertThat(jdbc.queryForObject("SELECT SUM(balance) FROM accounts", Long.class)).isZero();

        // Mutabakat: her hesapta bakiye = posting toplamı
        Integer mismatched = jdbc.queryForObject("""
                SELECT COUNT(*) FROM accounts a
                WHERE a.balance <> (SELECT COALESCE(SUM(p.amount), 0)
                                    FROM postings p WHERE p.account_id = a.id)
                """, Integer.class);
        assertThat(mismatched).isZero();
    }
}