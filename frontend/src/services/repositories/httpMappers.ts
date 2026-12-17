import type {
  Drivetrain,
  EngineResult,
  FuelType,
  SimulationModule,
  VehicleConfig,
} from "../../engine";
import { ApiError } from "../api/errors";
import type {
  PageResult,
  SimulationRun,
  SimulationRunSummary,
  VehicleInput,
  VehicleRecord,
  VehicleSummary,
} from "./types";

const DRIVETRAINS: readonly Drivetrain[] = ["FWD", "RWD", "AWD"];
const FUEL_TYPES: readonly FuelType[] = ["petrol", "diesel", "e10", "e85", "custom"];
const SIMULATION_MODULES: readonly SimulationModule[] = [
  "ENGINE_CURVE",
  "GEARBOX",
  "ACCELERATION",
  "BRAKING",
  "FUEL",
  "ROAD",
];

function malformed(path: string, expected: string): never {
  throw new ApiError(`The server returned an unexpected ${path} value; expected ${expected}.`, {
    code: "INVALID_RESPONSE",
  });
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    malformed(path, "an object");
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim().length === 0) malformed(path, "a non-empty string");
  return value;
}

function number(value: unknown, path: string): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  malformed(path, "a finite number");
}

function integer(value: unknown, path: string): number {
  const parsed = number(value, path);
  if (!Number.isInteger(parsed)) malformed(path, "an integer");
  return parsed;
}

function boolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") malformed(path, "a boolean");
  return value;
}

function drivetrain(value: unknown): Drivetrain {
  if (typeof value !== "string" || !DRIVETRAINS.includes(value as Drivetrain)) {
    malformed("drivetrain", "FWD, RWD, or AWD");
  }
  return value as Drivetrain;
}

function fuelType(value: unknown): FuelType {
  if (typeof value !== "string" || !FUEL_TYPES.includes(value as FuelType)) {
    malformed("fuel.type", FUEL_TYPES.join(", "));
  }
  return value as FuelType;
}

function simulationModule(value: unknown): SimulationModule {
  if (typeof value !== "string" || !SIMULATION_MODULES.includes(value as SimulationModule)) {
    malformed("simulationType", "a known simulation module");
  }
  return value as SimulationModule;
}

function array(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) malformed(path, "an array");
  return value;
}

export function vehicleConfigFrom(value: unknown, path = "vehicle"): VehicleConfig {
  const raw = record(value, path);
  const engine = record(raw.engine, `${path}.engine`);
  const transmission = record(raw.transmission, `${path}.transmission`);
  const wheels = record(raw.wheels, `${path}.wheels`);
  const aero = record(raw.aero, `${path}.aero`);
  const tires = record(raw.tires, `${path}.tires`);
  const fuel = record(raw.fuel, `${path}.fuel`);
  const dynamics = record(raw.dynamics, `${path}.dynamics`);

  const torqueCurve = Array.isArray(engine.torqueCurve)
    ? engine.torqueCurve.map((point, index) => {
        const entry = record(point, `${path}.engine.torqueCurve[${index}]`);
        return {
          rpm: integer(entry.rpm, `${path}.engine.torqueCurve[${index}].rpm`),
          torqueNm: number(entry.torqueNm, `${path}.engine.torqueCurve[${index}].torqueNm`),
        };
      })
    : undefined;

  return {
    id: text(raw.id, `${path}.id`),
    name: text(raw.name, `${path}.name`),
    manufacturer: text(raw.manufacturer, `${path}.manufacturer`),
    model: text(raw.model, `${path}.model`),
    drivetrain: drivetrain(raw.drivetrain),
    massKg: number(raw.massKg, `${path}.massKg`),
    engine: {
      idleRpm: integer(engine.idleRpm, `${path}.engine.idleRpm`),
      redlineRpm: integer(engine.redlineRpm, `${path}.engine.redlineRpm`),
      peakPowerKw: number(engine.peakPowerKw, `${path}.engine.peakPowerKw`),
      peakPowerRpm: integer(engine.peakPowerRpm, `${path}.engine.peakPowerRpm`),
      peakTorqueNm: number(engine.peakTorqueNm, `${path}.engine.peakTorqueNm`),
      peakTorqueRpm: integer(engine.peakTorqueRpm, `${path}.engine.peakTorqueRpm`),
      ...(torqueCurve && torqueCurve.length > 0 ? { torqueCurve } : {}),
    },
    transmission: {
      gearRatios: array(transmission.gearRatios, `${path}.transmission.gearRatios`).map(
        (ratio, index) => number(ratio, `${path}.transmission.gearRatios[${index}]`),
      ),
      finalDrive: number(transmission.finalDrive, `${path}.transmission.finalDrive`),
      efficiency: number(transmission.efficiency, `${path}.transmission.efficiency`),
      shiftTimeMs: integer(transmission.shiftTimeMs, `${path}.transmission.shiftTimeMs`),
    },
    wheels: {
      rollingRadiusM: number(wheels.rollingRadiusM, `${path}.wheels.rollingRadiusM`),
      wheelInertiaKgm2: number(wheels.wheelInertiaKgm2, `${path}.wheels.wheelInertiaKgm2`),
    },
    aero: {
      dragCoefficient: number(aero.dragCoefficient, `${path}.aero.dragCoefficient`),
      frontalAreaM2: number(aero.frontalAreaM2, `${path}.aero.frontalAreaM2`),
      airDensityKgM3: number(aero.airDensityKgM3, `${path}.aero.airDensityKgM3`),
    },
    tires: {
      rollingResistanceCoefficient: number(
        tires.rollingResistanceCoefficient,
        `${path}.tires.rollingResistanceCoefficient`,
      ),
      longitudinalMu: number(tires.longitudinalMu, `${path}.tires.longitudinalMu`),
    },
    fuel: {
      type: fuelType(fuel.type),
      densityKgPerL: number(fuel.densityKgPerL, `${path}.fuel.densityKgPerL`),
      tankCapacityL: number(fuel.tankCapacityL, `${path}.fuel.tankCapacityL`),
      bsfcMinGPerKwh: number(fuel.bsfcMinGPerKwh, `${path}.fuel.bsfcMinGPerKwh`),
      idleFuelLph: number(fuel.idleFuelLph, `${path}.fuel.idleFuelLph`),
      co2KgPerL: number(fuel.co2KgPerL, `${path}.fuel.co2KgPerL`),
    },
    dynamics: {
      wheelbaseM: number(dynamics.wheelbaseM, `${path}.dynamics.wheelbaseM`),
      cgHeightM: number(dynamics.cgHeightM, `${path}.dynamics.cgHeightM`),
      driveAxleShare: number(dynamics.driveAxleShare, `${path}.dynamics.driveAxleShare`),
      engineInertiaKgm2: number(
        dynamics.engineInertiaKgm2,
        `${path}.dynamics.engineInertiaKgm2`,
      ),
      launchRpm: integer(dynamics.launchRpm, `${path}.dynamics.launchRpm`),
      clutchCapacityNm: number(dynamics.clutchCapacityNm, `${path}.dynamics.clutchCapacityNm`),
    },
  };
}

export function vehicleRecordFrom(value: unknown): VehicleRecord {
  const config = vehicleConfigFrom(value);
  const raw = record(value, "vehicle");
  return {
    ...config,
    version: integer(raw.version, "vehicle.version"),
    createdAt: text(raw.createdAt, "vehicle.createdAt"),
    updatedAt: text(raw.updatedAt, "vehicle.updatedAt"),
  };
}

export function vehicleSummaryFrom(value: unknown): VehicleSummary {
  const raw = record(value, "vehicle summary");
  return {
    id: text(raw.id, "vehicle.id"),
    name: text(raw.name, "vehicle.name"),
    manufacturer: text(raw.manufacturer, "vehicle.manufacturer"),
    model: text(raw.model, "vehicle.model"),
    drivetrain: drivetrain(raw.drivetrain),
    massKg: number(raw.massKg, "vehicle.massKg"),
    peakPowerKw: number(raw.peakPowerKw, "vehicle.peakPowerKw"),
    peakTorqueNm: number(raw.peakTorqueNm, "vehicle.peakTorqueNm"),
    version: integer(raw.version, "vehicle.version"),
    createdAt: text(raw.createdAt, "vehicle.createdAt"),
    updatedAt: text(raw.updatedAt, "vehicle.updatedAt"),
  };
}

export function pageResultFrom<T>(value: unknown, mapItem: (item: unknown) => T): PageResult<T> {
  const raw = record(value, "page");
  return {
    items: array(raw.items, "page.items").map(mapItem),
    page: integer(raw.page, "page.page"),
    size: integer(raw.size, "page.size"),
    totalElements: integer(raw.totalElements, "page.totalElements"),
    totalPages: integer(raw.totalPages, "page.totalPages"),
  };
}

export function vehicleRequestBody(input: VehicleInput, version?: number): Record<string, unknown> {
  const torqueCurve =
    input.engine.torqueCurve && input.engine.torqueCurve.length > 0
      ? input.engine.torqueCurve.map((point) => ({ rpm: point.rpm, torqueNm: point.torqueNm }))
      : undefined;
  const engine = {
    idleRpm: input.engine.idleRpm,
    redlineRpm: input.engine.redlineRpm,
    peakPowerKw: input.engine.peakPowerKw,
    peakPowerRpm: input.engine.peakPowerRpm,
    peakTorqueNm: input.engine.peakTorqueNm,
    peakTorqueRpm: input.engine.peakTorqueRpm,
    ...(torqueCurve ? { torqueCurve } : {}),
  };

  return {
    ...input,
    engine,
    transmission: {
      gearRatios: [...input.transmission.gearRatios],
      finalDrive: input.transmission.finalDrive,
      efficiency: input.transmission.efficiency,
      shiftTimeMs: input.transmission.shiftTimeMs,
    },
    ...(version === undefined ? {} : { version }),
  };
}

export function simulationSummaryFrom(value: unknown): SimulationRunSummary {
  const raw = record(value, "simulation summary");
  return {
    id: text(raw.id, "simulation.id"),
    simulationId: text(raw.simulationId, "simulation.simulationId"),
    vehicleId: text(raw.vehicleId, "simulation.vehicleId"),
    vehicleName: text(raw.vehicleName, "simulation.vehicleName"),
    simulationType: simulationModule(raw.simulationType),
    engineVersion: text(raw.engineVersion, "simulation.engineVersion"),
    modelVersion: text(raw.modelVersion, "simulation.modelVersion"),
    ok: boolean(raw.ok, "simulation.ok"),
    createdAt: text(raw.createdAt, "simulation.createdAt"),
  };
}

function envelopeFrom(value: unknown): EngineResult<unknown> {
  const raw = record(value, "simulation.envelope");
  if (typeof raw.ok !== "boolean") malformed("simulation.envelope.ok", "a boolean");
  const meta = record(raw.meta, "simulation.envelope.meta");
  text(meta.simulationId, "simulation.envelope.meta.simulationId");
  simulationModule(meta.model);
  text(meta.engineVersion, "simulation.envelope.meta.engineVersion");
  text(meta.modelVersion, "simulation.envelope.meta.modelVersion");
  record(meta.inputs, "simulation.envelope.meta.inputs");
  return raw as unknown as EngineResult<unknown>;
}

export function simulationRunFrom(value: unknown): SimulationRun {
  const summary = simulationSummaryFrom(value);
  const raw = record(value, "simulation");
  return {
    ...summary,
    inputHash: text(raw.inputHash, "simulation.inputHash"),
    schemaVersion: integer(raw.schemaVersion, "simulation.schemaVersion"),
    vehicleSnapshot: vehicleConfigFrom(raw.vehicleSnapshot, "simulation.vehicleSnapshot"),
    envelope: envelopeFrom(raw.envelope),
  };
}

export function simulationRequestBody(run: {
  vehicleId: string;
  vehicleSnapshot: VehicleConfig;
  envelope: EngineResult<unknown>;
  schemaVersion?: number;
}): Record<string, unknown> {
  return {
    vehicleId: run.vehicleId,
    vehicleSnapshot: run.vehicleSnapshot,
    envelope: run.envelope,
    ...(run.schemaVersion === undefined ? {} : { schemaVersion: run.schemaVersion }),
  };
}
