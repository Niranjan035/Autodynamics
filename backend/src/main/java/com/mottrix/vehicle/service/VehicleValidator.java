package com.mottrix.vehicle.service;

import com.mottrix.common.error.ApiException;
import com.mottrix.common.error.FieldViolation;
import com.mottrix.vehicle.api.dto.VehicleRequest;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Trust-boundary validation. Bean Validation checks shape and basic ranges;
 * this class covers the cross-field rules the engine also enforces so an
 * invalid configuration never reaches persistent storage.
 */
@Component
public class VehicleValidator {

    private static final double PEAK_TORQUE_TOLERANCE = 1.02;
    private static final double ENDPOINT_TOLERANCE_RPM = 0.01;
    private static final double RPM_TO_RAD_S = Math.PI / 30.0;

    public void validate(VehicleRequest request, boolean update) {
        List<FieldViolation> errors = new ArrayList<>();

        if (update && request.version() == null) {
            errors.add(new FieldViolation("version", "REQUIRED",
                    "Version is required for updates so concurrent edits are detected."));
        }

        requireRange(errors, "massKg", request.massKg(), 50, 10_000, "Test mass", "kg");
        validateEngine(errors, request.engine());
        validateTransmission(errors, request.transmission());
        validateWheels(errors, request.wheels());
        validateAero(errors, request.aero());
        validateTires(errors, request.tires());
        validateFuel(errors, request.fuel());
        validateDynamics(errors, request.dynamics(), request.engine());

        if (!errors.isEmpty()) {
            throw ApiException.validation(errors);
        }
    }

    private void validateEngine(List<FieldViolation> errors, VehicleRequest.Engine engine) {
        if (engine == null) {
            return;
        }
        Integer idle = engine.idleRpm();
        Integer redline = engine.redlineRpm();
        boolean idleValid = requireRange(errors, "engine.idleRpm", idle, 400, 2_000, "Idle speed", "rpm");
        boolean redlineValid = requireRange(errors, "engine.redlineRpm", redline, 2_000, 20_000, "Redline", "rpm");
        boolean torqueValid = requireRange(errors, "engine.peakTorqueNm", engine.peakTorqueNm(), 10, 3_000, "Peak torque", "N·m");
        boolean powerValid = requireRange(errors, "engine.peakPowerKw", engine.peakPowerKw(), 1, 2_000, "Peak power", "kW");
        boolean torqueRpmValid = requireRange(errors, "engine.peakTorqueRpm", engine.peakTorqueRpm(), 0, 25_000, "Peak-torque speed", "rpm");
        boolean powerRpmValid = requireRange(errors, "engine.peakPowerRpm", engine.peakPowerRpm(), 0, 25_000, "Peak-power speed", "rpm");

        if (idleValid && redlineValid && redline <= idle) {
            errors.add(new FieldViolation("engine.redlineRpm", "RANGE",
                    "Redline must be greater than idle speed (" + idle + " rpm)."));
        }

        if (idleValid && redlineValid && torqueRpmValid
                && (engine.peakTorqueRpm() <= idle || engine.peakTorqueRpm() >= redline)) {
            errors.add(new FieldViolation("engine.peakTorqueRpm", "RANGE",
                    "Peak-torque speed must lie strictly between idle and redline."));
        }

        if (idleValid && redlineValid && powerRpmValid
                && (engine.peakPowerRpm() <= idle || engine.peakPowerRpm() >= redline)) {
            errors.add(new FieldViolation("engine.peakPowerRpm", "RANGE",
                    "Peak-power speed must lie strictly between idle and redline."));
        }

        if (powerValid && powerRpmValid && torqueValid && engine.peakPowerRpm() > 0) {
            double impliedTorque = engine.peakPowerKw().doubleValue() * 1_000
                    / (engine.peakPowerRpm() * RPM_TO_RAD_S);
            double allowed = engine.peakTorqueNm().doubleValue() * PEAK_TORQUE_TOLERANCE;
            if (impliedTorque > allowed) {
                errors.add(new FieldViolation("engine.peakPowerKw", "NAMEPLATE",
                        "Peak power implies %.1f N·m at the peak-power speed, above the stated %.1f N·m peak torque."
                                .formatted(impliedTorque, engine.peakTorqueNm().doubleValue())));
            }
        }

        List<VehicleRequest.TorquePoint> curve = engine.torqueCurve();
        if (curve == null || curve.isEmpty()) {
            return;
        }
        if (curve.size() < 4) {
            errors.add(new FieldViolation("engine.torqueCurve", "SIZE",
                    "A user-supplied torque curve needs at least 4 points."));
            return;
        }

        Set<Integer> seenRpm = new HashSet<>();
        Integer previousRpm = null;
        for (int index = 0; index < curve.size(); index += 1) {
            VehicleRequest.TorquePoint point = curve.get(index);
            if (point == null || point.rpm() == null || point.torqueNm() == null) {
                continue;
            }
            String rpmField = "engine.torqueCurve[" + index + "].rpm";
            String torqueField = "engine.torqueCurve[" + index + "].torqueNm";
            if (!seenRpm.add(point.rpm())) {
                errors.add(new FieldViolation(rpmField, "DUPLICATE",
                        "Torque-curve RPM values must be unique."));
            }
            if (previousRpm != null && point.rpm() <= previousRpm) {
                errors.add(new FieldViolation(rpmField, "ORDER",
                        "Torque-curve RPM values must strictly increase."));
            }
            previousRpm = point.rpm();
            if (point.torqueNm().signum() < 0) {
                errors.add(new FieldViolation(torqueField, "RANGE",
                        "Torque-curve values must be zero or greater."));
            }
            if (idleValid && redlineValid
                    && (point.rpm() < idle || point.rpm() > redline)) {
                errors.add(new FieldViolation(rpmField, "RANGE",
                        "Torque-curve points must lie within idle–redline."));
            }
        }

        VehicleRequest.TorquePoint first = curve.get(0);
        VehicleRequest.TorquePoint last = curve.get(curve.size() - 1);
        if (first != null && first.rpm() != null && idleValid
                && Math.abs(first.rpm() - idle) > ENDPOINT_TOLERANCE_RPM) {
            errors.add(new FieldViolation("engine.torqueCurve", "ENDPOINT",
                    "A user-supplied torque curve must begin at idle speed (" + idle + " rpm)."));
        }
        if (last != null && last.rpm() != null && redlineValid
                && Math.abs(last.rpm() - redline) > ENDPOINT_TOLERANCE_RPM) {
            errors.add(new FieldViolation("engine.torqueCurve", "ENDPOINT",
                    "A user-supplied torque curve must end at redline (" + redline + " rpm)."));
        }
    }

    private void validateTransmission(List<FieldViolation> errors, VehicleRequest.Transmission transmission) {
        if (transmission == null) {
            return;
        }
        List<BigDecimal> ratios = transmission.gearRatios();
        if (ratios == null || ratios.isEmpty()) {
            errors.add(new FieldViolation("transmission.gearRatios", "REQUIRED",
                    "At least one gear ratio is required."));
        } else {
            if (ratios.size() > 10) {
                errors.add(new FieldViolation("transmission.gearRatios", "SIZE",
                        "A vehicle may have at most 10 gear ratios."));
            }
            for (int index = 0; index < ratios.size(); index += 1) {
                requireRange(errors, "transmission.gearRatios[" + index + "]", ratios.get(index),
                        0.2, 8, "Gear ratio", "—");
            }
        }
        requireRange(errors, "transmission.finalDrive", transmission.finalDrive(), 0.5, 8, "Final drive", "—");
        requireRange(errors, "transmission.efficiency", transmission.efficiency(), 0.3, 1, "Transmission efficiency", "—");
        requireRange(errors, "transmission.shiftTimeMs", transmission.shiftTimeMs(), 0, 2_000, "Shift time", "ms");
    }

    private void validateWheels(List<FieldViolation> errors, VehicleRequest.Wheels wheels) {
        if (wheels == null) {
            return;
        }
        requireRange(errors, "wheels.rollingRadiusM", wheels.rollingRadiusM(), 0.15, 0.65, "Rolling radius", "m");
        requireRange(errors, "wheels.wheelInertiaKgm2", wheels.wheelInertiaKgm2(), 0, 20, "Wheel/axle inertia", "kg·m²");
    }

    private void validateAero(List<FieldViolation> errors, VehicleRequest.Aero aero) {
        if (aero == null) {
            return;
        }
        requireRange(errors, "aero.dragCoefficient", aero.dragCoefficient(), 0.05, 2, "Drag coefficient", "—");
        requireRange(errors, "aero.frontalAreaM2", aero.frontalAreaM2(), 0.3, 10, "Frontal area", "m²");
        requireRange(errors, "aero.airDensityKgM3", aero.airDensityKgM3(), 0.5, 1.6, "Air density", "kg/m³");
    }

    private void validateTires(List<FieldViolation> errors, VehicleRequest.Tires tires) {
        if (tires == null) {
            return;
        }
        requireRange(errors, "tires.rollingResistanceCoefficient", tires.rollingResistanceCoefficient(),
                0.002, 0.1, "Rolling-resistance coefficient", "—");
        requireRange(errors, "tires.longitudinalMu", tires.longitudinalMu(), 0.05, 1.5, "Longitudinal friction", "—");
    }

    private void validateFuel(List<FieldViolation> errors, VehicleRequest.Fuel fuel) {
        if (fuel == null) {
            return;
        }
        if (fuel.type() == null) {
            errors.add(new FieldViolation("fuel.type", "REQUIRED", "Fuel type is required."));
        }
        requireRange(errors, "fuel.densityKgPerL", fuel.densityKgPerL(), 0.65, 0.9, "Fuel density", "kg/L");
        requireRange(errors, "fuel.tankCapacityL", fuel.tankCapacityL(), 5, 200, "Fuel tank capacity", "L");
        requireRange(errors, "fuel.bsfcMinGPerKwh", fuel.bsfcMinGPerKwh(), 150, 600, "Minimum BSFC", "g/kWh");
        requireRange(errors, "fuel.idleFuelLph", fuel.idleFuelLph(), 0, 5, "Idle fuel flow", "L/h");
        requireRange(errors, "fuel.co2KgPerL", fuel.co2KgPerL(), 0, 5, "CO₂ factor", "kg/L");
    }

    private void validateDynamics(
            List<FieldViolation> errors,
            VehicleRequest.Dynamics dynamics,
            VehicleRequest.Engine engine
    ) {
        if (dynamics == null) {
            return;
        }
        requireRange(errors, "dynamics.wheelbaseM", dynamics.wheelbaseM(), 1.5, 5, "Wheelbase", "m");
        requireRange(errors, "dynamics.cgHeightM", dynamics.cgHeightM(), 0.2, 1.2, "Centre-of-gravity height", "m");
        boolean shareValid = requireRange(errors, "dynamics.driveAxleShare", dynamics.driveAxleShare(),
                0, 1, "Driven-axle load share", "—");
        if (shareValid && dynamics.driveAxleShare().signum() == 0) {
            errors.add(new FieldViolation("dynamics.driveAxleShare", "RANGE",
                    "The driven-axle load share must be greater than zero."));
        }
        requireRange(errors, "dynamics.engineInertiaKgm2", dynamics.engineInertiaKgm2(),
                0, 2, "Engine rotating inertia", "kg·m²");
        requireRange(errors, "dynamics.clutchCapacityNm", dynamics.clutchCapacityNm(),
                10, 5_000, "Clutch capacity", "N·m");

        if (engine != null && engine.idleRpm() != null && engine.redlineRpm() != null) {
            boolean launchValid = requireRange(errors, "dynamics.launchRpm", dynamics.launchRpm(),
                    engine.idleRpm().doubleValue(), engine.redlineRpm().doubleValue(), "Launch speed", "rpm");
            if (launchValid && dynamics.launchRpm() >= engine.redlineRpm()) {
                errors.add(new FieldViolation("dynamics.launchRpm", "RANGE",
                        "Launch speed must be below redline."));
            }
        }
    }

    private boolean requireRange(
            List<FieldViolation> errors,
            String field,
            BigDecimal value,
            double min,
            double max,
            String label,
            String unit
    ) {
        if (value == null) {
            errors.add(new FieldViolation(field, "REQUIRED", label + " is required."));
            return false;
        }
        return requireRange(errors, field, value.doubleValue(), min, max, label, unit);
    }

    private boolean requireRange(
            List<FieldViolation> errors,
            String field,
            Integer value,
            double min,
            double max,
            String label,
            String unit
    ) {
        if (value == null) {
            errors.add(new FieldViolation(field, "REQUIRED", label + " is required."));
            return false;
        }
        return requireRange(errors, field, value.doubleValue(), min, max, label, unit);
    }

    private boolean requireRange(
            List<FieldViolation> errors,
            String field,
            double value,
            double min,
            double max,
            String label,
            String unit
    ) {
        if (Double.isNaN(value) || Double.isInfinite(value) || value < min || value > max) {
            errors.add(new FieldViolation(field, "RANGE",
                    "%s must be between %s and %s %s; received %s."
                            .formatted(label, format(min), format(max), unit, format(value))));
            return false;
        }
        return true;
    }

    private String format(double value) {
        if (value == Math.rint(value)) {
            return Long.toString((long) value);
        }
        return BigDecimal.valueOf(value).stripTrailingZeros().toPlainString();
    }
}
