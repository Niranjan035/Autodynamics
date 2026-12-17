package com.mottrix.vehicle.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

@Embeddable
public class AeroSpec {

    @Column(name = "drag_coefficient", nullable = false, precision = 5, scale = 3)
    private BigDecimal dragCoefficient;

    @Column(name = "frontal_area_m2", nullable = false, precision = 6, scale = 3)
    private BigDecimal frontalAreaM2;

    @Column(name = "air_density_kgm3", nullable = false, precision = 6, scale = 4)
    private BigDecimal airDensityKgM3;

    public BigDecimal getDragCoefficient() {
        return dragCoefficient;
    }

    public void setDragCoefficient(BigDecimal dragCoefficient) {
        this.dragCoefficient = dragCoefficient;
    }

    public BigDecimal getFrontalAreaM2() {
        return frontalAreaM2;
    }

    public void setFrontalAreaM2(BigDecimal frontalAreaM2) {
        this.frontalAreaM2 = frontalAreaM2;
    }

    public BigDecimal getAirDensityKgM3() {
        return airDensityKgM3;
    }

    public void setAirDensityKgM3(BigDecimal airDensityKgM3) {
        this.airDensityKgM3 = airDensityKgM3;
    }
}
