package com.meridianbank.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record TransferResponse(
        UUID transactionId,
        String idempotencyKey,
        String type,
        String status,
        UUID sourceAccountId,
        String sourceAccountNumber,
        String destinationAccountNumber,
        BigDecimal amount,
        String currency,
        String description,
        BigDecimal sourceBalanceAfter,
        Instant createdAt,
        boolean idempotentReplay) {
}
