package com.ozge.ledger.account;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CreateAccountRequest(
        @NotBlank(message = "name must not be blank")
        String name,

        @NotBlank
        @Pattern(regexp = "[A-Z]{3}", message = "currency must be 3 uppercase letters, e.g. TRY")
        String currency
) {
}