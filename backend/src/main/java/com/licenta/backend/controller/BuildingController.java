package com.licenta.backend.controller;

import com.licenta.backend.model.Building;
import com.licenta.backend.model.Meter;
import com.licenta.backend.repository.BuildingRepository;
import com.licenta.backend.repository.MeterRepository;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class BuildingController {

    private final BuildingRepository buildingRepository;
    private final MeterRepository meterRepository;

    public BuildingController(BuildingRepository buildingRepository, MeterRepository meterRepository) {
        this.buildingRepository = buildingRepository;
        this.meterRepository = meterRepository;
    }

    @GetMapping("/buildings")
    public List<Building> getAllBuildings() {
        return buildingRepository.findAll();
    }

    @GetMapping("/meters/active")
    public List<Meter> getActiveMeters() {
        return meterRepository.findByIsActiveTrue();
    }
}