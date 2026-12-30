package com.licenta.backend.controller;

import com.licenta.backend.dto.BuildingSummaryDto;
import com.licenta.backend.repository.AnalyticsRepository;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class AnalyticsController {

    private final AnalyticsRepository analyticsRepository;

    public AnalyticsController(AnalyticsRepository analyticsRepository) {
        this.analyticsRepository = analyticsRepository;
    }

    @GetMapping("/map/buildings")
    public List<BuildingSummaryDto> getMapBuildings(
            @RequestParam(required = false) String site) {
        return analyticsRepository.findBuildingSummaries(site, null, "buildingIdAsc");
    }

    @GetMapping("/analytics/buildings")
    public List<BuildingSummaryDto> getBuildingAnalytics(
            @RequestParam(required = false) String site,
            @RequestParam(required = false) String buildingType) {
        return analyticsRepository.findBuildingSummaries(site, buildingType, "totalKwhDesc");
    }
}