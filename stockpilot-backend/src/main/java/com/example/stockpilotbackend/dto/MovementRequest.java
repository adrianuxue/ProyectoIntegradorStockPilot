package com.example.stockpilotbackend.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record MovementRequest(
        @NotNull(message = "El id del producto es obligatorio")
        Long productId,

        @NotBlank(message = "El tipo es obligatorio")
        @Pattern(regexp = "IN|OUT", message = "El tipo de movimiento no es válido")
        String type,

        @NotNull(message = "La cantidad es obligatoria")
        @Min(value = 1, message = "La cantidad debe ser mayor a 0")
        Integer quantity,

        String description
) {
}
