package com.licenta.backend.repository;

import com.licenta.backend.model.EnergyReading;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDateTime;
import java.util.List;

public interface EnergyReadingRepository extends JpaRepository<EnergyReading, Integer> {
    boolean existsByMeterIdAndTimestamp(Integer meterId, LocalDateTime timestamp);
    List<EnergyReading> findTop50ByMeterIdOrderByTimestampDesc(Integer meterId);
    List<EnergyReading> findTop50ByOrderByTimestampDesc();
}