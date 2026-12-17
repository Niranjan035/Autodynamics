package com.mottrix.vehicle.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.math.BigDecimal;

@Embeddable
public class EngineSpec {

    @Column(name = "engine_idle_rpm", nullable = false)
    private Integer idleRpm;

    @Column(name = "engine_redline_rpm", nullable = false)
    private Integer redlineRpm;

    @Column(name = "engine_peak_power_kw", nullable = false, precision = 8, scale = 2)
    private BigDecimal peakPowerKw;

    @Column(name = "engine_peak_power_rpm", nullable = false)
    private Integer peakPowerRpm;

    @Column(name = "engine_peak_torque_nm", nullable = false, precision = 8, scale = 2)
    private BigDecimal peakTorqueNm;

    @Column(name = "engine_peak_torque_rpm", nullable = false)
    private Integer peakTorqueRpm;

    @Enumerated(EnumType.STRING)
    @Column(name = "torque_curve_source", nullable = false, length = 8)
    private TorqueCurveSource torqueCurveSource = TorqueCurveSource.DERIVED;

    public Integer getIdleRpm() {
        return idleRpm;
    }

    public void setIdleRpm(Integer idleRpm) {
        this.idleRpm = idleRpm;
    }

    public Integer getRedlineRpm() {
        return redlineRpm;
    }

    public void setRedlineRpm(Integer redlineRpm) {
        this.redlineRpm = redlineRpm;
    }

    public BigDecimal getPeakPowerKw() {
        return peakPowerKw;
    }

    public void setPeakPowerKw(BigDecimal peakPowerKw) {
        this.peakPowerKw = peakPowerKw;
    }

    public Integer getPeakPowerRpm() {
        return peakPowerRpm;
    }

    public void setPeakPowerRpm(Integer peakPowerRpm) {
        this.peakPowerRpm = peakPowerRpm;
    }

    public BigDecimal getPeakTorqueNm() {
        return peakTorqueNm;
    }

    public void setPeakTorqueNm(BigDecimal peakTorqueNm) {
        this.peakTorqueNm = peakTorqueNm;
    }

    public Integer getPeakTorqueRpm() {
        return peakTorqueRpm;
    }

    public void setPeakTorqueRpm(Integer peakTorqueRpm) {
        this.peakTorqueRpm = peakTorqueRpm;
    }

    public TorqueCurveSource getTorqueCurveSource() {
        return torqueCurveSource;
    }

    public void setTorqueCurveSource(TorqueCurveSource torqueCurveSource) {
        this.torqueCurveSource = torqueCurveSource;
    }
}
