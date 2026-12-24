package com.meridianbank.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record TransactionResponse(
        UUID id,
        String idempotencyKey,
        String type,
        String direction,
        UUID sourceAccountId,
        String sourceAccountNumber,
        UUID destinationAccountId,
        String destinationAccountNumber,
        BigDecimal amount,
        String currency,
        String status,
        String description,
        Instant createdAt) {
}
