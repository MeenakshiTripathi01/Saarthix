package com.saarthix.jobs.repository;

import com.saarthix.jobs.model.Service;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ServiceRepository extends MongoRepository<Service, String> {
    boolean existsByNameIgnoreCase(String name);
}

