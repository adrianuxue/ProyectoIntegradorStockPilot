package com.example.stockpilotbackend.service;

import com.example.stockpilotbackend.dto.MovementRequest;
import com.example.stockpilotbackend.dto.MovementResponse;
import com.example.stockpilotbackend.entity.InventoryMovement;
import com.example.stockpilotbackend.entity.MovementType;
import com.example.stockpilotbackend.entity.Product;
import com.example.stockpilotbackend.entity.Role;
import com.example.stockpilotbackend.entity.User;
import com.example.stockpilotbackend.exception.BusinessException;
import com.example.stockpilotbackend.exception.ResourceNotFoundException;
import com.example.stockpilotbackend.repository.MovementRepository;
import com.example.stockpilotbackend.repository.ProductRepository;
import com.example.stockpilotbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MovementService {

    private final MovementRepository movementRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<MovementResponse> search(Long productId, MovementType type, LocalDate dateFrom, LocalDate dateTo) {
        LocalDateTime from = dateFrom == null ? null : dateFrom.atStartOfDay();
        LocalDateTime to = dateTo == null ? null : dateTo.atTime(23, 59, 59);
        return movementRepository.search(productId, type, from, to).stream()
                .map(MovementResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public MovementResponse getById(Long id) {
        return movementRepository.findById(id)
                .map(MovementResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("El movimiento no existe: " + id));
    }

    @Transactional
    public MovementResponse create(MovementRequest request, String userEmail) {
        if (request.quantity() == null || request.quantity() <= 0) {
            throw new BusinessException("La cantidad debe ser mayor a 0");
        }
        MovementType type = MovementType.valueOf(request.type());
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("El usuario no existe: " + userEmail));

        // Business rule: only ADMIN/SUPERADMIN register inbound stock (IN).
        // Plain users (USER) may only register outbound stock (OUT), e.g. sales.
        // Checked before product lookup so authorization does not depend on resource existence.
        if (type == MovementType.IN && user.getRole() == Role.USER) {
            throw new AccessDeniedException(
                    "Los usuarios normales solo pueden registrar salidas de stock (OUT)");
        }

        Product product = productRepository.findById(request.productId())
                .orElseThrow(() -> new ResourceNotFoundException("El producto no existe: " + request.productId()));

        if (type == MovementType.IN) {
            product.setCurrentStock(product.getCurrentStock() + request.quantity());
        } else if (request.quantity() > product.getCurrentStock()) {
            throw new BusinessException(
                    String.format("Stock insuficiente: la salida de %d supera el stock actual de %d",
                            request.quantity(), product.getCurrentStock()));
        } else {
            product.setCurrentStock(product.getCurrentStock() - request.quantity());
        }

        InventoryMovement movement = new InventoryMovement();
        movement.setProduct(product);
        movement.setType(type);
        movement.setQuantity(request.quantity());
        movement.setDescription(request.description());
        movement.setUser(user);
        return MovementResponse.from(movementRepository.save(movement));
    }
}
