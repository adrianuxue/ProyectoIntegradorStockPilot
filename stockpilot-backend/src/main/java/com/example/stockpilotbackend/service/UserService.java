package com.example.stockpilotbackend.service;

import com.example.stockpilotbackend.dto.UserRequest;
import com.example.stockpilotbackend.dto.UserResponse;
import com.example.stockpilotbackend.entity.Role;
import com.example.stockpilotbackend.entity.User;
import com.example.stockpilotbackend.exception.BusinessException;
import com.example.stockpilotbackend.exception.ConflictException;
import com.example.stockpilotbackend.exception.DuplicateResourceException;
import com.example.stockpilotbackend.exception.ResourceNotFoundException;
import com.example.stockpilotbackend.repository.MovementRepository;
import com.example.stockpilotbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final MovementRepository movementRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public List<UserResponse> list() {
        return userRepository.findAllByOrderByIdAsc().stream().map(UserResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public UserResponse getById(Long id) {
        return UserResponse.from(findUser(id));
    }

    @Transactional
    public UserResponse create(UserRequest request) {
        Role role = resolveRole(request.role());
        if (request.password() == null || request.password().isBlank()) {
            throw new BusinessException("La contraseña es obligatoria");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw new DuplicateResourceException("Ya existe un usuario con ese correo electrónico: " + request.email());
        }
        User user = new User();
        user.setName(request.name());
        user.setEmail(request.email());
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(role);
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse update(Long id, UserRequest request) {
        User user = findUser(id);
        Role role = resolveRole(request.role());
        if (userRepository.existsByEmailAndIdNot(request.email(), id)) {
            throw new DuplicateResourceException("Ya existe un usuario con ese correo electrónico: " + request.email());
        }
        if (user.getRole() == Role.SUPERADMIN && role != Role.SUPERADMIN && isLastSuperadmin()) {
            throw new ConflictException(
                    "No puedes degradar al último SUPERADMINISTRADOR del sistema");
        }
        user.setName(request.name());
        user.setEmail(request.email());
        user.setRole(role);
        if (request.password() != null && !request.password().isBlank()) {
            user.setPassword(passwordEncoder.encode(request.password()));
        }
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public void delete(Long id, String callerEmail) {
        User user = findUser(id);
        if (user.getRole() == Role.SUPERADMIN && isLastSuperadmin()) {
            throw new ConflictException(
                    "No puedes eliminar al último SUPERADMINISTRADOR del sistema");
        }
        if (user.getEmail().equals(callerEmail)) {
            throw new ConflictException("No puedes eliminar tu propio usuario: " + callerEmail);
        }
        if (movementRepository.existsByUserId(id)) {
            throw new ConflictException("No puedes eliminar un usuario que tiene movimientos registrados");
        }
        userRepository.delete(user);
    }

    private boolean isLastSuperadmin() {
        return userRepository.countByRole(Role.SUPERADMIN) <= 1;
    }

    private Role resolveRole(String role) {
        try {
            return Role.valueOf(role);
        } catch (IllegalArgumentException e) {
            throw new BusinessException("El rol debe ser uno de: SUPERADMIN, ADMIN, USER");
        }
    }

    private User findUser(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("El usuario no existe: " + id));
    }
}
