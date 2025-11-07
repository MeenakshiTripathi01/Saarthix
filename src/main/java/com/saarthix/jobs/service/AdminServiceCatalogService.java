package com.saarthix.jobs.service;

import com.saarthix.jobs.model.Service;
import com.saarthix.jobs.repository.ServiceRepository;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.util.List;

@Component
public class AdminServiceCatalogService {

    private final ServiceRepository serviceRepository;

    public AdminServiceCatalogService(ServiceRepository serviceRepository) {
        this.serviceRepository = serviceRepository;
    }

    public List<Service> findAll() {
        return serviceRepository.findAll();
    }

    public Service create(Service service) {
        return serviceRepository.save(service);
    }

    public Service update(String id, Service existing, Service updates) {
        existing.setName(updates.getName());
        existing.setDescription(updates.getDescription());
        existing.setPrice(updates.getPrice());
        existing.setCategory(updates.getCategory());
        existing.setActive(updates.isActive());
        return serviceRepository.save(existing);
    }

    public void delete(String id) {
        serviceRepository.deleteById(id);
    }

    public Service prepareEntity(Service target, String name, String description, BigDecimal price, String category, boolean active) {
        target.setName(name.trim());
        target.setDescription(StringUtils.hasText(description) ? description.trim() : null);
        target.setPrice(price);
        target.setCategory(category.trim());
        target.setActive(active);
        return target;
    }

    public boolean existsById(String id) {
        return serviceRepository.existsById(id);
    }

    public Service getById(String id) {
        return serviceRepository.findById(id).orElse(null);
    }

    public boolean nameExists(String name) {
        return serviceRepository.existsByNameIgnoreCase(name);
    }
}

