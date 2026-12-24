package com.meridianbank.controller;

import com.meridianbank.config.AuthenticatedUser;
import com.meridianbank.config.CookieService;
import com.meridianbank.dto.AuthResponse;
import com.meridianbank.dto.LoginRequest;
import com.meridianbank.dto.MeResponse;
import com.meridianbank.dto.RegisterRequest;
import com.meridianbank.service.AccountInactiveException;
import com.meridianbank.service.AuthService;
import com.meridianbank.service.AuthService.AuthSessionResult;
import com.meridianbank.service.InvalidCredentialsException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final CookieService cookieService;

    public AuthController(AuthService authService, CookieService cookieService) {
        this.authService = authService;
        this.cookieService = cookieService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest servletRequest) {
        AuthSessionResult session = authService.register(request, extractClientIp(servletRequest));
        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.SET_COOKIE, cookieService.buildAccessCookie(session.response().accessToken()).toString())
                .header(HttpHeaders.SET_COOKIE, cookieService.buildRefreshCookie(session.rawRefreshToken()).toString())
                .body(session.response());
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest servletRequest) {
        AuthSessionResult session = authService.login(request, extractClientIp(servletRequest));
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookieService.buildAccessCookie(session.response().accessToken()).toString())
                .header(HttpHeaders.SET_COOKIE, cookieService.buildRefreshCookie(session.rawRefreshToken()).toString())
                .body(session.response());
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse) {
        String rawRefreshToken = cookieService
                .extractCookie(servletRequest, CookieService.REFRESH_COOKIE_NAME)
                .orElse(null);
        try {
            AuthSessionResult session = authService.refresh(rawRefreshToken, extractClientIp(servletRequest));
            return ResponseEntity.ok()
                    .header(HttpHeaders.SET_COOKIE, cookieService.buildAccessCookie(session.response().accessToken()).toString())
                    .header(HttpHeaders.SET_COOKIE, cookieService.buildRefreshCookie(session.rawRefreshToken()).toString())
                    .body(session.response());
        } catch (InvalidCredentialsException | AccountInactiveException ex) {
            servletResponse.addHeader(HttpHeaders.SET_COOKIE, cookieService.clearAccessCookie().toString());
            servletResponse.addHeader(HttpHeaders.SET_COOKIE, cookieService.clearRefreshCookie().toString());
            throw ex;
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest servletRequest) {
        String rawRefreshToken = cookieService
                .extractCookie(servletRequest, CookieService.REFRESH_COOKIE_NAME)
                .orElse(null);
        authService.logout(rawRefreshToken, extractClientIp(servletRequest));
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, cookieService.clearAccessCookie().toString())
                .header(HttpHeaders.SET_COOKIE, cookieService.clearRefreshCookie().toString())
                .build();
    }

    @GetMapping("/me")
    public ResponseEntity<MeResponse> me(@AuthenticationPrincipal AuthenticatedUser currentUser) {
        return ResponseEntity.ok(authService.getCurrentUser(currentUser.id()));
    }

    private String extractClientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        String ip;
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            ip = forwardedFor.split(",")[0].trim();
        } else {
            ip = request.getRemoteAddr();
        }
        if (ip == null) {
            return null;
        }
        return ip.length() > 45 ? ip.substring(0, 45) : ip;
    }
}
