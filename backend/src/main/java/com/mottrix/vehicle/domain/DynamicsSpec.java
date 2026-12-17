package com.mottrix.vehicle.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

@Embeddable
public class DynamicsSpec {

    @Column(name = "wheelbase_m", nullable = false, precision = 5, scale = 3)
    private BigDecimal wheelbaseM;

    @Column(name = "cg_height_m", nullable = false, precision = 5, scale = 3)
    private BigDecimal cgHeightM;

    @Column(name = "drive_axle_share", nullable = false, precision = 4, scale = 3)
    private BigDecimal driveAxleShare;

    @Column(name = "engine_inertia_kgm2", nullable = false, precision = 6, scale = 4)
    private BigDecimal engineInertiaKgm2;

    @Column(name = "launch_rpm", nullable = false)
    private Integer launchRpm;

    @Column(name = "clutch_capacity_nm", nullable = false, precision = 8, scale = 2)
    private BigDecimal clutchCapacityNm;

    public BigDecimal getWheelbaseM() {
        return wheelbaseM;
    }

    public void setWheelbaseM(BigDecimal wheelbaseM) {
        this.wheelbaseM = wheelbaseM;
    }

    public BigDecimal getCgHeightM() {
        return cgHeightM;
    }

    public void setCgHeightM(BigDecimal cgHeightM) {
        this.cgHeightM = cgHeightM;
    }

    public BigDecimal getDriveAxleShare() {
        return driveAxleShare;
    }

    public void setDriveAxleShare(BigDecimal driveAxleShare) {
        this.driveAxleShare = driveAxleShare;
    }

    public BigDecimal getEngineInertiaKgm2() {
        return engineInertiaKgm2;
    }

    public void setEngineInertiaKgm2(BigDecimal engineInertiaKgm2) {
        this.engineInertiaKgm2 = engineInertiaKgm2;
    }

    public Integer getLaunchRpm() {
        return launchRpm;
    }

    public void setLaunchRpm(Integer launchRpm) {
        this.launchRpm = launchRpm;
    }

    public BigDecimal getClutchCapacityNm() {
        return clutchCapacityNm;
    }

    public void setClutchCapacityNm(BigDecimal clutchCapacityNm) {
        this.clutchCapacityNm = clutchCapacityNm;
    }
}
