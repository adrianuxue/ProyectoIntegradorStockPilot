package com.example.stockpilotbackend.service;

import com.example.stockpilotbackend.dto.ProductRequest;
import com.example.stockpilotbackend.dto.ProductResponse;
import com.example.stockpilotbackend.entity.Category;
import com.example.stockpilotbackend.entity.Product;
import com.example.stockpilotbackend.exception.BusinessException;
import com.example.stockpilotbackend.exception.ResourceNotFoundException;
import com.example.stockpilotbackend.repository.CategoryRepository;
import com.example.stockpilotbackend.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;

    @Transactional(readOnly = true)
    public List<ProductResponse> search(String search, Long categoryId, boolean lowStock) {
        String normalizedSearch = (search == null || search.isBlank()) ? null : search;
        return productRepository.search(normalizedSearch, categoryId, lowStock).stream()
                .map(ProductResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductResponse getById(Long id) {
        return ProductResponse.from(findProduct(id));
    }

    @Transactional
    public ProductResponse create(ProductRequest request) {
        Category category = resolveCategory(request.categoryId());
        Product product = new Product();
        applyRequest(product, request, category);
        return ProductResponse.from(productRepository.save(product));
    }

    @Transactional
    public ProductResponse update(Long id, ProductRequest request) {
        Product product = findProduct(id);
        Category category = resolveCategory(request.categoryId());
        applyRequest(product, request, category);
        return ProductResponse.from(product);
    }

    @Transactional
    public void delete(Long id) {
        Product product = findProduct(id);
        productRepository.delete(product);
    }

    private void applyRequest(Product product, ProductRequest request, Category category) {
        product.setName(request.name());
        product.setDescription(request.description());
        product.setPrice(request.price());
        product.setCurrentStock(request.currentStock());
        product.setMinimumStock(request.minimumStock());
        product.setCategory(category);
    }

    private Category resolveCategory(Long categoryId) {
        return categoryRepository.findById(categoryId)
                .orElseThrow(() -> new BusinessException("La categoría no existe: " + categoryId));
    }

    private Product findProduct(Long id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("El producto no existe: " + id));
    }
}
