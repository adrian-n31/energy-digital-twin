package com.licenta.backend.repository;

import com.licenta.backend.dto.BuildingSummaryDto;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;

@Repository
public class AnalyticsRepository {

    private final JdbcTemplate jdbcTemplate;

    public AnalyticsRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<BuildingSummaryDto> findBuildingSummaries(String site, String buildingType, String orderBy) {
        StringBuilder sql = new StringBuilder("""
                WITH stats AS (
                    SELECT
                        meter_id,
                        COUNT(*) AS readings_count,
                        SUM(consumption_kwh) AS total_kwh,
                        AVG(consumption_kwh) AS avg_kwh,
                        MAX(consumption_kwh) AS max_kwh,
                        MIN(consumption_kwh) AS min_kwh
                    FROM energy_readings
                    GROUP BY meter_id
                )
                SELECT
                    b.id,
                    m.id AS meter_id,
                    b.building_id,
                    split_part(b.building_id, '_', 1) AS site_id,
                    b.building_type,
                    b.floor_area,
                    b.eui,
                    COALESCE(s.readings_count, 0) AS readings_count,
                    COALESCE(s.total_kwh, 0) AS total_kwh,
                    s.avg_kwh,
                    s.max_kwh,
                    s.min_kwh,
                    CASE
                        WHEN b.floor_area IS NOT NULL AND b.floor_area > 0 AND s.total_kwh IS NOT NULL
                        THEN s.total_kwh / b.floor_area
                        ELSE NULL
                    END AS intensity_kwh_m2,
                    l.last_consumption_kwh,
                    l.last_timestamp
                FROM buildings b
                JOIN meters m
                    ON m.building_id = b.id
                    AND m.meter_type = 'electricity'
                    AND m.is_active = TRUE
                LEFT JOIN stats s ON s.meter_id = m.id
                LEFT JOIN LATERAL (
                    SELECT
                        er.timestamp AS last_timestamp,
                        er.consumption_kwh AS last_consumption_kwh
                    FROM energy_readings er
                    WHERE er.meter_id = m.id
                    ORDER BY er.timestamp DESC
                    LIMIT 1
                ) l ON TRUE
                WHERE 1 = 1
                """);

        List<Object> params = new ArrayList<>();

        if (site != null && !site.isBlank()) {
            sql.append(" AND LOWER(split_part(b.building_id, '_', 1)) = LOWER(?) ");
            params.add(site.trim());
        }

        if (buildingType != null && !buildingType.isBlank()) {
            sql.append(" AND LOWER(b.building_type) = LOWER(?) ");
            params.add(buildingType.trim());
        }

        if ("totalKwhDesc".equals(orderBy)) {
            sql.append(" ORDER BY total_kwh DESC, b.building_id ASC ");
        } else {
            sql.append(" ORDER BY b.building_id ASC ");
        }

        return jdbcTemplate.query(sql.toString(), this::mapRow, params.toArray());
    }

    private BuildingSummaryDto mapRow(ResultSet rs, int rowNum) throws SQLException {
        BuildingSummaryDto dto = new BuildingSummaryDto();
        dto.setId(rs.getInt("id"));
        dto.setMeterId(rs.getInt("meter_id"));
        dto.setBuildingId(rs.getString("building_id"));
        dto.setSiteId(rs.getString("site_id"));
        dto.setBuildingType(rs.getString("building_type"));
        dto.setFloorArea(getNullableDouble(rs, "floor_area"));
        dto.setEui(getNullableDouble(rs, "eui"));
        dto.setReadingsCount(rs.getLong("readings_count"));
        dto.setTotalKwh(getNullableDouble(rs, "total_kwh"));
        dto.setAvgKwh(getNullableDouble(rs, "avg_kwh"));
        dto.setMaxKwh(getNullableDouble(rs, "max_kwh"));
        dto.setMinKwh(getNullableDouble(rs, "min_kwh"));
        dto.setIntensityKwhM2(getNullableDouble(rs, "intensity_kwh_m2"));
        dto.setLastConsumptionKwh(getNullableDouble(rs, "last_consumption_kwh"));

        Timestamp lastTs = rs.getTimestamp("last_timestamp");
        dto.setLastTimestamp(lastTs != null ? lastTs.toLocalDateTime() : null);

        return dto;
    }

    private Double getNullableDouble(ResultSet rs, String column) throws SQLException {
        double value = rs.getDouble(column);
        return rs.wasNull() ? null : value;
    }
}