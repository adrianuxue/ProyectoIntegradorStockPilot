package com.example.stockpilotbackend.dto;

import com.example.stockpilotbackend.entity.InventoryMovement;
import com.fasterxml.jackson.annotation.JsonFormat;

import java.time.LocalDateTime;

public record MovementResponse(
        Long id,
        Long productId,
        String productName,
        String type,
        Integer quantity,
        String description,
        String username,
        @JsonFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss") LocalDateTime createdAt
) {
    public static MovementResponse from(InventoryMovement movement) {
        return new MovementResponse(
                movement.getId(),
                movement.getProduct().getId(),
                movement.getProduct().getName(),
                movement.getType().name(),
                movement.getQuantity(),
                movement.getDescription(),
                movement.getUser().getName(),
                movement.getCreatedAt());
    }
}
