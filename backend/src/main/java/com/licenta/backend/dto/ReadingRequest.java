package com.licenta.backend.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.LocalDateTime;

public class ReadingRequest {

    private Integer meterId;

    @JsonFormat(pattern = "yyyy-MM-dd['T'][' ']HH:mm:ss")
    private LocalDateTime timestamp;

    private Double consumptionKwh;

    public Integer getMeterId() { return meterId; }
    public void setMeterId(Integer meterId) { this.meterId = meterId; }

    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }

    public Double getConsumptionKwh() { return consumptionKwh; }
    public void setConsumptionKwh(Double consumptionKwh) { this.consumptionKwh = consumptionKwh; }
}