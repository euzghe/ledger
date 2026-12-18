package com.ozge.ledger;

import com.ozge.ledger.account.AccountRepository;
import com.ozge.ledger.account.AccountService;
import com.ozge.ledger.hold.Hold;
import com.ozge.ledger.hold.HoldNotActiveException;
import com.ozge.ledger.hold.HoldService;
import com.ozge.ledger.hold.HoldStatus;
import com.ozge.ledger.journal.LedgerService;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class HoldTest {

    @Autowired AccountService accountService;
    @Autowired AccountRepository accountRepository;
    @Autowired LedgerService ledgerService;
    @Autowired HoldService holdService;

    /** Capture ve void AYNI ANDA gelirse: tam olarak biri kazanmalı. 10 kez tekrarla. */
    @RepeatedTest(10)
    void captureAndVoidRace_exactlyOneWins() throws Exception {
        UUID customer = accountService.create("Customer", "TRY").getId();
        UUID merchant = accountService.create("Merchant", "TRY").getId();
        ledgerService.deposit(customer, 10_000, "seed");
        Hold hold = holdService.create(customer, merchant, 3_000, 600);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch startGun = new CountDownLatch(1);

        Future<String> capture = pool.submit(() -> {
            startGun.await();
            try {
                holdService.capture(hold.getId());
                return "CAPTURE_WON";
            } catch (HoldNotActiveException e) {
                return "LOST";
            }
        });
        Future<String> voidAttempt = pool.submit(() -> {
            startGun.await();
            try {
                holdService.voidHold(hold.getId());
                return "VOID_WON";
            } catch (HoldNotActiveException e) {
                return "LOST";
            }
        });

        startGun.countDown();
        List<String> results = List.of(
                capture.get(30, TimeUnit.SECONDS),
                voidAttempt.get(30, TimeUnit.SECONDS));
        pool.shutdown();

        // Tam olarak biri kaybetti
        assertThat(results).filteredOn("LOST"::equals).hasSize(1);

        HoldStatus finalStatus = holdService.get(hold.getId()).getStatus();
        long customerBalance = accountRepository.findById(customer).orElseThrow().getBalance();
        long customerHeld = accountRepository.findById(customer).orElseThrow().getHeldAmount();
        long merchantBalance = accountRepository.findById(merchant).orElseThrow().getBalance();

        // Bloke her durumda kalkmış olmalı
        assertThat(customerHeld).isZero();

        if (results.contains("CAPTURE_WON")) {
            assertThat(finalStatus).isEqualTo(HoldStatus.CAPTURED);
            assertThat(customerBalance).isEqualTo(7_000);
            assertThat(merchantBalance).isEqualTo(3_000);
        } else {
            assertThat(finalStatus).isEqualTo(HoldStatus.VOIDED);
            assertThat(customerBalance).isEqualTo(10_000);
            assertThat(merchantBalance).isZero();
        }

        // Para ne yoktan var oldu ne kayboldu
        assertThat(customerBalance + merchantBalance).isEqualTo(10_000);
    }

    /** Süresi dolan provizyon kapanır, bloke kalkar, para hareket etmez. */
    @Test
    void expiredHold_releasesFunds() throws Exception {
        UUID customer = accountService.create("Customer", "TRY").getId();
        UUID merchant = accountService.create("Merchant", "TRY").getId();
        ledgerService.deposit(customer, 5_000, "seed");
        Hold hold = holdService.create(customer, merchant, 2_000, 1); // 1 saniye

        assertThat(accountRepository.findById(customer).orElseThrow().getHeldAmount()).isEqualTo(2_000);

        Thread.sleep(1_500);                     // süresi dolsun
        while (holdService.expireNext()) { }     // arka plan işini elle tetikle

        assertThat(holdService.get(hold.getId()).getStatus()).isEqualTo(HoldStatus.EXPIRED);
        assertThat(accountRepository.findById(customer).orElseThrow().getHeldAmount()).isZero();
        assertThat(accountRepository.findById(customer).orElseThrow().getBalance()).isEqualTo(5_000);
        assertThat(accountRepository.findById(merchant).orElseThrow().getBalance()).isZero();
    }
}