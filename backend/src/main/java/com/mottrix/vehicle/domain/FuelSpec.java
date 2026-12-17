package com.mottrix.vehicle.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.math.BigDecimal;

@Embeddable
public class FuelSpec {

    @Enumerated(EnumType.STRING)
    @Column(name = "fuel_type", nullable = false, length = 16)
    private FuelType type;

    @Column(name = "fuel_density_kg_l", nullable = false, precision = 6, scale = 4)
    private BigDecimal densityKgPerL;

    @Column(name = "fuel_tank_l", nullable = false, precision = 6, scale = 2)
    private BigDecimal tankCapacityL;

    @Column(name = "bsfc_min_g_kwh", nullable = false, precision = 7, scale = 2)
    private BigDecimal bsfcMinGPerKwh;

    @Column(name = "idle_fuel_lph", nullable = false, precision = 5, scale = 3)
    private BigDecimal idleFuelLph;

    @Column(name = "co2_kg_per_l", nullable = false, precision = 6, scale = 4)
    private BigDecimal co2KgPerL;

    public FuelType getType() {
        return type;
    }

    public void setType(FuelType type) {
        this.type = type;
    }

    public BigDecimal getDensityKgPerL() {
        return densityKgPerL;
    }

    public void setDensityKgPerL(BigDecimal densityKgPerL) {
        this.densityKgPerL = densityKgPerL;
    }

    public BigDecimal getTankCapacityL() {
        return tankCapacityL;
    }

    public void setTankCapacityL(BigDecimal tankCapacityL) {
        this.tankCapacityL = tankCapacityL;
    }

    public BigDecimal getBsfcMinGPerKwh() {
        return bsfcMinGPerKwh;
    }

    public void setBsfcMinGPerKwh(BigDecimal bsfcMinGPerKwh) {
        this.bsfcMinGPerKwh = bsfcMinGPerKwh;
    }

    public BigDecimal getIdleFuelLph() {
        return idleFuelLph;
    }

    public void setIdleFuelLph(BigDecimal idleFuelLph) {
        this.idleFuelLph = idleFuelLph;
    }

    public BigDecimal getCo2KgPerL() {
        return co2KgPerL;
    }

    public void setCo2KgPerL(BigDecimal co2KgPerL) {
        this.co2KgPerL = co2KgPerL;
    }
}
