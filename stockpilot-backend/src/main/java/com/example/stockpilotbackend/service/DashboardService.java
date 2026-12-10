package com.example.stockpilotbackend.service;

import com.example.stockpilotbackend.dto.DashboardResponse;
import com.example.stockpilotbackend.dto.MovementResponse;
import com.example.stockpilotbackend.entity.MovementType;
import com.example.stockpilotbackend.repository.CategoryRepository;
import com.example.stockpilotbackend.repository.MovementRepository;
import com.example.stockpilotbackend.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final MovementRepository movementRepository;

    @Transactional(readOnly = true)
    public DashboardResponse getSummary() {
        long totalProducts = productRepository.count();
        long totalCategories = categoryRepository.count();
        long lowStockCount = productRepository.search(null, null, true).size();
        long inflowCount = movementRepository.countByType(MovementType.IN);
        long outflowCount = movementRepository.countByType(MovementType.OUT);
        int inflowQuantity = movementRepository.sumQuantityByType(MovementType.IN);
        int outflowQuantity = movementRepository.sumQuantityByType(MovementType.OUT);
        BigDecimal inventoryValue = productRepository.findAll().stream()
                .map(product -> product.getPrice().multiply(BigDecimal.valueOf(product.getCurrentStock())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new DashboardResponse(
                totalProducts,
                totalCategories,
                lowStockCount,
                inventoryValue,
                inflowCount,
                outflowCount,
                inflowQuantity,
                outflowQuantity,
                movementRepository.findAllByOrderByIdDesc().stream()
                        .limit(5)
                        .map(MovementResponse::from)
                        .toList());
    }
}
