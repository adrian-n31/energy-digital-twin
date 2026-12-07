package com.licenta.backend.repository;

import com.licenta.backend.model.Meter;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MeterRepository extends JpaRepository<Meter, Integer> {
    List<Meter> findByIsActiveTrue();
}