package com.meridianbank.dto;

import java.math.BigDecimal;
import java.util.UUID;

public record AccountSummaryResponse(
        UUID id,
        String accountNumber,
        String currency,
        BigDecimal balance,
        String status) {
}
