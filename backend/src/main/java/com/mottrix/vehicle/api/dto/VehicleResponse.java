package com.mottrix.vehicle.api.dto;

import com.mottrix.vehicle.domain.Drivetrain;
import com.mottrix.vehicle.domain.FuelType;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Full vehicle representation. Response field names deliberately match the
 * simulation engine's VehicleConfig so a saved vehicle can be used without a
 * translation layer.
 */
public record VehicleResponse(
        UUID id,
        String name,
        String manufacturer,
        String model,
        Drivetrain drivetrain,
        BigDecimal massKg,
        Engine engine,
        Transmission transmission,
        Wheels wheels,
        Aero aero,
        Tires tires,
        Fuel fuel,
        Dynamics dynamics,
        long version,
        Instant createdAt,
        Instant updatedAt
) {

    public record Engine(
            Integer idleRpm,
            Integer redlineRpm,
            BigDecimal peakPowerKw,
            Integer peakPowerRpm,
            BigDecimal peakTorqueNm,
            Integer peakTorqueRpm,
            List<TorquePoint> torqueCurve
    ) {
    }

    public record TorquePoint(Integer rpm, BigDecimal torqueNm) {
    }

    public record Transmission(
            List<BigDecimal> gearRatios,
            BigDecimal finalDrive,
            BigDecimal efficiency,
            Integer shiftTimeMs
    ) {
    }

    public record Wheels(BigDecimal rollingRadiusM, BigDecimal wheelInertiaKgm2) {
    }

    public record Aero(BigDecimal dragCoefficient, BigDecimal frontalAreaM2, BigDecimal airDensityKgM3) {
    }

    public record Tires(BigDecimal rollingResistanceCoefficient, BigDecimal longitudinalMu) {
    }

    public record Fuel(
            FuelType type,
            BigDecimal densityKgPerL,
            BigDecimal tankCapacityL,
            BigDecimal bsfcMinGPerKwh,
            BigDecimal idleFuelLph,
            BigDecimal co2KgPerL
    ) {
    }

    public record Dynamics(
            BigDecimal wheelbaseM,
            BigDecimal cgHeightM,
            BigDecimal driveAxleShare,
            BigDecimal engineInertiaKgm2,
            Integer launchRpm,
            BigDecimal clutchCapacityNm
    ) {
    }
}
