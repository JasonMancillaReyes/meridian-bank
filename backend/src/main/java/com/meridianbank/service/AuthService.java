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
import com.meridianbank.entity.RefreshToken;
import com.meridianbank.entity.User;
import com.meridianbank.repository.AccountRepository;
import com.meridianbank.repository.AuditLogRepository;
import com.meridianbank.repository.RefreshTokenRepository;
import com.meridianbank.repository.UserRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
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
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final BigDecimal initialAccountBalance;
    private final long refreshExpirationSeconds;
    private final SecureRandom secureRandom = new SecureRandom();

    public AuthService(
            UserRepository userRepository,
            AccountRepository accountRepository,
            AuditLogRepository auditLogRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            @Value("${app.account.initial-balance:1000.0000}") BigDecimal initialAccountBalance,
            @Value("${app.jwt.refresh-expiration-seconds:604800}") long refreshExpirationSeconds) {
        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.auditLogRepository = auditLogRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.initialAccountBalance = initialAccountBalance.setScale(4, RoundingMode.HALF_UP);
        this.refreshExpirationSeconds = refreshExpirationSeconds;
    }

    public record AuthSessionResult(AuthResponse response, String rawRefreshToken) {
    }

    @Transactional
    public AuthSessionResult register(RegisterRequest request, String clientIp) {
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

        String accessToken = jwtService.generateToken(savedUser);
        String rawRefreshToken = issueRefreshToken(savedUser);
        AuthResponse response = new AuthResponse(
                accessToken,
                TOKEN_TYPE,
                jwtService.getExpirationSeconds(),
                toUserResponse(savedUser),
                List.of(toAccountSummary(savedAccount)));
        return new AuthSessionResult(response, rawRefreshToken);
    }

    @Transactional
    public AuthSessionResult login(LoginRequest request, String clientIp) {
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
                "User authenticated via HttpOnly cookies",
                clientIp));

        List<AccountSummaryResponse> accounts = accountRepository.findByUserId(user.getId()).stream()
                .map(this::toAccountSummary)
                .toList();

        String accessToken = jwtService.generateToken(user);
        String rawRefreshToken = issueRefreshToken(user);
        AuthResponse response = new AuthResponse(
                accessToken,
                TOKEN_TYPE,
                jwtService.getExpirationSeconds(),
                toUserResponse(user),
                accounts);
        return new AuthSessionResult(response, rawRefreshToken);
    }

    @Transactional(noRollbackFor = InvalidCredentialsException.class)
    public AuthSessionResult refresh(String rawRefreshToken, String clientIp) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new InvalidCredentialsException("Invalid or expired refresh token");
        }

        String tokenHash = sha256Hex(rawRefreshToken);
        RefreshToken existing = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new InvalidCredentialsException("Invalid or expired refresh token"));

        Instant now = Instant.now();
        User user = existing.getUser();

        if (existing.isRevoked()) {
            refreshTokenRepository.revokeAllActiveByUserId(user.getId(), now);
            auditLogRepository.save(new AuditLog(
                    user,
                    "REFRESH_TOKEN_REUSE_DETECTED",
                    "USER",
                    user.getId().toString(),
                    "Revoked refresh token reused; all active sessions revoked",
                    clientIp));
            throw new InvalidCredentialsException("Refresh token reuse detected");
        }

        if (existing.isExpired(now)) {
            existing.revoke(now, null);
            refreshTokenRepository.save(existing);
            throw new InvalidCredentialsException("Refresh token expired");
        }

        if (!ACTIVE_STATUS.equals(user.getStatus())) {
            existing.revoke(now, null);
            refreshTokenRepository.save(existing);
            throw new AccountInactiveException("User account is not active");
        }

        String newRawRefreshToken = generateOpaqueToken();
        String newTokenHash = sha256Hex(newRawRefreshToken);
        existing.revoke(now, newTokenHash);
        refreshTokenRepository.save(existing);
        refreshTokenRepository.save(new RefreshToken(
                user,
                newTokenHash,
                now.plusSeconds(refreshExpirationSeconds)));

        List<AccountSummaryResponse> accounts = accountRepository.findByUserId(user.getId()).stream()
                .map(this::toAccountSummary)
                .toList();

        String accessToken = jwtService.generateToken(user);
        AuthResponse response = new AuthResponse(
                accessToken,
                TOKEN_TYPE,
                jwtService.getExpirationSeconds(),
                toUserResponse(user),
                accounts);
        return new AuthSessionResult(response, newRawRefreshToken);
    }

    @Transactional
    public void logout(String rawRefreshToken, String clientIp) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        String tokenHash = sha256Hex(rawRefreshToken);
        Optional<RefreshToken> optionalToken = refreshTokenRepository.findByTokenHash(tokenHash);
        if (optionalToken.isEmpty()) {
            return;
        }
        RefreshToken token = optionalToken.get();
        if (!token.isRevoked()) {
            token.revoke(Instant.now(), null);
            refreshTokenRepository.save(token);
            auditLogRepository.save(new AuditLog(
                    token.getUser(),
                    "USER_LOGOUT",
                    "USER",
                    token.getUser().getId().toString(),
                    "Refresh token revoked on logout",
                    clientIp));
        }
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

    private String issueRefreshToken(User user) {
        String rawToken = generateOpaqueToken();
        String hash = sha256Hex(rawToken);
        Instant expiresAt = Instant.now().plusSeconds(refreshExpirationSeconds);
        refreshTokenRepository.save(new RefreshToken(user, hash, expiresAt));
        return rawToken;
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[32];
        secureRandom.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm not available", ex);
        }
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
