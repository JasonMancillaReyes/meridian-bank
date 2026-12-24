package com.meridianbank;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.meridianbank.entity.Account;
import com.meridianbank.entity.AuditLog;
import com.meridianbank.entity.User;
import com.meridianbank.repository.AccountRepository;
import com.meridianbank.repository.AuditLogRepository;
import com.meridianbank.repository.RefreshTokenRepository;
import com.meridianbank.repository.TransactionRepository;
import com.meridianbank.repository.UserRepository;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthFlowIntegrationTest {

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

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void cleanDatabase() {
        auditLogRepository.deleteAll();
        refreshTokenRepository.deleteAll();
        transactionRepository.deleteAll();
        accountRepository.deleteAll();
        userRepository.deleteAll();
    }

    @Test
    void registerCreatesUserInitialAccountAuditLogAndReturnsJwt() throws Exception {
        String payload = """
                {
                  "fullName": "Ada Lovelace",
                  "email": "Ada.Lovelace@Example.com",
                  "password": "StrongPassword123!"
                }
                """;

        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").isString())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.expiresIn").value(900))
                .andExpect(jsonPath("$.user.email").value("ada.lovelace@example.com"))
                .andExpect(jsonPath("$.user.fullName").value("Ada Lovelace"))
                .andExpect(jsonPath("$.user.role").value("USER"))
                .andExpect(jsonPath("$.accounts.length()").value(1))
                .andExpect(jsonPath("$.accounts[0].currency").value("USD"))
                .andExpect(jsonPath("$.accounts[0].balance").value(1000.0))
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        assertThat(json.get("accessToken").asText()).isNotBlank();

        User savedUser = userRepository.findByEmail("ada.lovelace@example.com").orElseThrow();
        assertThat(savedUser.getPasswordHash()).isNotEqualTo("StrongPassword123!");
        assertThat(passwordEncoder.matches("StrongPassword123!", savedUser.getPasswordHash())).isTrue();

        List<Account> accounts = accountRepository.findByUserId(savedUser.getId());
        assertThat(accounts).hasSize(1);
        assertThat(accounts.get(0).getAccountNumber()).startsWith("MB-");
        assertThat(accounts.get(0).getBalance()).isEqualByComparingTo(new BigDecimal("1000.0000"));

        List<AuditLog> logs = auditLogRepository.findAll();
        assertThat(logs).hasSize(1);
        assertThat(logs.get(0).getAction()).isEqualTo("USER_REGISTERED");
        assertThat(logs.get(0).getActorUser().getId()).isEqualTo(savedUser.getId());
    }

    @Test
    void registerRejectsDuplicateEmailCaseInsensitive() throws Exception {
        registerSampleUser("grace@example.com");

        String duplicatePayload = """
                {
                  "fullName": "Grace Duplicate",
                  "email": "GRACE@EXAMPLE.COM",
                  "password": "AnotherPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(duplicatePayload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void registerReturnsFieldErrorsWhenInvalid() throws Exception {
        String invalidPayload = """
                {
                  "fullName": "",
                  "email": "not-an-email",
                  "password": "short"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.fullName").exists())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.password").exists());
    }

    @Test
    void loginReturnsJwtAndRecordsAuditLog() throws Exception {
        registerSampleUser("alan@example.com");

        String loginPayload = """
                {
                  "email": "ALAN@example.com",
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isString())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.user.email").value("alan@example.com"))
                .andExpect(jsonPath("$.accounts.length()").value(1));

        List<AuditLog> logs = auditLogRepository.findAll();
        assertThat(logs).extracting(AuditLog::getAction)
                .containsExactlyInAnyOrder("USER_REGISTERED", "USER_LOGIN");
    }

    @Test
    void loginRejectsWrongPasswordAndUnknownEmail() throws Exception {
        registerSampleUser("linus@example.com");

        String wrongPassword = """
                {
                  "email": "linus@example.com",
                  "password": "WrongPassword999!"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(wrongPassword))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        String unknownEmail = """
                {
                  "email": "nobody@example.com",
                  "password": "StrongPassword123!"
                }
                """;

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(unknownEmail))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void meRejectsMissingAndInvalidTokens() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer not.a.valid.jwt"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void meReturnsAuthenticatedUserAndAccountsWithValidJwt() throws Exception {
        String token = registerSampleUser("margaret@example.com");

        mockMvc.perform(get("/api/v1/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value("margaret@example.com"))
                .andExpect(jsonPath("$.accounts.length()").value(1))
                .andExpect(jsonPath("$.accounts[0].currency").value("USD"))
                .andExpect(jsonPath("$.accounts[0].balance").value(1000.0));
    }

    private String registerSampleUser(String email) throws Exception {
        String payload = """
                {
                  "fullName": "Test User",
                  "email": "%s",
                  "password": "StrongPassword123!"
                }
                """.formatted(email);

        MvcResult result = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }
}
