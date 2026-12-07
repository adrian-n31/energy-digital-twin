package com.licenta.backend.controller;

import com.licenta.backend.dto.ReadingRequest;
import com.licenta.backend.model.EnergyReading;
import com.licenta.backend.model.Meter;
import com.licenta.backend.repository.EnergyReadingRepository;
import com.licenta.backend.repository.MeterRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/readings")
@CrossOrigin(origins = "*")
public class ReadingController {

    private final EnergyReadingRepository readingRepository;
    private final MeterRepository meterRepository;

    public ReadingController(EnergyReadingRepository readingRepository, MeterRepository meterRepository) {
        this.readingRepository = readingRepository;
        this.meterRepository = meterRepository;
    }

    @PostMapping
    public ResponseEntity<?> createReading(@RequestBody ReadingRequest request) {
        Meter meter = meterRepository.findById(request.getMeterId()).orElse(null);
        if (meter == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "Contorul nu a fost gasit"));
        }

        if (readingRepository.existsByMeterIdAndTimestamp(meter.getId(), request.getTimestamp())) {
            return ResponseEntity.ok(Map.of("status", "already_exists"));
        }

        EnergyReading reading = new EnergyReading();
        reading.setMeter(meter);
        reading.setTimestamp(request.getTimestamp());
        reading.setConsumptionKwh(request.getConsumptionKwh());

        EnergyReading saved = readingRepository.save(reading);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @GetMapping
    public List<EnergyReading> getReadings(@RequestParam(required = false) Integer meterId) {
        if (meterId != null) {
            return readingRepository.findTop50ByMeterIdOrderByTimestampDesc(meterId);
        }
        return readingRepository.findTop50ByOrderByTimestampDesc();
    }
}