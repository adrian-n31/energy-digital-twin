package com.licenta.backend.model;

import jakarta.persistence.*;

@Entity
@Table(name = "buildings")
public class Building {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @Column(name = "building_id", unique = true, nullable = false)
    private String buildingId;

    @Column(name = "building_type")
    private String buildingType;

    @Column(name = "floor_area")
    private Double floorArea;

    @Column(name = "eui")
    private Double eui;

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }

    public String getBuildingId() { return buildingId; }
    public void setBuildingId(String buildingId) { this.buildingId = buildingId; }

    public String getBuildingType() { return buildingType; }
    public void setBuildingType(String buildingType) { this.buildingType = buildingType; }

    public Double getFloorArea() { return floorArea; }
    public void setFloorArea(Double floorArea) { this.floorArea = floorArea; }

    public Double getEui() { return eui; }
    public void setEui(Double eui) { this.eui = eui; }
}