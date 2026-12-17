package com.mottrix.vehicle.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

/**
 * Transmission scalars. The ordered gear ratios live in their own collection
 * table so the aggregate can be loaded atomically and validated as a list.
 */
@Embeddable
public class TransmissionSpec {

    @Column(name = "final_drive_ratio", nullable = false, precision = 6, scale = 3)
    private BigDecimal finalDrive;

    @Column(name = "transmission_efficiency", nullable = false, precision = 5, scale = 4)
    private BigDecimal efficiency;

    @Column(name = "shift_time_ms", nullable = false)
    private Integer shiftTimeMs;

    public BigDecimal getFinalDrive() {
        return finalDrive;
    }

    public void setFinalDrive(BigDecimal finalDrive) {
        this.finalDrive = finalDrive;
    }

    public BigDecimal getEfficiency() {
        return efficiency;
    }

    public void setEfficiency(BigDecimal efficiency) {
        this.efficiency = efficiency;
    }

    public Integer getShiftTimeMs() {
        return shiftTimeMs;
    }

    public void setShiftTimeMs(Integer shiftTimeMs) {
        this.shiftTimeMs = shiftTimeMs;
    }
}
