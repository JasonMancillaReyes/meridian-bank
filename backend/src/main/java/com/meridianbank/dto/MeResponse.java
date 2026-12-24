package com.meridianbank.dto;

import java.util.List;

public record MeResponse(
        UserResponse user,
        List<AccountSummaryResponse> accounts) {
}
