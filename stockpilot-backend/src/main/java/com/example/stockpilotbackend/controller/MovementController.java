package com.example.stockpilotbackend.controller;

import com.example.stockpilotbackend.dto.MovementRequest;
import com.example.stockpilotbackend.dto.MovementResponse;
import com.example.stockpilotbackend.entity.MovementType;
import com.example.stockpilotbackend.exception.BusinessException;
import com.example.stockpilotbackend.service.MovementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/movimientos")
@RequiredArgsConstructor
@Tag(name = "Inventory Movements", description = "Movimientos de stock (entradas y salidas)")
public class MovementController {

    private final MovementService movementService;

    @GetMapping
    @Operation(summary = "Lista movimientos, del más reciente al más antiguo, con filtros opcionales por productId, type y rango de fechas")
    public List<MovementResponse> list(
            @RequestParam(required = false) Long productId,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo) {
        MovementType movementType = null;
        if (type != null && !type.isBlank()) {
            try {
                movementType = MovementType.valueOf(type);
            } catch (IllegalArgumentException e) {
                throw new BusinessException("El tipo de movimiento no es válido");
            }
        }
        return movementService.search(productId, movementType, dateFrom, dateTo);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obtiene un movimiento por id")
    public MovementResponse getById(@PathVariable Long id) {
        return movementService.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Registra un movimiento de stock (entrada o salida)")
    public MovementResponse create(@Valid @RequestBody MovementRequest request, Authentication authentication) {
        return movementService.create(request, authentication.getName());
    }
}
