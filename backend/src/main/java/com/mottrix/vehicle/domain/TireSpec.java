package com.mottrix.vehicle.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

@Embeddable
public class TireSpec {

    @Column(name = "rolling_resistance_coeff", nullable = false, precision = 6, scale = 5)
    private BigDecimal rollingResistanceCoefficient;

    @Column(name = "longitudinal_mu", nullable = false, precision = 5, scale = 3)
    private BigDecimal longitudinalMu;

    public BigDecimal getRollingResistanceCoefficient() {
        return rollingResistanceCoefficient;
    }

    public void setRollingResistanceCoefficient(BigDecimal rollingResistanceCoefficient) {
        this.rollingResistanceCoefficient = rollingResistanceCoefficient;
    }

    public BigDecimal getLongitudinalMu() {
        return longitudinalMu;
    }

    public void setLongitudinalMu(BigDecimal longitudinalMu) {
        this.longitudinalMu = longitudinalMu;
    }
}
