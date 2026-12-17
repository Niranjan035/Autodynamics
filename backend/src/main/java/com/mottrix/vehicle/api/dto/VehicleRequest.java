package com.mottrix.vehicle.api.dto;

import com.mottrix.vehicle.domain.Drivetrain;
import com.mottrix.vehicle.domain.FuelType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

/**
 * Full vehicle payload. Field names and units are the exact engine-compatible
 * SI shape; a PUT replaces the whole configuration.
 */
public record VehicleRequest(
        @NotBlank @Size(max = 80) String name,
        @NotBlank @Size(max = 60) String manufacturer,
        @NotBlank @Size(max = 60) String model,
        @NotNull Drivetrain drivetrain,
        @NotNull @DecimalMin("50.0") @DecimalMax("10000.0") BigDecimal massKg,
        @NotNull @Valid Engine engine,
        @NotNull @Valid Transmission transmission,
        @NotNull @Valid Wheels wheels,
        @NotNull @Valid Aero aero,
        @NotNull @Valid Tires tires,
        @NotNull @Valid Fuel fuel,
        @NotNull @Valid Dynamics dynamics,
        @PositiveOrZero Long version
) {

    public record Engine(
            @NotNull @Min(400) @Max(2000) Integer idleRpm,
            @NotNull @Min(2000) @Max(20000) Integer redlineRpm,
            @NotNull @DecimalMin("1.0") @DecimalMax("2000.0") BigDecimal peakPowerKw,
            @NotNull @Min(0) @Max(25000) Integer peakPowerRpm,
            @NotNull @DecimalMin("10.0") @DecimalMax("3000.0") BigDecimal peakTorqueNm,
            @NotNull @Min(0) @Max(25000) Integer peakTorqueRpm,
            @Size(max = 128) List<@Valid TorquePoint> torqueCurve
    ) {
    }

    public record TorquePoint(
            @NotNull @Min(0) @Max(25000) Integer rpm,
            @NotNull @DecimalMin("0.0") @DecimalMax("5000.0") BigDecimal torqueNm
    ) {
    }

    public record Transmission(
            @NotNull @Size(min = 1, max = 10)
            List<@NotNull @DecimalMin("0.2") @DecimalMax("8.0") BigDecimal> gearRatios,
            @NotNull @DecimalMin("0.5") @DecimalMax("8.0") BigDecimal finalDrive,
            @NotNull @DecimalMin("0.3") @DecimalMax("1.0") BigDecimal efficiency,
            @NotNull @Min(0) @Max(2000) Integer shiftTimeMs
    ) {
    }

    public record Wheels(
            @NotNull @DecimalMin("0.15") @DecimalMax("0.65") BigDecimal rollingRadiusM,
            @NotNull @DecimalMin("0.0") @DecimalMax("20.0") BigDecimal wheelInertiaKgm2
    ) {
    }

    public record Aero(
            @NotNull @DecimalMin("0.05") @DecimalMax("2.0") BigDecimal dragCoefficient,
            @NotNull @DecimalMin("0.3") @DecimalMax("10.0") BigDecimal frontalAreaM2,
            @NotNull @DecimalMin("0.5") @DecimalMax("1.6") BigDecimal airDensityKgM3
    ) {
    }

    public record Tires(
            @NotNull @DecimalMin("0.002") @DecimalMax("0.1") BigDecimal rollingResistanceCoefficient,
            @NotNull @DecimalMin("0.05") @DecimalMax("1.5") BigDecimal longitudinalMu
    ) {
    }

    public record Fuel(
            @NotNull FuelType type,
            @NotNull @DecimalMin("0.65") @DecimalMax("0.9") BigDecimal densityKgPerL,
            @NotNull @DecimalMin("5.0") @DecimalMax("200.0") BigDecimal tankCapacityL,
            @NotNull @DecimalMin("150.0") @DecimalMax("600.0") BigDecimal bsfcMinGPerKwh,
            @NotNull @DecimalMin("0.0") @DecimalMax("5.0") BigDecimal idleFuelLph,
            @NotNull @DecimalMin("0.0") @DecimalMax("5.0") BigDecimal co2KgPerL
    ) {
    }

    public record Dynamics(
            @NotNull @DecimalMin("1.5") @DecimalMax("5.0") BigDecimal wheelbaseM,
            @NotNull @DecimalMin("0.2") @DecimalMax("1.2") BigDecimal cgHeightM,
            @NotNull @DecimalMin("0.0") @DecimalMax("1.0") BigDecimal driveAxleShare,
            @NotNull @DecimalMin("0.0") @DecimalMax("2.0") BigDecimal engineInertiaKgm2,
            @NotNull @Min(0) @Max(25000) Integer launchRpm,
            @NotNull @DecimalMin("10.0") @DecimalMax("5000.0") BigDecimal clutchCapacityNm
    ) {
    }
}
