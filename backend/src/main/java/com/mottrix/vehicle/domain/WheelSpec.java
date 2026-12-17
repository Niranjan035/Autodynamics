package com.mottrix.vehicle.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

@Embeddable
public class WheelSpec {

    @Column(name = "wheel_rolling_radius_m", nullable = false, precision = 6, scale = 4)
    private BigDecimal rollingRadiusM;

    @Column(name = "wheel_inertia_kgm2", nullable = false, precision = 7, scale = 4)
    private BigDecimal wheelInertiaKgm2;

    public BigDecimal getRollingRadiusM() {
        return rollingRadiusM;
    }

    public void setRollingRadiusM(BigDecimal rollingRadiusM) {
        this.rollingRadiusM = rollingRadiusM;
    }

    public BigDecimal getWheelInertiaKgm2() {
        return wheelInertiaKgm2;
    }

    public void setWheelInertiaKgm2(BigDecimal wheelInertiaKgm2) {
        this.wheelInertiaKgm2 = wheelInertiaKgm2;
    }
}
