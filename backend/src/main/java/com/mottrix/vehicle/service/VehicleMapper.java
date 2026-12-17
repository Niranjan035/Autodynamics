package com.mottrix.vehicle.service;

import com.mottrix.common.UuidV7;
import com.mottrix.vehicle.api.dto.VehicleRequest;
import com.mottrix.vehicle.api.dto.VehicleResponse;
import com.mottrix.vehicle.api.dto.VehicleSummaryResponse;
import com.mottrix.vehicle.domain.AeroSpec;
import com.mottrix.vehicle.domain.DynamicsSpec;
import com.mottrix.vehicle.domain.EngineSpec;
import com.mottrix.vehicle.domain.FuelSpec;
import com.mottrix.vehicle.domain.TireSpec;
import com.mottrix.vehicle.domain.TorqueCurveSource;
import com.mottrix.vehicle.domain.TorquePointValue;
import com.mottrix.vehicle.domain.TransmissionSpec;
import com.mottrix.vehicle.domain.Vehicle;
import com.mottrix.vehicle.domain.WheelSpec;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * Explicit mapping between the API contract and the persistence aggregate.
 * The response field names are identical to the simulation engine's
 * VehicleConfig so a stored vehicle can be handed to the engine unchanged.
 */
@Component
public class VehicleMapper {

    public Vehicle toEntity(VehicleRequest request) {
        Vehicle vehicle = new Vehicle();
        apply(request, vehicle);
        return vehicle;
    }

    public void apply(VehicleRequest request, Vehicle vehicle) {
        vehicle.setName(request.name());
        vehicle.setManufacturer(request.manufacturer());
        vehicle.setModel(request.model());
        vehicle.setDrivetrain(request.drivetrain());
        vehicle.setMassKg(request.massKg());
        vehicle.setEngine(engineSpec(request.engine()));
        vehicle.setTransmission(transmissionSpec(request.transmission()));
        vehicle.setWheels(wheelSpec(request.wheels()));
        vehicle.setAero(aeroSpec(request.aero()));
        vehicle.setTires(tireSpec(request.tires()));
        vehicle.setFuel(fuelSpec(request.fuel()));
        vehicle.setDynamics(dynamicsSpec(request.dynamics()));

        vehicle.setGearRatios(request.transmission().gearRatios());

        List<TorquePointValue> points = new ArrayList<>();
        if (request.engine().torqueCurve() != null) {
            for (VehicleRequest.TorquePoint point : request.engine().torqueCurve()) {
                points.add(new TorquePointValue(point.rpm(), point.torqueNm()));
            }
        }
        vehicle.setTorquePoints(points);
    }

    public VehicleResponse toResponse(Vehicle vehicle) {
        return new VehicleResponse(
                vehicle.getId(),
                vehicle.getName(),
                vehicle.getManufacturer(),
                vehicle.getModel(),
                vehicle.getDrivetrain(),
                vehicle.getMassKg(),
                engineResponse(vehicle),
                new VehicleResponse.Transmission(
                        List.copyOf(vehicle.getGearRatios()),
                        vehicle.getTransmission().getFinalDrive(),
                        vehicle.getTransmission().getEfficiency(),
                        vehicle.getTransmission().getShiftTimeMs()
                ),
                new VehicleResponse.Wheels(
                        vehicle.getWheels().getRollingRadiusM(),
                        vehicle.getWheels().getWheelInertiaKgm2()
                ),
                new VehicleResponse.Aero(
                        vehicle.getAero().getDragCoefficient(),
                        vehicle.getAero().getFrontalAreaM2(),
                        vehicle.getAero().getAirDensityKgM3()
                ),
                new VehicleResponse.Tires(
                        vehicle.getTires().getRollingResistanceCoefficient(),
                        vehicle.getTires().getLongitudinalMu()
                ),
                new VehicleResponse.Fuel(
                        vehicle.getFuel().getType(),
                        vehicle.getFuel().getDensityKgPerL(),
                        vehicle.getFuel().getTankCapacityL(),
                        vehicle.getFuel().getBsfcMinGPerKwh(),
                        vehicle.getFuel().getIdleFuelLph(),
                        vehicle.getFuel().getCo2KgPerL()
                ),
                new VehicleResponse.Dynamics(
                        vehicle.getDynamics().getWheelbaseM(),
                        vehicle.getDynamics().getCgHeightM(),
                        vehicle.getDynamics().getDriveAxleShare(),
                        vehicle.getDynamics().getEngineInertiaKgm2(),
                        vehicle.getDynamics().getLaunchRpm(),
                        vehicle.getDynamics().getClutchCapacityNm()
                ),
                vehicle.getVersion() == null ? 0L : vehicle.getVersion(),
                vehicle.getCreatedAt(),
                vehicle.getUpdatedAt()
        );
    }

    public VehicleSummaryResponse toSummary(Vehicle vehicle) {
        return new VehicleSummaryResponse(
                vehicle.getId(),
                vehicle.getName(),
                vehicle.getManufacturer(),
                vehicle.getModel(),
                vehicle.getDrivetrain(),
                vehicle.getMassKg(),
                vehicle.getEngine().getPeakPowerKw(),
                vehicle.getEngine().getPeakTorqueNm(),
                vehicle.getVersion() == null ? 0L : vehicle.getVersion(),
                vehicle.getCreatedAt(),
                vehicle.getUpdatedAt()
        );
    }

    public Vehicle clone(Vehicle source, String name, Instant now) {
        Vehicle copy = new Vehicle();
        copy.setId(UuidV7.generate());
        copy.setName(name);
        copy.setManufacturer(source.getManufacturer());
        copy.setModel(source.getModel());
        copy.setDrivetrain(source.getDrivetrain());
        copy.setMassKg(source.getMassKg());
        copy.setEngine(copyEngine(source.getEngine()));
        copy.setTransmission(copyTransmission(source.getTransmission()));
        copy.setWheels(copyWheels(source.getWheels()));
        copy.setAero(copyAero(source.getAero()));
        copy.setTires(copyTires(source.getTires()));
        copy.setFuel(copyFuel(source.getFuel()));
        copy.setDynamics(copyDynamics(source.getDynamics()));
        copy.setGearRatios(source.getGearRatios());
        List<TorquePointValue> points = new ArrayList<>();
        for (TorquePointValue point : source.getTorquePoints()) {
            points.add(new TorquePointValue(point.getRpm(), point.getTorqueNm()));
        }
        copy.setTorquePoints(points);
        copy.setCreatedAt(now);
        copy.setUpdatedAt(now);
        return copy;
    }

    private VehicleResponse.Engine engineResponse(Vehicle vehicle) {
        List<VehicleResponse.TorquePoint> points = vehicle.getTorquePoints().stream()
                .map(point -> new VehicleResponse.TorquePoint(point.getRpm(), point.getTorqueNm()))
                .toList();
        return new VehicleResponse.Engine(
                vehicle.getEngine().getIdleRpm(),
                vehicle.getEngine().getRedlineRpm(),
                vehicle.getEngine().getPeakPowerKw(),
                vehicle.getEngine().getPeakPowerRpm(),
                vehicle.getEngine().getPeakTorqueNm(),
                vehicle.getEngine().getPeakTorqueRpm(),
                points.isEmpty() ? null : points
        );
    }

    private EngineSpec engineSpec(VehicleRequest.Engine input) {
        EngineSpec spec = new EngineSpec();
        spec.setIdleRpm(input.idleRpm());
        spec.setRedlineRpm(input.redlineRpm());
        spec.setPeakPowerKw(input.peakPowerKw());
        spec.setPeakPowerRpm(input.peakPowerRpm());
        spec.setPeakTorqueNm(input.peakTorqueNm());
        spec.setPeakTorqueRpm(input.peakTorqueRpm());
        boolean userCurve = input.torqueCurve() != null && !input.torqueCurve().isEmpty();
        spec.setTorqueCurveSource(userCurve ? TorqueCurveSource.USER : TorqueCurveSource.DERIVED);
        return spec;
    }

    private TransmissionSpec transmissionSpec(VehicleRequest.Transmission input) {
        TransmissionSpec spec = new TransmissionSpec();
        spec.setFinalDrive(input.finalDrive());
        spec.setEfficiency(input.efficiency());
        spec.setShiftTimeMs(input.shiftTimeMs());
        return spec;
    }

    private WheelSpec wheelSpec(VehicleRequest.Wheels input) {
        WheelSpec spec = new WheelSpec();
        spec.setRollingRadiusM(input.rollingRadiusM());
        spec.setWheelInertiaKgm2(input.wheelInertiaKgm2());
        return spec;
    }

    private AeroSpec aeroSpec(VehicleRequest.Aero input) {
        AeroSpec spec = new AeroSpec();
        spec.setDragCoefficient(input.dragCoefficient());
        spec.setFrontalAreaM2(input.frontalAreaM2());
        spec.setAirDensityKgM3(input.airDensityKgM3());
        return spec;
    }

    private TireSpec tireSpec(VehicleRequest.Tires input) {
        TireSpec spec = new TireSpec();
        spec.setRollingResistanceCoefficient(input.rollingResistanceCoefficient());
        spec.setLongitudinalMu(input.longitudinalMu());
        return spec;
    }

    private FuelSpec fuelSpec(VehicleRequest.Fuel input) {
        FuelSpec spec = new FuelSpec();
        spec.setType(input.type());
        spec.setDensityKgPerL(input.densityKgPerL());
        spec.setTankCapacityL(input.tankCapacityL());
        spec.setBsfcMinGPerKwh(input.bsfcMinGPerKwh());
        spec.setIdleFuelLph(input.idleFuelLph());
        spec.setCo2KgPerL(input.co2KgPerL());
        return spec;
    }

    private DynamicsSpec dynamicsSpec(VehicleRequest.Dynamics input) {
        DynamicsSpec spec = new DynamicsSpec();
        spec.setWheelbaseM(input.wheelbaseM());
        spec.setCgHeightM(input.cgHeightM());
        spec.setDriveAxleShare(input.driveAxleShare());
        spec.setEngineInertiaKgm2(input.engineInertiaKgm2());
        spec.setLaunchRpm(input.launchRpm());
        spec.setClutchCapacityNm(input.clutchCapacityNm());
        return spec;
    }

    private EngineSpec copyEngine(EngineSpec source) {
        EngineSpec copy = new EngineSpec();
        copy.setIdleRpm(source.getIdleRpm());
        copy.setRedlineRpm(source.getRedlineRpm());
        copy.setPeakPowerKw(source.getPeakPowerKw());
        copy.setPeakPowerRpm(source.getPeakPowerRpm());
        copy.setPeakTorqueNm(source.getPeakTorqueNm());
        copy.setPeakTorqueRpm(source.getPeakTorqueRpm());
        copy.setTorqueCurveSource(source.getTorqueCurveSource());
        return copy;
    }

    private TransmissionSpec copyTransmission(TransmissionSpec source) {
        TransmissionSpec copy = new TransmissionSpec();
        copy.setFinalDrive(source.getFinalDrive());
        copy.setEfficiency(source.getEfficiency());
        copy.setShiftTimeMs(source.getShiftTimeMs());
        return copy;
    }

    private WheelSpec copyWheels(WheelSpec source) {
        WheelSpec copy = new WheelSpec();
        copy.setRollingRadiusM(source.getRollingRadiusM());
        copy.setWheelInertiaKgm2(source.getWheelInertiaKgm2());
        return copy;
    }

    private AeroSpec copyAero(AeroSpec source) {
        AeroSpec copy = new AeroSpec();
        copy.setDragCoefficient(source.getDragCoefficient());
        copy.setFrontalAreaM2(source.getFrontalAreaM2());
        copy.setAirDensityKgM3(source.getAirDensityKgM3());
        return copy;
    }

    private TireSpec copyTires(TireSpec source) {
        TireSpec copy = new TireSpec();
        copy.setRollingResistanceCoefficient(source.getRollingResistanceCoefficient());
        copy.setLongitudinalMu(source.getLongitudinalMu());
        return copy;
    }

    private FuelSpec copyFuel(FuelSpec source) {
        FuelSpec copy = new FuelSpec();
        copy.setType(source.getType());
        copy.setDensityKgPerL(source.getDensityKgPerL());
        copy.setTankCapacityL(source.getTankCapacityL());
        copy.setBsfcMinGPerKwh(source.getBsfcMinGPerKwh());
        copy.setIdleFuelLph(source.getIdleFuelLph());
        copy.setCo2KgPerL(source.getCo2KgPerL());
        return copy;
    }

    private DynamicsSpec copyDynamics(DynamicsSpec source) {
        DynamicsSpec copy = new DynamicsSpec();
        copy.setWheelbaseM(source.getWheelbaseM());
        copy.setCgHeightM(source.getCgHeightM());
        copy.setDriveAxleShare(source.getDriveAxleShare());
        copy.setEngineInertiaKgm2(source.getEngineInertiaKgm2());
        copy.setLaunchRpm(source.getLaunchRpm());
        copy.setClutchCapacityNm(source.getClutchCapacityNm());
        return copy;
    }
}
