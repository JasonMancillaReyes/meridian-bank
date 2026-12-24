package com.meridianbank;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.meridianbank.entity.Account;
import com.meridianbank.entity.AuditLog;
import com.meridianbank.repository.AccountRepository;
import com.meridianbank.repository.AuditLogRepository;
import com.meridianbank.repository.RefreshTokenRepository;
import com.meridianbank.repository.TransactionRepository;
import com.meridianbank.repository.UserRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TransferAndAccountIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @BeforeEach
    void cleanDatabase() {
        auditLogRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        transactionRepository.deleteAll();
        accountRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void accountsEndpointsEnforceOwnershipIsolation() throws Exception {
        TestParty alice = registerUser("alice@example.com");
        TestParty bob = registerUser("bob@example.com");

        mockMvc.perform(get("/api/v1/accounts")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(alice.accountId().toString()));

        mockMvc.perform(get("/api/v1/accounts/{accountId}", bob.accountId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token()))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/v1/accounts/{accountId}/transactions", bob.accountId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token()))
                .andExpect(status().isNotFound());
    }

    @Test
    void transferSucceedsUpdatesBalancesIncrementsVersionAndCreatesAuditLog() throws Exception {
        TestParty alice = registerUser("alice@example.com");
        TestParty bob = registerUser("bob@example.com");

        String payload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "%s",
                  "amount": 250.50,
                  "description": "Rent split"
                }
                """.formatted(alice.accountId(), bob.accountNumber());

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "tx-key-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.idempotencyKey").value("tx-key-001"))
                .andExpect(jsonPath("$.type").value("TRANSFER"))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.amount").value(250.5))
                .andExpect(jsonPath("$.sourceBalanceAfter").value(749.5))
                .andExpect(jsonPath("$.idempotentReplay").value(false));

        Account aliceUpdated = accountRepository.findById(alice.accountId()).orElseThrow();
        Account bobUpdated = accountRepository.findById(bob.accountId()).orElseThrow();

        assertThat(aliceUpdated.getBalance()).isEqualByComparingTo(new BigDecimal("749.5000"));
        assertThat(aliceUpdated.getVersion()).isEqualTo(1L);
        assertThat(bobUpdated.getBalance()).isEqualByComparingTo(new BigDecimal("1250.5000"));
        assertThat(bobUpdated.getVersion()).isEqualTo(1L);

        List<AuditLog> logs = auditLogRepository.findAll();
        assertThat(logs).extracting(AuditLog::getAction).contains("TRANSFER_COMPLETED");
    }

    @Test
    void transferWithSameIdempotencyKeyReplaysWithoutDoubleDebit() throws Exception {
        TestParty alice = registerUser("alice@example.com");
        TestParty bob = registerUser("bob@example.com");

        String payload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "%s",
                  "amount": 100.00,
                  "description": "Coffee"
                }
                """.formatted(alice.accountId(), bob.accountNumber());

        MvcResult first = mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "replay-key-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.idempotentReplay").value(false))
                .andReturn();

        String firstTxId = objectMapper.readTree(first.getResponse().getContentAsString())
                .get("transactionId").asText();

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "replay-key-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transactionId").value(firstTxId))
                .andExpect(jsonPath("$.idempotentReplay").value(true))
                .andExpect(jsonPath("$.sourceBalanceAfter").value(900.0));

        Account aliceUpdated = accountRepository.findById(alice.accountId()).orElseThrow();
        Account bobUpdated = accountRepository.findById(bob.accountId()).orElseThrow();

        assertThat(aliceUpdated.getBalance()).isEqualByComparingTo(new BigDecimal("900.0000"));
        assertThat(bobUpdated.getBalance()).isEqualByComparingTo(new BigDecimal("1100.0000"));
        assertThat(transactionRepository.count()).isEqualTo(1L);
    }

    @Test
    void transferWithSameIdempotencyKeyAndDifferentPayloadReturnsConflict() throws Exception {
        TestParty alice = registerUser("alice@example.com");
        TestParty bob = registerUser("bob@example.com");

        String firstPayload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "%s",
                  "amount": 50.00
                }
                """.formatted(alice.accountId(), bob.accountNumber());

        String differentPayload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "%s",
                  "amount": 75.00
                }
                """.formatted(alice.accountId(), bob.accountNumber());

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "conflict-key-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(firstPayload))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "conflict-key-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(differentPayload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void transferWithoutIdempotencyKeyReturnsBadRequest() throws Exception {
        TestParty alice = registerUser("alice@example.com");
        TestParty bob = registerUser("bob@example.com");

        String payload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "%s",
                  "amount": 25.00
                }
                """.formatted(alice.accountId(), bob.accountNumber());

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void transferRejectsInsufficientFundsSelfTransferAndUnownedSource() throws Exception {
        TestParty alice = registerUser("alice@example.com");
        TestParty bob = registerUser("bob@example.com");

        String insufficientPayload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "%s",
                  "amount": 5000.00
                }
                """.formatted(alice.accountId(), bob.accountNumber());

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "err-key-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(insufficientPayload))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.status").value(422));

        String selfPayload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "%s",
                  "amount": 10.00
                }
                """.formatted(alice.accountId(), alice.accountNumber());

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "err-key-2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(selfPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        String unownedSourcePayload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "%s",
                  "amount": 10.00
                }
                """.formatted(bob.accountId(), alice.accountNumber());

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "err-key-3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(unownedSourcePayload))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        String unknownDestPayload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "MB-000000000000",
                  "amount": 10.00
                }
                """.formatted(alice.accountId());

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "err-key-4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(unknownDestPayload))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        assertThat(accountRepository.findById(alice.accountId()).orElseThrow().getBalance())
                .isEqualByComparingTo(new BigDecimal("1000.0000"));
        assertThat(accountRepository.findById(bob.accountId()).orElseThrow().getBalance())
                .isEqualByComparingTo(new BigDecimal("1000.0000"));
    }

    @Test
    void transactionHistoryShowsDirectionAndPaginationForBothParties() throws Exception {
        TestParty alice = registerUser("alice@example.com");
        TestParty bob = registerUser("bob@example.com");

        String payload = """
                {
                  "sourceAccountId": "%s",
                  "destinationAccountNumber": "%s",
                  "amount": 120.00,
                  "description": "Invoice #42"
                }
                """.formatted(alice.accountId(), bob.accountNumber());

        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .header("Idempotency-Key", "history-key-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/accounts/{accountId}/transactions", alice.accountId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice.token())
                        .param("page", "0")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].direction").value("OUTGOING"))
                .andExpect(jsonPath("$.content[0].destinationAccountNumber").value(bob.accountNumber()))
                .andExpect(jsonPath("$.content[0].amount").value(120.0));

        mockMvc.perform(get("/api/v1/accounts/{accountId}/transactions", bob.accountId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + bob.token())
                        .param("page", "0")
                        .param("size", "10"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].direction").value("INCOMING"))
                .andExpect(jsonPath("$.content[0].sourceAccountNumber").value(alice.accountNumber()))
                .andExpect(jsonPath("$.content[0].amount").value(120.0));
    }

    @Test
    void optimisticLockingRejectsStaleAccountUpdate() throws Exception {
        TestParty alice = registerUser("alice@example.com");

        Account snapshot1 = accountRepository.findById(alice.accountId()).orElseThrow();
        Account snapshot2 = accountRepository.findById(alice.accountId()).orElseThrow();

        snapshot1.credit(new BigDecimal("50.00"));
        accountRepository.saveAndFlush(snapshot1);

        snapshot2.debit(new BigDecimal("25.00"));
        assertThatThrownBy(() -> accountRepository.saveAndFlush(snapshot2))
                .isInstanceOf(ObjectOptimisticLockingFailureException.class);
    }

    private TestParty registerUser(String email) throws Exception {
        String payload = """
                {
                  "fullName": "User %s",
                  "email": "%s",
                  "password": "StrongPassword123!"
                }
                """.formatted(email, email);

        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        String token = json.get("accessToken").asText();
        UUID accountId = UUID.fromString(json.get("accounts").get(0).get("id").asText());
        String accountNumber = json.get("accounts").get(0).get("accountNumber").asText();
        return new TestParty(token, accountId, accountNumber);
    }

    private record TestParty(String token, UUID accountId, String accountNumber) {
    }
}
