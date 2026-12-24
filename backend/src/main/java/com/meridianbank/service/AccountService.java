package com.meridianbank.service;

import com.meridianbank.dto.AccountSummaryResponse;
import com.meridianbank.dto.PagedResponse;
import com.meridianbank.dto.TransactionResponse;
import com.meridianbank.entity.Account;
import com.meridianbank.entity.Transaction;
import com.meridianbank.repository.AccountRepository;
import com.meridianbank.repository.TransactionRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountService {

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;

    public AccountService(
            AccountRepository accountRepository,
            TransactionRepository transactionRepository) {
        this.accountRepository = accountRepository;
        this.transactionRepository = transactionRepository;
    }

    @Transactional(readOnly = true)
    public List<AccountSummaryResponse> getUserAccounts(UUID userId) {
        return accountRepository.findByUserId(userId).stream()
                .map(this::toAccountSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public AccountSummaryResponse getUserAccount(UUID userId, UUID accountId) {
        Account account = accountRepository.findByIdAndUserId(accountId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Account not found"));
        return toAccountSummary(account);
    }

    @Transactional(readOnly = true)
    public PagedResponse<TransactionResponse> getAccountTransactions(
            UUID userId,
            UUID accountId,
            int page,
            int size) {
        accountRepository.findByIdAndUserId(accountId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Account not found"));

        int safePage = Math.max(0, page);
        int safeSize = Math.min(Math.max(1, size), 100);

        Page<Transaction> txPage = transactionRepository.findByAccountId(
                accountId,
                PageRequest.of(safePage, safeSize));

        List<TransactionResponse> content = txPage.getContent().stream()
                .map(tx -> toTransactionResponse(tx, accountId))
                .toList();

        return new PagedResponse<>(
                content,
                txPage.getNumber(),
                txPage.getSize(),
                txPage.getTotalElements(),
                txPage.getTotalPages());
    }

    private AccountSummaryResponse toAccountSummary(Account account) {
        return new AccountSummaryResponse(
                account.getId(),
                account.getAccountNumber(),
                account.getCurrency(),
                account.getBalance(),
                account.getStatus());
    }

    private TransactionResponse toTransactionResponse(Transaction tx, UUID viewerAccountId) {
        Account source = tx.getSourceAccount();
        Account destination = tx.getDestinationAccount();
        boolean outgoing = source != null && source.getId().equals(viewerAccountId);

        return new TransactionResponse(
                tx.getId(),
                tx.getIdempotencyKey(),
                tx.getType(),
                outgoing ? "OUTGOING" : "INCOMING",
                source != null ? source.getId() : null,
                source != null ? source.getAccountNumber() : null,
                destination != null ? destination.getId() : null,
                destination != null ? destination.getAccountNumber() : null,
                tx.getAmount(),
                tx.getCurrency(),
                tx.getStatus(),
                tx.getDescription(),
                tx.getCreatedAt());
    }
}
