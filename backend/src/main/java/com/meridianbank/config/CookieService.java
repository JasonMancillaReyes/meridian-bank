package com.meridianbank.config;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

@Service
public class CookieService {

    public static final String ACCESS_COOKIE_NAME = "mb_access_token";
    public static final String REFRESH_COOKIE_NAME = "mb_refresh_token";
    private static final String ACCESS_COOKIE_PATH = "/";
    private static final String REFRESH_COOKIE_PATH = "/api/v1/auth";

    private final boolean secure;
    private final String sameSite;
    private final long accessMaxAgeSeconds;
    private final long refreshMaxAgeSeconds;

    public CookieService(
            @Value("${app.cookie.secure:false}") boolean secure,
            @Value("${app.cookie.same-site:Lax}") String sameSite,
            @Value("${app.jwt.expiration-seconds:900}") long accessMaxAgeSeconds,
            @Value("${app.jwt.refresh-expiration-seconds:604800}") long refreshMaxAgeSeconds) {
        this.secure = secure;
        this.sameSite = sameSite;
        this.accessMaxAgeSeconds = accessMaxAgeSeconds;
        this.refreshMaxAgeSeconds = refreshMaxAgeSeconds;
    }

    public ResponseCookie buildAccessCookie(String accessToken) {
        return ResponseCookie.from(ACCESS_COOKIE_NAME, accessToken)
                .httpOnly(true)
                .secure(secure)
                .sameSite(sameSite)
                .path(ACCESS_COOKIE_PATH)
                .maxAge(Duration.ofSeconds(accessMaxAgeSeconds))
                .build();
    }

    public ResponseCookie buildRefreshCookie(String refreshToken) {
        return ResponseCookie.from(REFRESH_COOKIE_NAME, refreshToken)
                .httpOnly(true)
                .secure(secure)
                .sameSite(sameSite)
                .path(REFRESH_COOKIE_PATH)
                .maxAge(Duration.ofSeconds(refreshMaxAgeSeconds))
                .build();
    }

    public ResponseCookie clearAccessCookie() {
        return ResponseCookie.from(ACCESS_COOKIE_NAME, "")
                .httpOnly(true)
                .secure(secure)
                .sameSite(sameSite)
                .path(ACCESS_COOKIE_PATH)
                .maxAge(Duration.ZERO)
                .build();
    }

    public ResponseCookie clearRefreshCookie() {
        return ResponseCookie.from(REFRESH_COOKIE_NAME, "")
                .httpOnly(true)
                .secure(secure)
                .sameSite(sameSite)
                .path(REFRESH_COOKIE_PATH)
                .maxAge(Duration.ZERO)
                .build();
    }

    public Optional<String> extractCookie(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        for (Cookie cookie : cookies) {
            if (name.equals(cookie.getName()) && cookie.getValue() != null && !cookie.getValue().isBlank()) {
                return Optional.of(cookie.getValue());
            }
        }
        return Optional.empty();
    }
}
