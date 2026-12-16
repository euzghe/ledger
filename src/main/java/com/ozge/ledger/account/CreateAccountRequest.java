package com.ozge.ledger.account;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CreateAccountRequest(
        @NotBlank
        String name,

        @NotBlank
        @Pattern(regexp = "[A-Z]{3}", message = "currency must be 3 uppercase letters, e.g. TRY")
        String currency
) {
}