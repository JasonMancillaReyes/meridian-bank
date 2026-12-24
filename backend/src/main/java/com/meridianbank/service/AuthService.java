package com.meridianbank.service;

import com.meridianbank.config.JwtService;
import com.meridianbank.dto.AccountSummaryResponse;
import com.meridianbank.dto.AuthResponse;
import com.meridianbank.dto.LoginRequest;
import com.meridianbank.dto.MeResponse;
import com.meridianbank.dto.RegisterRequest;
import com.meridianbank.dto.UserResponse;
import com.meridianbank.entity.Account;
import com.meridianbank.entity.AuditLog;
import com.meridianbank.entity.User;
import com.meridianbank.repository.AccountRepository;
import com.meridianbank.repository.AuditLogRepository;
import com.meridianbank.repository.UserRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private static final String DEFAULT_ROLE = "USER";
    private static final String ACTIVE_STATUS = "ACTIVE";
    private static final String DEFAULT_CURRENCY = "USD";
    private static final String TOKEN_TYPE = "Bearer";

    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final BigDecimal initialAccountBalance;
    private final SecureRandom secureRandom = new SecureRandom();

    public AuthService(
            UserRepository userRepository,
            AccountRepository accountRepository,
            AuditLogRepository auditLogRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            @Value("${app.account.initial-balance:1000.0000}") BigDecimal initialAccountBalance) {
        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.auditLogRepository = auditLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.initialAccountBalance = initialAccountBalance.setScale(4, RoundingMode.HALF_UP);
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, String clientIp) {
        String normalizedEmail = normalizeEmail(request.email());
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new EmailAlreadyExistsException("An account with this email already exists");
        }

        User user = new User(
                normalizedEmail,
                passwordEncoder.encode(request.password()),
                request.fullName().trim(),
                DEFAULT_ROLE,
                ACTIVE_STATUS);
        User savedUser = userRepository.save(user);

        Account initialAccount = new Account(
                savedUser,
                generateUniqueAccountNumber(),
                DEFAULT_CURRENCY,
                initialAccountBalance,
                ACTIVE_STATUS);
        Account savedAccount = accountRepository.save(initialAccount);

        auditLogRepository.save(new AuditLog(
                savedUser,
                "USER_REGISTERED",
                "USER",
                savedUser.getId().toString(),
                "Initial account " + savedAccount.getAccountNumber() + " created",
                clientIp));

        String token = jwtService.generateToken(savedUser);
        return new AuthResponse(
                token,
                TOKEN_TYPE,
                jwtService.getExpirationSeconds(),
                toUserResponse(savedUser),
                List.of(toAccountSummary(savedAccount)));
    }

    @Transactional
    public AuthResponse login(LoginRequest request, String clientIp) {
        String normalizedEmail = normalizeEmail(request.email());
        User user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException("Invalid email or password");
        }

        if (!ACTIVE_STATUS.equals(user.getStatus())) {
            throw new AccountInactiveException("User account is not active");
        }

        auditLogRepository.save(new AuditLog(
                user,
                "USER_LOGIN",
                "USER",
                user.getId().toString(),
                "User authenticated via JWT",
                clientIp));

        List<AccountSummaryResponse> accounts = accountRepository.findByUserId(user.getId()).stream()
                .map(this::toAccountSummary)
                .toList();

        String token = jwtService.generateToken(user);
        return new AuthResponse(
                token,
                TOKEN_TYPE,
                jwtService.getExpirationSeconds(),
                toUserResponse(user),
                accounts);
    }

    @Transactional(readOnly = true)
    public MeResponse getCurrentUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new InvalidCredentialsException("User not found"));

        if (!ACTIVE_STATUS.equals(user.getStatus())) {
            throw new AccountInactiveException("User account is not active");
        }

        List<AccountSummaryResponse> accounts = accountRepository.findByUserId(user.getId()).stream()
                .map(this::toAccountSummary)
                .toList();

        return new MeResponse(toUserResponse(user), accounts);
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private String generateUniqueAccountNumber() {
        String candidate;
        do {
            StringBuilder digits = new StringBuilder(12);
            for (int i = 0; i < 12; i++) {
                digits.append(secureRandom.nextInt(10));
            }
            candidate = "MB-" + digits;
        } while (accountRepository.existsByAccountNumber(candidate));
        return candidate;
    }

    private UserResponse toUserResponse(User user) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getRole(),
                user.getStatus());
    }

    private AccountSummaryResponse toAccountSummary(Account account) {
        return new AccountSummaryResponse(
                account.getId(),
                account.getAccountNumber(),
                account.getCurrency(),
                account.getBalance(),
                account.getStatus());
    }
}
