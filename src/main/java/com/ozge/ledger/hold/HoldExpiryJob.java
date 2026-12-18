package com.ozge.ledger.hold;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Her 10 saniyede bir, süresi dolan provizyonları kapatır ve blokeyi kaldırır. */
@Component
public class HoldExpiryJob {

    private static final Logger log = LoggerFactory.getLogger(HoldExpiryJob.class);

    private final HoldService holdService;

    public HoldExpiryJob(HoldService holdService) {
        this.holdService = holdService;
    }

    @Scheduled(fixedDelayString = "${ledger.holds.expiry-check-ms:10000}")
    public void expireHolds() {
        int expired = 0;
        // Her provizyon KENDİ transaction'ında kapanır: biri hata verirse diğerleri etkilenmez
        while (holdService.expireNext()) {
            expired++;
        }
        if (expired > 0) {
            log.info("Expired {} hold(s)", expired);
        }
    }
}