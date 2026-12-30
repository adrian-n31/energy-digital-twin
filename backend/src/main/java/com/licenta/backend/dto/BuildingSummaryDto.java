package com.licenta.backend.dto;

import java.time.LocalDateTime;

public class BuildingSummaryDto {

    private Integer id;
    private Integer meterId;
    private String buildingId;
    private String siteId;
    private String buildingType;
    private Double floorArea;
    private Double eui;
    private Long readingsCount;
    private Double totalKwh;
    private Double avgKwh;
    private Double maxKwh;
    private Double minKwh;
    private Double intensityKwhM2;
    private Double lastConsumptionKwh;
    private LocalDateTime lastTimestamp;

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public Integer getMeterId() { return meterId; }
    public void setMeterId(Integer meterId) { this.meterId = meterId; }

    public String getBuildingId() { return buildingId; }
    public void setBuildingId(String buildingId) { this.buildingId = buildingId; }

    public String getSiteId() { return siteId; }
    public void setSiteId(String siteId) { this.siteId = siteId; }

    public String getBuildingType() { return buildingType; }
    public void setBuildingType(String buildingType) { this.buildingType = buildingType; }

    public Double getFloorArea() { return floorArea; }
    public void setFloorArea(Double floorArea) { this.floorArea = floorArea; }

    public Double getEui() { return eui; }
    public void setEui(Double eui) { this.eui = eui; }

    public Long getReadingsCount() { return readingsCount; }
    public void setReadingsCount(Long readingsCount) { this.readingsCount = readingsCount; }

    public Double getTotalKwh() { return totalKwh; }
    public void setTotalKwh(Double totalKwh) { this.totalKwh = totalKwh; }

    public Double getAvgKwh() { return avgKwh; }
    public void setAvgKwh(Double avgKwh) { this.avgKwh = avgKwh; }

    public Double getMaxKwh() { return maxKwh; }
    public void setMaxKwh(Double maxKwh) { this.maxKwh = maxKwh; }

    public Double getMinKwh() { return minKwh; }
    public void setMinKwh(Double minKwh) { this.minKwh = minKwh; }

    public Double getIntensityKwhM2() { return intensityKwhM2; }
    public void setIntensityKwhM2(Double intensityKwhM2) { this.intensityKwhM2 = intensityKwhM2; }

    public Double getLastConsumptionKwh() { return lastConsumptionKwh; }
    public void setLastConsumptionKwh(Double lastConsumptionKwh) { this.lastConsumptionKwh = lastConsumptionKwh; }

    public LocalDateTime getLastTimestamp() { return lastTimestamp; }
    public void setLastTimestamp(LocalDateTime lastTimestamp) { this.lastTimestamp = lastTimestamp; }
}