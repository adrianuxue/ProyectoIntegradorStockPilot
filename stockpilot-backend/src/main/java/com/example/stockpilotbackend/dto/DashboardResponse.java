package com.example.stockpilotbackend.dto;

import java.math.BigDecimal;
import java.util.List;

public record DashboardResponse(
        long totalProducts,
        long totalCategories,
        long lowStockCount,
        BigDecimal inventoryValue,
        long inflowCount,
        long outflowCount,
        int inflowQuantity,
        int outflowQuantity,
        List<MovementResponse> recentMovements
) {
}
