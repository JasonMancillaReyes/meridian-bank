package com.meridianbank;

import static org.assertj.core.api.Assertions.assertThat;

import com.meridianbank.repository.AccountRepository;
import com.meridianbank.repository.AuditLogRepository;
import com.meridianbank.repository.TransactionRepository;
import com.meridianbank.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class MeridianBankApplicationTests {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Test
    void contextLoadsAndRepositoriesAreWired() {
        assertThat(userRepository).isNotNull();
        assertThat(accountRepository).isNotNull();
        assertThat(transactionRepository).isNotNull();
        assertThat(auditLogRepository).isNotNull();
    }
}
