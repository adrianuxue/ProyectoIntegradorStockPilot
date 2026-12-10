package com.example.stockpilotbackend.dto;

public record AuthResponse(
        String token,
        UserResponse user
) {
}
