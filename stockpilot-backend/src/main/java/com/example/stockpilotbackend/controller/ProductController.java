package com.example.stockpilotbackend.controller;

import com.example.stockpilotbackend.dto.ProductRequest;
import com.example.stockpilotbackend.dto.ProductResponse;
import com.example.stockpilotbackend.service.ProductService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/productos")
@RequiredArgsConstructor
@Tag(name = "Products", description = "Productos del inventario")
public class ProductController {

    private final ProductService productService;

    @GetMapping
    @Operation(summary = "Lista productos con filtros opcionales (search, categoryId, lowStock)")
    public List<ProductResponse> list(@RequestParam(required = false) String search,
                                      @RequestParam(required = false) Long categoryId,
                                      @RequestParam(required = false, name = "lowStock") Boolean lowStock) {
        return productService.search(search, categoryId, Boolean.TRUE.equals(lowStock));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obtiene un producto por id")
    public ProductResponse getById(@PathVariable Long id) {
        return productService.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Crea un producto (solo ADMIN)")
    public ProductResponse create(@Valid @RequestBody ProductRequest request) {
        return productService.create(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Actualiza un producto (solo ADMIN)")
    public ProductResponse update(@PathVariable Long id, @Valid @RequestBody ProductRequest request) {
        return productService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Elimina un producto (solo ADMIN)")
    public void delete(@PathVariable Long id) {
        productService.delete(id);
    }
}
