package com.example.stockpilotbackend.service;

import com.example.stockpilotbackend.dto.AuthResponse;
import com.example.stockpilotbackend.dto.LoginRequest;
import com.example.stockpilotbackend.dto.RegisterRequest;
import com.example.stockpilotbackend.dto.UserResponse;
import com.example.stockpilotbackend.entity.Role;
import com.example.stockpilotbackend.entity.User;
import com.example.stockpilotbackend.exception.DuplicateResourceException;
import com.example.stockpilotbackend.repository.UserRepository;
import com.example.stockpilotbackend.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    public UserResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.email())) {
            throw new DuplicateResourceException("Ya existe un usuario con ese correo electrónico");
        }
        User user = new User();
        user.setName(request.name());
        user.setEmail(request.email());
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(Role.USER);
        return UserResponse.from(userRepository.save(user));
    }

    public AuthResponse login(LoginRequest request) {
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.email(), request.password()));
        } catch (AuthenticationException e) {
            throw new BadCredentialsException("Correo electrónico o contraseña incorrectos");
        }
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new BadCredentialsException("Correo electrónico o contraseña incorrectos"));
        String token = jwtService.generateToken(user);
        return new AuthResponse(token, UserResponse.from(user));
    }
}
