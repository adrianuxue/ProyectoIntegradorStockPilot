package com.example.stockpilotbackend.config;

import com.example.stockpilotbackend.entity.Role;
import com.example.stockpilotbackend.entity.User;
import com.example.stockpilotbackend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.init-admin.enabled}")
    private boolean initAdminEnabled;

    @Value("${app.superadmin.email:}")
    private String superadminEmail;

    @Value("${app.superadmin.password:}")
    private String superadminPassword;

    @Value("${app.superadmin.name:Super Admin}")
    private String superadminName;

    @Override
    public void run(String... args) {
        if (!initAdminEnabled || userRepository.count() > 0) {
            return;
        }
        if (!StringUtils.hasText(superadminEmail) || !StringUtils.hasText(superadminPassword)) {
            log.warn("SuperAdmin bootstrap skipped: APP_SUPERADMIN_EMAIL/APP_SUPERADMIN_PASSWORD not set");
            return;
        }
        User superadmin = new User();
        superadmin.setName(superadminName);
        superadmin.setEmail(superadminEmail);
        superadmin.setPassword(passwordEncoder.encode(superadminPassword));
        superadmin.setRole(Role.SUPERADMIN);
        userRepository.save(superadmin);
        log.info("SuperAdmin user bootstrapped: {}", superadminEmail);
    }
}
