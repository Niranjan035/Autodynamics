package com.mottrix.vehicle.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

@Embeddable
public class TorquePointValue {

    @Column(name = "rpm", nullable = false)
    private Integer rpm;

    @Column(name = "torque_nm", nullable = false, precision = 8, scale = 2)
    private BigDecimal torqueNm;

    public TorquePointValue() {
    }

    public TorquePointValue(Integer rpm, BigDecimal torqueNm) {
        this.rpm = rpm;
        this.torqueNm = torqueNm;
    }

    public Integer getRpm() {
        return rpm;
    }

    public void setRpm(Integer rpm) {
        this.rpm = rpm;
    }

    public BigDecimal getTorqueNm() {
        return torqueNm;
    }

    public void setTorqueNm(BigDecimal torqueNm) {
        this.torqueNm = torqueNm;
    }
}
