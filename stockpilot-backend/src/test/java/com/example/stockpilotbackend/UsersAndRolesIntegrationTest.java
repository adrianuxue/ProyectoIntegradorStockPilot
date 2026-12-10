package com.example.stockpilotbackend;

import com.example.stockpilotbackend.entity.Role;
import com.example.stockpilotbackend.entity.User;
import com.example.stockpilotbackend.repository.CategoryRepository;
import com.example.stockpilotbackend.repository.MovementRepository;
import com.example.stockpilotbackend.repository.ProductRepository;
import com.example.stockpilotbackend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class UsersAndRolesIntegrationTest {

    private static final String SUPERADMIN_EMAIL = "superadmin@stockpilot.com";
    private static final String SUPERADMIN_PASSWORD = "SuperPass123";
    private static final String ADMIN_EMAIL = "admin@stockpilot.com";
    private static final String ADMIN_PASSWORD = "Admin123!";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private MovementRepository movementRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private long superadminId;

    @BeforeEach
    void setUp() {
        movementRepository.deleteAll();
        productRepository.deleteAll();
        categoryRepository.deleteAll();
        userRepository.deleteAll();

        superadminId = insertUser("Super Admin", SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD, Role.SUPERADMIN);
        insertUser("Administrator", ADMIN_EMAIL, ADMIN_PASSWORD, Role.ADMIN);
    }

    @Test
    void superadminCanCreateProductViaRoleHierarchy() throws Exception {
        String token = login(SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD);

        MvcResult categoryResult = mockMvc.perform(post("/api/categorias")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Electronics"))))
                .andExpect(status().isCreated())
                .andReturn();
        long categoryId = objectMapper.readTree(categoryResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/productos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "USB Cable",
                                "price", 9.99,
                                "currentStock", 0,
                                "minimumStock", 5,
                                "categoryId", categoryId))))
                .andExpect(status().isCreated());
    }

    @Test
    void superadminUsersCrudFullFlow() throws Exception {
        String token = login(SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD);

        MvcResult createResult = mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Ops User",
                                "email", "ops@stockpilot.com",
                                "password", "OpsPass123",
                                "role", "ADMIN"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.name").value("Ops User"))
                .andExpect(jsonPath("$.email").value("ops@stockpilot.com"))
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.createdAt").exists())
                .andReturn();
        String createBody = createResult.getResponse().getContentAsString();
        assertThat(createBody).doesNotContain("password");
        long opsId = objectMapper.readTree(createBody).get("id").asLong();

        mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        mockMvc.perform(get("/api/usuarios/{id}", opsId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("ops@stockpilot.com"));

        mockMvc.perform(put("/api/usuarios/{id}", opsId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Ops User",
                                "email", "ops@stockpilot.com",
                                "role", "USER"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("USER"));

        mockMvc.perform(put("/api/usuarios/{id}", opsId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Ops User",
                                "email", "ops@stockpilot.com",
                                "role", "ADMIN",
                                "password", "NewOpsPass123"))))
                .andExpect(status().isOk());

        login("ops@stockpilot.com", "NewOpsPass123");

        mockMvc.perform(delete("/api/usuarios/{id}", opsId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void adminIsForbiddenOnUsuarios() throws Exception {
        String adminToken = login(ADMIN_EMAIL, ADMIN_PASSWORD);
        mockMvc.perform(get("/api/usuarios")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void userCanCreateOutMovement() throws Exception {
        String adminToken = login(ADMIN_EMAIL, ADMIN_PASSWORD);
        MvcResult categoryResult = mockMvc.perform(post("/api/categorias")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Electronics"))))
                .andExpect(status().isCreated())
                .andReturn();
        long categoryId = objectMapper.readTree(categoryResult.getResponse().getContentAsString()).get("id").asLong();
        MvcResult productResult = mockMvc.perform(post("/api/productos")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "USB Cable",
                                "price", 9.99,
                                "currentStock", 10,
                                "minimumStock", 5,
                                "categoryId", categoryId))))
                .andExpect(status().isCreated())
                .andReturn();
        long productId = objectMapper.readTree(productResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Plain User",
                                "email", "plain@stockpilot.com",
                                "password", "PlainPass123"))))
                .andExpect(status().isCreated());
        String userToken = login("plain@stockpilot.com", "PlainPass123");

        mockMvc.perform(post("/api/movimientos")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "productId", productId,
                                "type", "OUT",
                                "quantity", 3))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.type").value("OUT"));
    }

    @Test
    void userIsForbiddenOnCreateMovement() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Plain User",
                                "email", "plain@stockpilot.com",
                                "password", "PlainPass123"))))
                .andExpect(status().isCreated());
        String userToken = login("plain@stockpilot.com", "PlainPass123");

        mockMvc.perform(post("/api/movimientos")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "productId", 1,
                                "type", "IN",
                                "quantity", 1))))
                .andExpect(status().isForbidden());
    }

    @Test
    void duplicateEmailUserReturns409() throws Exception {
        String token = login(SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD);
        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Ops User",
                                "email", ADMIN_EMAIL,
                                "password", "OpsPass123",
                                "role", "ADMIN"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Ya existe un usuario con ese correo electrónico: " + ADMIN_EMAIL));
    }

    @Test
    void deleteLastSuperadminReturns409() throws Exception {
        String token = login(SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD);
        mockMvc.perform(delete("/api/usuarios/{id}", superadminId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "No puedes eliminar al último SUPERADMINISTRADOR del sistema"));
    }

    @Test
    void demoteLastSuperadminOnUpdateReturns409() throws Exception {
        String token = login(SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD);
        mockMvc.perform(put("/api/usuarios/{id}", superadminId)
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Super Admin",
                                "email", SUPERADMIN_EMAIL,
                                "role", "ADMIN"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "No puedes degradar al último SUPERADMINISTRADOR del sistema"));
    }

    @Test
    void deleteSelfReturns409() throws Exception {
        String token = login(SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD);
        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Second Admin",
                                "email", "second@stockpilot.com",
                                "password", "SecondPass123",
                                "role", "SUPERADMIN"))))
                .andExpect(status().isCreated());

        mockMvc.perform(delete("/api/usuarios/{id}", superadminId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "No puedes eliminar tu propio usuario: " + SUPERADMIN_EMAIL));
    }

    @Test
    void invalidRoleOnUserCreateReturns400() throws Exception {
        String token = login(SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD);
        mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Ops User",
                                "email", "ops@stockpilot.com",
                                "password", "OpsPass123",
                                "role", "MANAGER"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El rol debe ser uno de: SUPERADMIN, ADMIN, USER"));
    }

    @Test
    void deleteUserWithMovementsReturns409() throws Exception {
        String token = login(SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD);
        long opsId = createUser(token, "Ops User", "ops@stockpilot.com", "OpsPass123", "ADMIN");
        String opsToken = login("ops@stockpilot.com", "OpsPass123");
        long productId = createProductWithCategory(token);
        createMovement(opsToken, productId, "IN", 10);

        mockMvc.perform(delete("/api/usuarios/{id}", opsId)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "No puedes eliminar un usuario que tiene movimientos registrados"));
    }

    @Test
    void movementFiltersByTypeAndDateAndProduct() throws Exception {
        String token = login(ADMIN_EMAIL, ADMIN_PASSWORD);
        long productA = createProductWithCategory(token);
        long productB = createProductWithCategory(token);
        createMovement(token, productA, "IN", 10);
        createMovement(token, productA, "OUT", 3);
        createMovement(token, productB, "IN", 5);

        mockMvc.perform(get("/api/movimientos")
                        .param("type", "IN")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(get("/api/movimientos")
                        .param("type", "OUT")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].type").value("OUT"));

        mockMvc.perform(get("/api/movimientos")
                        .param("productId", String.valueOf(productA))
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(get("/api/movimientos")
                        .param("productId", String.valueOf(productB))
                        .param("type", "IN")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].quantity").value(5));

        String today = LocalDate.now().toString();
        String yesterday = LocalDate.now().minusDays(1).toString();
        String tomorrow = LocalDate.now().plusDays(1).toString();
        mockMvc.perform(get("/api/movimientos")
                        .param("dateFrom", yesterday)
                        .param("dateTo", today)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        mockMvc.perform(get("/api/movimientos")
                        .param("dateFrom", tomorrow)
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get("/api/movimientos")
                        .param("type", "FROZEN")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El tipo de movimiento no es válido"));
    }

    private long insertUser(String name, String email, String password, Role role) {
        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(role);
        return userRepository.save(user).getId();
    }

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }

    private long createUser(String token, String name, String email, String password, String role) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/usuarios")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", name,
                                "email", email,
                                "password", password,
                                "role", role))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private long createProductWithCategory(String token) throws Exception {
        MvcResult categoryResult = mockMvc.perform(post("/api/categorias")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Category " + System.nanoTime()))))
                .andExpect(status().isCreated())
                .andReturn();
        long categoryId = objectMapper.readTree(categoryResult.getResponse().getContentAsString()).get("id").asLong();
        MvcResult productResult = mockMvc.perform(post("/api/productos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Product " + System.nanoTime(),
                                "price", 9.99,
                                "currentStock", 0,
                                "minimumStock", 0,
                                "categoryId", categoryId))))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(productResult.getResponse().getContentAsString()).get("id").asLong();
    }

    private void createMovement(String token, long productId, String type, int quantity) throws Exception {
        mockMvc.perform(post("/api/movimientos")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "productId", productId,
                                "type", type,
                                "quantity", quantity))))
                .andExpect(status().isCreated());
    }
}
