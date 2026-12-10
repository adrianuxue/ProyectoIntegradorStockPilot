package com.example.stockpilotbackend.controller;

import com.example.stockpilotbackend.dto.DashboardResponse;
import com.example.stockpilotbackend.service.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
@Tag(name = "Dashboard", description = "Métricas de resumen del inventario")
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/resumen")
    @Operation(summary = "Obtiene las métricas de resumen del inventario")
    public DashboardResponse summary() {
        return dashboardService.getSummary();
    }
}
