package com.example.stockpilotbackend.dto;

import com.example.stockpilotbackend.entity.Category;

public record CategoryResponse(
        Long id,
        String name,
        String description,
        long productCount
) {
    public static CategoryResponse from(Category category, long productCount) {
        return new CategoryResponse(category.getId(), category.getName(), category.getDescription(), productCount);
    }
}
