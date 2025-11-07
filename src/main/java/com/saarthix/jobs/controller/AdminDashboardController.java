package com.saarthix.jobs.controller;

import com.saarthix.jobs.model.Service;
import com.saarthix.jobs.model.User;
import com.saarthix.jobs.repository.ServiceRepository;
import com.saarthix.jobs.repository.UserRepository;
import com.saarthix.jobs.service.AdminServiceCatalogService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.net.URI;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@Validated
public class AdminDashboardController {

    private final AdminServiceCatalogService catalogService;
    private final ServiceRepository serviceRepository;
    private final UserRepository userRepository;

    public AdminDashboardController(AdminServiceCatalogService catalogService,
                                    ServiceRepository serviceRepository,
                                    UserRepository userRepository) {
        this.catalogService = catalogService;
        this.serviceRepository = serviceRepository;
        this.userRepository = userRepository;
    }

    @GetMapping("/services")
    public ResponseEntity<ApiResponse<List<ServiceSummary>>> getAllServices() {
        List<ServiceSummary> services = catalogService.findAll().stream()
                .map(service -> toSummary(service, null))
                .toList();
        return ResponseEntity.ok(ApiResponse.success(services));
    }

    @PostMapping("/services")
    public ResponseEntity<ApiResponse<ServiceSummary>> createService(@Valid @RequestBody ServiceRequest request) {
        if (catalogService.nameExists(request.name())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(ApiResponse.error("Service name already exists"));
        }

        Service service = catalogService.prepareEntity(new Service(),
                request.name(),
                request.description(),
                request.price(),
                request.category(),
                Boolean.TRUE.equals(request.isActive()));

        Service saved = catalogService.create(service);

        ServiceSummary summary = new ServiceSummary(
                saved.getId(),
                saved.getName(),
                "Service created successfully"
        );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success(summary));
    }

    @PutMapping("/services/{id}")
    public ResponseEntity<ApiResponse<ServiceSummary>> updateService(@PathVariable String id,
                                                              @Valid @RequestBody ServiceRequest request) {
        Service existing = catalogService.getById(id);
        if (existing == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.error("Service not found"));
        }

        if (!existing.getName().equalsIgnoreCase(request.name()) && catalogService.nameExists(request.name())) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(ApiResponse.error("Service name already exists"));
        }

        Service updates = catalogService.prepareEntity(new Service(),
                request.name(),
                request.description(),
                request.price(),
                request.category(),
                Boolean.TRUE.equals(request.isActive()));

        Service saved = catalogService.update(id, existing, updates);
        return ResponseEntity.ok(ApiResponse.success(toSummary(saved, "Service updated successfully"))); 
    }

    @DeleteMapping("/services/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteService(@PathVariable String id) {
        if (!catalogService.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(ApiResponse.error("Service not found"));
        }
        catalogService.delete(id);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/overview")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getOverview() {
        long totalUsers = userRepository.count();
        long totalServices = serviceRepository.count();
        long googleUsers = userRepository.countByAuthProviderIgnoreCase("GOOGLE");

        Map<String, Object> summary = new HashMap<>();
        summary.put("totalUsers", totalUsers);
        summary.put("totalServices", totalServices);
        summary.put("googleUsers", googleUsers);

        return ResponseEntity.ok(ApiResponse.success(summary));
    }

    public record ServiceRequest(
            @NotBlank(message = "Name is required")
            @Size(max = 120, message = "Name must be at most 120 characters")
            String name,

            @Size(max = 500, message = "Description must be at most 500 characters")
            String description,

            @NotNull(message = "Price is required")
            @DecimalMin(value = "0.0", inclusive = false, message = "Price must be greater than zero")
            BigDecimal price,

            @NotBlank(message = "Category is required")
            @Size(max = 80, message = "Category must be at most 80 characters")
            String category,

            @NotNull(message = "Active flag is required")
            Boolean isActive
    ) { }

    public record ApiResponse<T>(boolean success, T data, String error) {
        public static <T> ApiResponse<T> success(T data) {
            return new ApiResponse<>(true, data, null);
        }

        public static <T> ApiResponse<T> error(String message) {
            return new ApiResponse<>(false, null, message);
        }
    }

    private ServiceSummary toSummary(Service service, String message) {
        return new ServiceSummary(service.getId(), service.getName(), message);
    }

    public record ServiceSummary(String id, String name, String message) { }
}

