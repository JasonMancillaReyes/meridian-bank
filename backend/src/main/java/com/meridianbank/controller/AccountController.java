package com.meridianbank.controller;

import com.meridianbank.config.AuthenticatedUser;
import com.meridianbank.dto.AccountSummaryResponse;
import com.meridianbank.dto.PagedResponse;
import com.meridianbank.dto.TransactionResponse;
import com.meridianbank.service.AccountService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/accounts")
public class AccountController {

    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping
    public ResponseEntity<List<AccountSummaryResponse>> listAccounts(
            @AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(accountService.getUserAccounts(currentUser.id()));
    }

    @GetMapping("/{accountId}")
    public ResponseEntity<AccountSummaryResponse> getAccount(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable UUID accountId) {
        return ResponseEntity.ok(accountService.getUserAccount(currentUser.id(), accountId));
    }

    @GetMapping("/{accountId}/transactions")
    public ResponseEntity<PagedResponse<TransactionResponse>> listAccountTransactions(
            @AuthenticationPrincipal AuthenticatedUser currentUser,
            @PathVariable UUID accountId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(accountService.getAccountTransactions(currentUser.id(), accountId, page, size));
    }
}
