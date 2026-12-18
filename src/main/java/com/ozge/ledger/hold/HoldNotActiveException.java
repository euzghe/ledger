package com.ozge.ledger.hold;

import java.util.UUID;


public class HoldNotActiveException extends RuntimeException {

    public HoldNotActiveException(UUID holdId, HoldStatus status) {
        super("Hold " + holdId + " is not active (status: " + status + ")");
    }
}