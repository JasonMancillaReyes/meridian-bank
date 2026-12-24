package com.meridianbank.service;

import com.meridianbank.dto.TransferRequest;
import com.meridianbank.dto.TransferResponse;
import com.meridianbank.entity.Account;
import com.meridianbank.entity.AuditLog;
import com.meridianbank.entity.Transaction;
import com.meridianbank.repository.AccountRepository;
import com.meridianbank.repository.AuditLogRepository;
import com.meridianbank.repository.TransactionRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TransferService {

    private static final String ACTIVE_STATUS = "ACTIVE";
    private static final String TRANSFER_TYPE = "TRANSFER";
    private static final String COMPLETED_STATUS = "COMPLETED";

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final AuditLogRepository auditLogRepository;

    public TransferService(
            AccountRepository accountRepository,
            TransactionRepository transactionRepository,
            AuditLogRepository auditLogRepository) {
        this.accountRepository = accountRepository;
        this.transactionRepository = transactionRepository;
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public TransferResponse executeTransfer(
            UUID actorUserId,
            String rawIdempotencyKey,
            TransferRequest request,
            String clientIp) {

        if (rawIdempotencyKey == null || rawIdempotencyKey.isBlank() || rawIdempotencyKey.trim().length() > 100) {
            throw new InvalidTransferException("Idempotency-Key header must be non-blank and at most 100 characters");
        }
        String idempotencyKey = rawIdempotencyKey.trim();
        String destinationNumber = request.destinationAccountNumber().trim();
        BigDecimal amount = request.amount().setScale(4, RoundingMode.HALF_UP);
        String description = normalizeDescription(request.description());

        Optional<Transaction> existingOpt = transactionRepository.findByIdempotencyKey(idempotencyKey);
        if (existingOpt.isPresent()) {
            return handleIdempotentReplay(existingOpt.get(), actorUserId, request.sourceAccountId(), destinationNumber, amount);
        }

        Account sourceAccount = accountRepository.findByIdAndUserId(request.sourceAccountId(), actorUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Source account not found"));

        Account destinationAccount = accountRepository.findByAccountNumber(destinationNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Destination account not found"));

        if (!ACTIVE_STATUS.equals(sourceAccount.getStatus())) {
            throw new AccountInactiveException("Source account is not active");
        }
        if (!ACTIVE_STATUS.equals(destinationAccount.getStatus())) {
            throw new AccountInactiveException("Destination account is not active");
        }
        if (sourceAccount.getId().equals(destinationAccount.getId())) {
            throw new InvalidTransferException("Cannot transfer to the same account");
        }
        if (!sourceAccount.getCurrency().equals(destinationAccount.getCurrency())) {
            throw new InvalidTransferException("Currency mismatch between source and destination accounts");
        }
        if (sourceAccount.getBalance().compareTo(amount) < 0) {
            throw new InsufficientFundsException("Insufficient funds in source account");
        }

        sourceAccount.debit(amount);
        destinationAccount.credit(amount);
        accountRepository.saveAndFlush(sourceAccount);
        accountRepository.saveAndFlush(destinationAccount);

        Transaction transaction = new Transaction(
                idempotencyKey,
                sourceAccount,
                destinationAccount,
                TRANSFER_TYPE,
                amount,
                sourceAccount.getCurrency(),
                COMPLETED_STATUS,
                description);
        Transaction savedTransaction = transactionRepository.save(transaction);

        auditLogRepository.save(new AuditLog(
                sourceAccount.getUser(),
                "TRANSFER_COMPLETED",
                "TRANSACTION",
                savedTransaction.getId().toString(),
                "Transfer of " + amount + " " + sourceAccount.getCurrency()
                        + " from " + sourceAccount.getAccountNumber()
                        + " to " + destinationAccount.getAccountNumber(),
                clientIp));

        return toTransferResponse(savedTransaction, sourceAccount, destinationAccount, false);
    }

    private TransferResponse handleIdempotentReplay(
            Transaction existing,
            UUID actorUserId,
            UUID requestedSourceAccountId,
            String requestedDestinationNumber,
            BigDecimal requestedAmount) {
        Account source = existing.getSourceAccount();
        Account destination = existing.getDestinationAccount();

        if (source == null || !source.getUser().getId().equals(actorUserId)) {
            throw new IdempotencyConflictException("Idempotency-Key already used");
        }

        boolean matchesSource = source.getId().equals(requestedSourceAccountId);
        boolean matchesDestination = destination != null && destination.getAccountNumber().equals(requestedDestinationNumber);
        boolean matchesAmount = existing.getAmount().compareTo(requestedAmount) == 0;

        if (!matchesSource || !matchesDestination || !matchesAmount) {
            throw new IdempotencyConflictException(
                    "Idempotency-Key already used with different transfer parameters");
        }

        return toTransferResponse(existing, source, destination, true);
    }

    private TransferResponse toTransferResponse(
            Transaction tx,
            Account source,
            Account destination,
            boolean idempotentReplay) {
        return new TransferResponse(
                tx.getId(),
                tx.getIdempotencyKey(),
                tx.getType(),
                tx.getStatus(),
                source.getId(),
                source.getAccountNumber(),
                destination.getAccountNumber(),
                tx.getAmount(),
                tx.getCurrency(),
                tx.getDescription(),
                source.getBalance(),
                tx.getCreatedAt(),
                idempotentReplay);
    }

    private String normalizeDescription(String description) {
        if (description == null || description.isBlank()) {
            return null;
        }
        return description.trim();
    }
}
