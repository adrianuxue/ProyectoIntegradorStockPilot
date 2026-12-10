package com.example.stockpilotbackend.service;

import com.example.stockpilotbackend.dto.CategoryRequest;
import com.example.stockpilotbackend.dto.CategoryResponse;
import com.example.stockpilotbackend.entity.Category;
import com.example.stockpilotbackend.exception.DuplicateResourceException;
import com.example.stockpilotbackend.exception.ResourceNotFoundException;
import com.example.stockpilotbackend.repository.CategoryRepository;
import com.example.stockpilotbackend.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    @Transactional(readOnly = true)
    public List<CategoryResponse> listAll() {
        return categoryRepository.findAll().stream()
                .map(category -> CategoryResponse.from(category, countProducts(category.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public CategoryResponse getById(Long id) {
        Category category = findCategory(id);
        return CategoryResponse.from(category, countProducts(id));
    }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        if (categoryRepository.existsByNameIgnoreCase(request.name())) {
            throw new DuplicateResourceException("Ya existe una categoría con ese nombre: " + request.name());
        }
        Category category = new Category();
        applyRequest(category, request);
        return CategoryResponse.from(categoryRepository.save(category), 0);
    }

    @Transactional
    public CategoryResponse update(Long id, CategoryRequest request) {
        Category category = findCategory(id);
        if (categoryRepository.existsByNameIgnoreCaseAndIdNot(request.name(), id)) {
            throw new DuplicateResourceException("Ya existe una categoría con ese nombre: " + request.name());
        }
        applyRequest(category, request);
        return CategoryResponse.from(category, countProducts(id));
    }

    @Transactional
    public void delete(Long id) {
        Category category = findCategory(id);
        if (productRepository.existsByCategoryId(id)) {
            throw new DuplicateResourceException("No puedes eliminar una categoría que tiene productos asociados");
        }
        categoryRepository.delete(category);
    }

    private void applyRequest(Category category, CategoryRequest request) {
        category.setName(request.name());
        category.setDescription(request.description());
    }

    private long countProducts(Long categoryId) {
        return productRepository.countByCategoryId(categoryId);
    }

    private Category findCategory(Long id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("La categoría no existe: " + id));
    }
}
