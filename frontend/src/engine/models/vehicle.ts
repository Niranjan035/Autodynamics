/**
 * Vehicle configuration model, creation/update/clone helpers, validation, and
 * normalization to the immutable SI model used by every solver.
 *
 * Reference: docs/engineering/vehicle-models.md.
 */

import {
  DEFAULT_DRIVE_AXLE_SHARE,
  DEFAULT_DYNAMICS,
  DEFAULT_FUEL_PROPERTIES,
  STANDARD_AIR_DENSITY_KG_M3,
} from "../core/constants";
import type { Assumption, Diagnostic } from "../core/diagnostics";
import {
  DiagnosticCodes,
  assumptions,
  dedupeDiagnostics,
  errorDiagnostic,
  filterBySeverity,
  hasErrors,
  warningDiagnostic,
} from "../core/diagnostics";
import { isFiniteNumber } from "../core/numerics";
import type { EngineResult, SimulationContext, UnitDescriptor } from "../core/result";
import {
  SI_UNITS,
  buildMeta,
  engineFailure,
  engineSuccess,
} from "../core/result";
import { rpmToRadS } from "../core/units";
import {
  checkArrayLength,
  checkNumber,
  checkRequiredString,
  VEHICLE_LIMITS,
} from "../core/validation";
import type { CurveAnchor, CurvePeaks } from "./engine-curve";
import { buildTorqueCurve } from "./engine-curve";

/* ------------------------------------------------------------------ */
/* Configuration types                                                 */
/* ------------------------------------------------------------------ */

export type Drivetrain = "FWD" | "RWD" | "AWD";
export type FuelType = "petrol" | "diesel" | "e10" | "e85" | "custom";

export interface TorqueCurvePointInput {
  readonly rpm: number;
  readonly torqueNm: number;
}

export interface EngineConfigInput {
  readonly idleRpm: number;
  readonly redlineRpm: number;
  readonly peakPowerKw: number;
  readonly peakPowerRpm: number;
  readonly peakTorqueNm: number;
  readonly peakTorqueRpm: number;
  /** Optional measured curve in RPM / N·m. Must include idle and redline. */
  readonly torqueCurve?: readonly TorqueCurvePointInput[];
}

export interface TransmissionConfigInput {
  /** Conventional descending order, first gear first. */
  readonly gearRatios: readonly number[];
  readonly finalDrive: number;
  /** Lumped crank-to-wheel efficiency, 0–1. */
  readonly efficiency: number;
  readonly shiftTimeMs: number;
}

export interface WheelConfigInput {
  readonly rollingRadiusM: number;
  readonly wheelInertiaKgm2: number;
}

export interface AeroConfigInput {
  readonly dragCoefficient: number;
  readonly frontalAreaM2: number;
  readonly airDensityKgM3: number;
}

export interface TireConfigInput {
  readonly rollingResistanceCoefficient: number;
  readonly longitudinalMu: number;
}

export interface FuelConfigInput {
  readonly type: FuelType;
  readonly densityKgPerL: number;
  readonly tankCapacityL: number;
  readonly bsfcMinGPerKwh: number;
  readonly idleFuelLph: number;
  readonly co2KgPerL: number;
}

export interface DynamicsConfigInput {
  readonly wheelbaseM: number;
  readonly cgHeightM: number;
  /** Static normal-load share on the driven axle. */
  readonly driveAxleShare: number;
  readonly engineInertiaKgm2: number;
  readonly launchRpm: number;
  readonly clutchCapacityNm: number;
}

export interface VehicleConfig {
  readonly id: string;
  readonly name: string;
  readonly manufacturer: string;
  readonly model: string;
  readonly drivetrain: Drivetrain;
  readonly massKg: number;
  readonly engine: EngineConfigInput;
  readonly transmission: TransmissionConfigInput;
  readonly wheels: WheelConfigInput;
  readonly aero: AeroConfigInput;
  readonly tires: TireConfigInput;
  readonly fuel: FuelConfigInput;
  readonly dynamics: DynamicsConfigInput;
}

export interface VehicleConfigSeed {
  readonly id: string;
  readonly name: string;
  readonly manufacturer: string;
  readonly model: string;
  readonly drivetrain?: Drivetrain;
  readonly massKg: number;
  readonly engine: {
    readonly idleRpm: number;
    readonly redlineRpm: number;
    readonly peakPowerKw: number;
    readonly peakPowerRpm: number;
    readonly peakTorqueNm: number;
    readonly peakTorqueRpm: number;
    readonly torqueCurve?: readonly TorqueCurvePointInput[];
  };
  readonly transmission: {
    readonly gearRatios: readonly number[];
    readonly finalDrive: number;
    readonly efficiency: number;
    readonly shiftTimeMs?: number;
  };
  readonly wheels: {
    readonly rollingRadiusM: number;
    readonly wheelInertiaKgm2?: number;
  };
  readonly aero: {
    readonly dragCoefficient: number;
    readonly frontalAreaM2: number;
    readonly airDensityKgM3?: number;
  };
  readonly tires: {
    readonly rollingResistanceCoefficient: number;
    readonly longitudinalMu: number;
  };
  readonly fuel: {
    readonly type: FuelType;
    readonly tankCapacityL: number;
    readonly densityKgPerL?: number;
    readonly bsfcMinGPerKwh?: number;
    readonly idleFuelLph?: number;
    readonly co2KgPerL?: number;
  };
  readonly dynamics?: Partial<DynamicsConfigInput>;
}

export interface VehicleConfigPatch {
  readonly name?: string;
  readonly manufacturer?: string;
  readonly model?: string;
  readonly drivetrain?: Drivetrain;
  readonly massKg?: number;
  readonly engine?: Partial<EngineConfigInput>;
  readonly transmission?: Partial<TransmissionConfigInput>;
  readonly wheels?: Partial<WheelConfigInput>;
  readonly aero?: Partial<AeroConfigInput>;
  readonly tires?: Partial<TireConfigInput>;
  readonly fuel?: Partial<FuelConfigInput>;
  readonly dynamics?: Partial<DynamicsConfigInput>;
}

/* ------------------------------------------------------------------ */
/* Normalized types                                                    */
/* ------------------------------------------------------------------ */

export interface NormalizedEngine {
  readonly idleRadS: number;
  readonly redlineRadS: number;
  readonly peakTorqueNm: number;
  readonly peakTorqueRadS: number;
  readonly peakPowerW: number;
  readonly peakPowerRadS: number;
  readonly declaredPeakTorqueNm: number;
  readonly declaredPeakTorqueRadS: number;
  readonly declaredPeakPowerW: number;
  readonly declaredPeakPowerRadS: number;
  readonly curve: readonly CurveAnchor[];
  readonly curveSource: "DERIVED" | "USER";
  readonly curvePeaks: CurvePeaks;
}

export interface NormalizedTransmission {
  readonly ratios: readonly number[];
  readonly finalDrive: number;
  readonly efficiency: number;
  readonly shiftTimeS: number;
}

export interface NormalizedVehicle {
  readonly id: string;
  readonly name: string;
  readonly manufacturer: string;
  readonly model: string;
  readonly massKg: number;
  readonly drivetrain: Drivetrain;
  readonly engine: NormalizedEngine;
  readonly transmission: NormalizedTransmission;
  readonly wheels: {
    readonly rollingRadiusM: number;
    readonly wheelInertiaKgm2: number;
  };
  readonly aero: {
    readonly dragCoefficient: number;
    readonly frontalAreaM2: number;
    readonly airDensityKgM3: number;
  };
  readonly tires: {
    readonly rollingResistanceCoefficient: number;
    readonly longitudinalMu: number;
  };
  readonly fuel: FuelConfigInput;
  readonly dynamics: {
    readonly wheelbaseM: number;
    readonly cgHeightM: number;
    readonly driveAxleShare: number;
    readonly engineInertiaKgm2: number;
    readonly launchRadS: number;
    readonly clutchCapacityNm: number;
  };
}

export interface VehicleValidationReport {
  readonly valid: boolean;
  readonly diagnostics: readonly Diagnostic[];
  readonly errors: readonly Diagnostic[];
  readonly warnings: readonly Diagnostic[];
}

/* ------------------------------------------------------------------ */
/* Creation, update, clone                                             */
/* ------------------------------------------------------------------ */

export function createVehicleConfig(seed: VehicleConfigSeed): VehicleConfig {
  const drivetrain = seed.drivetrain ?? "RWD";
  const fuelDefaults = DEFAULT_FUEL_PROPERTIES[seed.fuel.type];
  const idleRpm = seed.engine.idleRpm;
  const redlineRpm = seed.engine.redlineRpm;
  const launchDefault = Math.max(
    idleRpm + 100,
    Math.min(redlineRpm - 100, Math.round(redlineRpm * 0.45)),
  );

  return {
    id: seed.id,
    name: seed.name,
    manufacturer: seed.manufacturer,
    model: seed.model,
    drivetrain,
    massKg: seed.massKg,
    engine: {
      idleRpm,
      redlineRpm,
      peakPowerKw: seed.engine.peakPowerKw,
      peakPowerRpm: seed.engine.peakPowerRpm,
      peakTorqueNm: seed.engine.peakTorqueNm,
      peakTorqueRpm: seed.engine.peakTorqueRpm,
      ...(seed.engine.torqueCurve
        ? { torqueCurve: seed.engine.torqueCurve.map((point) => ({ ...point })) }
        : {}),
    },
    transmission: {
      gearRatios: [...seed.transmission.gearRatios],
      finalDrive: seed.transmission.finalDrive,
      efficiency: seed.transmission.efficiency,
      shiftTimeMs: seed.transmission.shiftTimeMs ?? DEFAULT_DYNAMICS.shiftTimeMs,
    },
    wheels: {
      rollingRadiusM: seed.wheels.rollingRadiusM,
      wheelInertiaKgm2: seed.wheels.wheelInertiaKgm2 ?? DEFAULT_DYNAMICS.wheelInertiaKgm2,
    },
    aero: {
      dragCoefficient: seed.aero.dragCoefficient,
      frontalAreaM2: seed.aero.frontalAreaM2,
      airDensityKgM3: seed.aero.airDensityKgM3 ?? STANDARD_AIR_DENSITY_KG_M3,
    },
    tires: {
      rollingResistanceCoefficient: seed.tires.rollingResistanceCoefficient,
      longitudinalMu: seed.tires.longitudinalMu,
    },
    fuel: {
      type: seed.fuel.type,
      densityKgPerL: seed.fuel.densityKgPerL ?? fuelDefaults.densityKgPerL,
      tankCapacityL: seed.fuel.tankCapacityL,
      bsfcMinGPerKwh: seed.fuel.bsfcMinGPerKwh ?? fuelDefaults.bsfcMinGPerKwh,
      idleFuelLph: seed.fuel.idleFuelLph ?? fuelDefaults.idleFuelLph,
      co2KgPerL: seed.fuel.co2KgPerL ?? fuelDefaults.co2KgPerL,
    },
    dynamics: {
      wheelbaseM: seed.dynamics?.wheelbaseM ?? DEFAULT_DYNAMICS.wheelbaseM,
      cgHeightM: seed.dynamics?.cgHeightM ?? DEFAULT_DYNAMICS.cgHeightM,
      driveAxleShare:
        seed.dynamics?.driveAxleShare ?? DEFAULT_DRIVE_AXLE_SHARE[drivetrain],
      engineInertiaKgm2:
        seed.dynamics?.engineInertiaKgm2 ?? DEFAULT_DYNAMICS.engineInertiaKgm2,
      launchRpm: seed.dynamics?.launchRpm ?? launchDefault,
      clutchCapacityNm:
        seed.dynamics?.clutchCapacityNm ?? seed.engine.peakTorqueNm * 1.3,
    },
  };
}

export function updateVehicleConfig(
  config: VehicleConfig,
  patch: VehicleConfigPatch,
): VehicleConfig {
  return {
    id: config.id,
    name: patch.name ?? config.name,
    manufacturer: patch.manufacturer ?? config.manufacturer,
    model: patch.model ?? config.model,
    drivetrain: patch.drivetrain ?? config.drivetrain,
    massKg: patch.massKg ?? config.massKg,
    engine: {
      ...config.engine,
      ...patch.engine,
      ...(patch.engine?.torqueCurve
        ? { torqueCurve: patch.engine.torqueCurve.map((point) => ({ ...point })) }
        : {}),
    },
    transmission: {
      ...config.transmission,
      ...patch.transmission,
      ...(patch.transmission?.gearRatios
        ? { gearRatios: [...patch.transmission.gearRatios] }
        : {}),
    },
    wheels: { ...config.wheels, ...patch.wheels },
    aero: { ...config.aero, ...patch.aero },
    tires: { ...config.tires, ...patch.tires },
    fuel: { ...config.fuel, ...patch.fuel },
    dynamics: { ...config.dynamics, ...patch.dynamics },
  };
}

export function cloneVehicleConfig(
  config: VehicleConfig,
  options: { readonly id: string; readonly name?: string },
): VehicleConfig {
  return {
    ...config,
    id: options.id,
    name: options.name ?? `${config.name} copy`,
    engine: {
      ...config.engine,
      ...(config.engine.torqueCurve
        ? { torqueCurve: config.engine.torqueCurve.map((point) => ({ ...point })) }
        : {}),
    },
    transmission: {
      ...config.transmission,
      gearRatios: [...config.transmission.gearRatios],
    },
    wheels: { ...config.wheels },
    aero: { ...config.aero },
    tires: { ...config.tires },
    fuel: { ...config.fuel },
    dynamics: { ...config.dynamics },
  };
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

const VALID_DRIVETRAINS: readonly Drivetrain[] = ["FWD", "RWD", "AWD"];
const VALID_FUEL_TYPES: readonly FuelType[] = ["petrol", "diesel", "e10", "e85", "custom"];

function dynamicLimit(
  label: string,
  unit: string,
  min: number,
  max: number,
  typicalMin?: number,
  typicalMax?: number,
): {
  label: string;
  unit: string;
  min: number;
  max: number;
  typicalMin?: number;
  typicalMax?: number;
} {
  return { label, unit, min, max, typicalMin, typicalMax };
}

export function validateVehicleConfig(config: VehicleConfig): VehicleValidationReport {
  const diagnostics: Diagnostic[] = [];

  if (!checkRequiredString(diagnostics, "name", "Vehicle name", config.name)) {
    // Continue: other fields still produce useful diagnostics.
  }
  checkRequiredString(diagnostics, "manufacturer", "Manufacturer", config.manufacturer);
  checkRequiredString(diagnostics, "model", "Model", config.model);
  checkRequiredString(diagnostics, "id", "Vehicle identifier", config.id);

  if (!VALID_DRIVETRAINS.includes(config.drivetrain)) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.OUT_OF_RANGE,
        `Drivetrain must be one of FWD, RWD, or AWD; received "${String(config.drivetrain)}".`,
        { field: "drivetrain" },
      ),
    );
  }

  checkNumber(diagnostics, "massKg", VEHICLE_LIMITS.massKg, config.massKg);

  /* Engine ---------------------------------------------------------- */
  const engine = config.engine;
  const idleValid = checkNumber(
    diagnostics,
    "engine.idleRpm",
    VEHICLE_LIMITS.idleRpm,
    engine.idleRpm,
  );
  const redlineValid = checkNumber(
    diagnostics,
    "engine.redlineRpm",
    VEHICLE_LIMITS.redlineRpm,
    engine.redlineRpm,
  );
  const torqueValid = checkNumber(
    diagnostics,
    "engine.peakTorqueNm",
    VEHICLE_LIMITS.peakTorqueNm,
    engine.peakTorqueNm,
  );
  const powerValid = checkNumber(
    diagnostics,
    "engine.peakPowerKw",
    VEHICLE_LIMITS.peakPowerKw,
    engine.peakPowerKw,
  );

  const peakTorqueRpmValid = checkNumber(
    diagnostics,
    "engine.peakTorqueRpm",
    dynamicLimit("Peak-torque speed", "rpm", 0, 25_000),
    engine.peakTorqueRpm,
  );
  const peakPowerRpmValid = checkNumber(
    diagnostics,
    "engine.peakPowerRpm",
    dynamicLimit("Peak-power speed", "rpm", 0, 25_000),
    engine.peakPowerRpm,
  );

  if (idleValid && redlineValid && engine.redlineRpm <= engine.idleRpm) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.IMPOSSIBLE_RPM_RANGE,
        `Redline (${engine.redlineRpm} rpm) must be greater than idle (${engine.idleRpm} rpm).`,
        {
          field: "engine.redlineRpm",
          suggestion: "Raise redline or lower idle so the engine has a usable speed range.",
        },
      ),
    );
  }

  if (idleValid && redlineValid) {
    if (
      peakTorqueRpmValid &&
      (engine.peakTorqueRpm <= engine.idleRpm || engine.peakTorqueRpm >= engine.redlineRpm)
    ) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.INVALID_PEAK_RPM,
          `Peak-torque speed (${engine.peakTorqueRpm} rpm) must be strictly between idle and redline.`,
          {
            field: "engine.peakTorqueRpm",
            suggestion: "Choose a peak-torque speed inside the engine's operating range.",
          },
        ),
      );
    }
    if (
      peakPowerRpmValid &&
      (engine.peakPowerRpm <= engine.idleRpm || engine.peakPowerRpm >= engine.redlineRpm)
    ) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.INVALID_PEAK_RPM,
          `Peak-power speed (${engine.peakPowerRpm} rpm) must be strictly between idle and redline.`,
          {
            field: "engine.peakPowerRpm",
            suggestion: "Choose a peak-power speed inside the engine's operating range.",
          },
        ),
      );
    }
    if (
      peakTorqueRpmValid &&
      peakPowerRpmValid &&
      engine.peakPowerRpm < engine.peakTorqueRpm
    ) {
      diagnostics.push(
        warningDiagnostic(
          DiagnosticCodes.INVALID_PEAK_RPM,
          "Peak power occurs below peak torque, which is unusual for a combustion engine.",
          {
            field: "engine.peakPowerRpm",
            suggestion: "Confirm the nameplate values; the model still runs with this ordering.",
          },
        ),
      );
    }
  }

  if (powerValid && peakPowerRpmValid && engine.peakPowerRpm > 0 && torqueValid) {
    const impliedTorque = (engine.peakPowerKw * 1000) / rpmToRadS(engine.peakPowerRpm);
    if (impliedTorque > engine.peakTorqueNm * 1.02) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.NAMEPLATE_INCONSISTENT,
          `Peak power implies ${impliedTorque.toFixed(1)} N·m at the peak-power speed, above the stated ${engine.peakTorqueNm.toFixed(1)} N·m peak torque.`,
          {
            field: "engine.peakPowerKw",
            suggestion:
              "Reduce peak power, raise peak torque, or move peak-power speed higher so the nameplate figures agree.",
            docsAnchor: "engine/model-notes",
          },
        ),
      );
    }
  }

  const curve = engine.torqueCurve;
  if (curve !== undefined) {
    if (checkArrayLength(diagnostics, "engine.torqueCurve", "Torque-curve points", curve, 4, 128)) {
      let previousRpm = -Infinity;
      for (let index = 0; index < curve.length; index += 1) {
        const point = curve[index];
        if (!point || !isFiniteNumber(point.rpm) || !isFiniteNumber(point.torqueNm)) {
          diagnostics.push(
            errorDiagnostic(
              DiagnosticCodes.NON_FINITE_VALUE,
              "Every torque-curve point needs finite RPM and torque values.",
              { field: `engine.torqueCurve[${index}]` },
            ),
          );
          continue;
        }
        if (point.torqueNm < 0) {
          diagnostics.push(
            errorDiagnostic(
              DiagnosticCodes.NEGATIVE_TORQUE,
              `Torque at point ${index + 1} is negative (${point.torqueNm} N·m).`,
              { field: `engine.torqueCurve[${index}].torqueNm` },
            ),
          );
        }
        if (point.rpm <= previousRpm) {
          diagnostics.push(
            errorDiagnostic(
              DiagnosticCodes.TORQUE_CURVE_UNSORTED,
              `Torque-curve RPM must strictly increase; point ${index + 1} is not greater than the previous point.`,
              {
                field: `engine.torqueCurve[${index}].rpm`,
                suggestion: "Sort the points and remove duplicate engine speeds.",
              },
            ),
          );
        }
        previousRpm = point.rpm;

        if (
          idleValid &&
          redlineValid &&
          (point.rpm < engine.idleRpm || point.rpm > engine.redlineRpm)
        ) {
          diagnostics.push(
            errorDiagnostic(
              DiagnosticCodes.TORQUE_CURVE_OUT_OF_RANGE,
              `Point ${index + 1} (${point.rpm} rpm) lies outside idle–redline.`,
              { field: `engine.torqueCurve[${index}].rpm` },
            ),
          );
        }
      }

      const first = curve[0];
      const last = curve[curve.length - 1];
      if (first && idleValid && Math.abs(first.rpm - engine.idleRpm) > 0.01) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.TORQUE_CURVE_ENDPOINTS,
            "A supplied torque curve must begin at idle speed.",
            {
              field: "engine.torqueCurve",
              suggestion: `Add a point at ${engine.idleRpm} rpm.`,
            },
          ),
        );
      }
      if (last && redlineValid && Math.abs(last.rpm - engine.redlineRpm) > 0.01) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.TORQUE_CURVE_ENDPOINTS,
            "A supplied torque curve must end at redline.",
            {
              field: "engine.torqueCurve",
              suggestion: `Add a point at ${engine.redlineRpm} rpm.`,
            },
          ),
        );
      }
    }
  }

  /* Transmission ---------------------------------------------------- */
  const transmission = config.transmission;
  const ratios = transmission.gearRatios;
  const ratiosValid = checkArrayLength(
    diagnostics,
    "transmission.gearRatios",
    "Gear ratios",
    ratios,
    1,
    10,
  );
  if (ratiosValid) {
    for (let index = 0; index < ratios.length; index += 1) {
      const ratio = ratios[index];
      if (ratio === undefined) continue;
      checkNumber(
        diagnostics,
        `transmission.gearRatios[${index}]`,
        VEHICLE_LIMITS.gearRatio,
        ratio,
      );
      const previous = ratios[index - 1];
      if (previous !== undefined && ratio > previous) {
        diagnostics.push(
          warningDiagnostic(
            DiagnosticCodes.GEAR_RATIOS_NOT_DESCENDING,
            `Gear ${index + 1} ratio (${ratio}) is higher than gear ${index}.`,
            {
              field: `transmission.gearRatios[${index}]`,
              suggestion:
                "Conventional transmissions descend from first to top gear; confirm this unusual configuration.",
            },
          ),
        );
      }
    }
  }

  checkNumber(
    diagnostics,
    "transmission.finalDrive",
    VEHICLE_LIMITS.finalDrive,
    transmission.finalDrive,
  );
  checkNumber(
    diagnostics,
    "transmission.efficiency",
    VEHICLE_LIMITS.transmissionEfficiency,
    transmission.efficiency,
  );
  checkNumber(
    diagnostics,
    "transmission.shiftTimeMs",
    VEHICLE_LIMITS.shiftTimeMs,
    transmission.shiftTimeMs,
  );

  if (ratiosValid && idleValid && redlineValid) {
    for (let index = 0; index < ratios.length - 1; index += 1) {
      const current = ratios[index];
      const next = ratios[index + 1];
      if (current === undefined || next === undefined || current <= 0 || next <= 0) continue;
      const postShiftRpm = (redlineValid ? engine.redlineRpm : 0) * (next / current);
      if (postShiftRpm < engine.idleRpm) {
        diagnostics.push(
          warningDiagnostic(
            DiagnosticCodes.POST_SHIFT_BELOW_IDLE,
            `After an upshift from gear ${index + 1} to ${index + 2}, engine speed would fall to ${postShiftRpm.toFixed(0)} rpm, below idle.`,
            {
              field: `transmission.gearRatios[${index + 1}]`,
              suggestion: "Close the ratio step or raise the shift point; the launch model may bog.",
            },
          ),
        );
      } else if (postShiftRpm > engine.redlineRpm) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.POST_SHIFT_ABOVE_REDLINE,
            `After an upshift from gear ${index + 1} to ${index + 2}, engine speed would rise to ${postShiftRpm.toFixed(0)} rpm, above redline.`,
            {
              field: `transmission.gearRatios[${index + 1}]`,
              suggestion: "Check the gear-ratio order; an upshift must not increase engine speed.",
            },
          ),
        );
      }
    }
  }

  /* Wheels, aero, tires --------------------------------------------- */
  const wheels = config.wheels;
  checkNumber(
    diagnostics,
    "wheels.rollingRadiusM",
    VEHICLE_LIMITS.rollingRadiusM,
    wheels.rollingRadiusM,
  );
  checkNumber(
    diagnostics,
    "wheels.wheelInertiaKgm2",
    VEHICLE_LIMITS.wheelInertiaKgm2,
    wheels.wheelInertiaKgm2,
  );

  const aero = config.aero;
  checkNumber(
    diagnostics,
    "aero.dragCoefficient",
    VEHICLE_LIMITS.dragCoefficient,
    aero.dragCoefficient,
  );
  checkNumber(
    diagnostics,
    "aero.frontalAreaM2",
    VEHICLE_LIMITS.frontalAreaM2,
    aero.frontalAreaM2,
  );
  checkNumber(
    diagnostics,
    "aero.airDensityKgM3",
    VEHICLE_LIMITS.airDensityKgM3,
    aero.airDensityKgM3,
  );

  const tires = config.tires;
  checkNumber(
    diagnostics,
    "tires.rollingResistanceCoefficient",
    VEHICLE_LIMITS.rollingResistanceCoefficient,
    tires.rollingResistanceCoefficient,
  );
  checkNumber(
    diagnostics,
    "tires.longitudinalMu",
    VEHICLE_LIMITS.longitudinalMu,
    tires.longitudinalMu,
  );

  /* Fuel ------------------------------------------------------------ */
  const fuel = config.fuel;
  if (!VALID_FUEL_TYPES.includes(fuel.type)) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.OUT_OF_RANGE,
        `Fuel type must be one of ${VALID_FUEL_TYPES.join(", ")}.`,
        { field: "fuel.type" },
      ),
    );
  }
  checkNumber(
    diagnostics,
    "fuel.densityKgPerL",
    VEHICLE_LIMITS.fuelDensityKgPerL,
    fuel.densityKgPerL,
  );
  checkNumber(
    diagnostics,
    "fuel.tankCapacityL",
    VEHICLE_LIMITS.tankCapacityL,
    fuel.tankCapacityL,
  );
  checkNumber(
    diagnostics,
    "fuel.bsfcMinGPerKwh",
    VEHICLE_LIMITS.bsfcMinGPerKwh,
    fuel.bsfcMinGPerKwh,
  );
  checkNumber(
    diagnostics,
    "fuel.idleFuelLph",
    VEHICLE_LIMITS.idleFuelLph,
    fuel.idleFuelLph,
  );
  checkNumber(diagnostics, "fuel.co2KgPerL", VEHICLE_LIMITS.co2KgPerL, fuel.co2KgPerL);

  /* Advanced dynamics ---------------------------------------------- */
  const dynamics = config.dynamics;
  checkNumber(
    diagnostics,
    "dynamics.wheelbaseM",
    VEHICLE_LIMITS.wheelbaseM,
    dynamics.wheelbaseM,
  );
  checkNumber(
    diagnostics,
    "dynamics.cgHeightM",
    VEHICLE_LIMITS.cgHeightM,
    dynamics.cgHeightM,
  );
  const shareValid = checkNumber(
    diagnostics,
    "dynamics.driveAxleShare",
    VEHICLE_LIMITS.driveAxleShare,
    dynamics.driveAxleShare,
  );
  if (shareValid && dynamics.driveAxleShare === 0) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.DRIVE_SHARE_ZERO,
        "The driven-axle load share is zero, so no tractive force can be produced.",
        {
          field: "dynamics.driveAxleShare",
          suggestion: "Enter the static normal-load share on the driven axle, for example 0.5 for RWD.",
        },
      ),
    );
  }
  checkNumber(
    diagnostics,
    "dynamics.engineInertiaKgm2",
    VEHICLE_LIMITS.engineInertiaKgm2,
    dynamics.engineInertiaKgm2,
  );
  checkNumber(
    diagnostics,
    "dynamics.clutchCapacityNm",
    VEHICLE_LIMITS.clutchCapacityNm,
    dynamics.clutchCapacityNm,
  );

  if (idleValid && redlineValid) {
    const launchValid = checkNumber(
      diagnostics,
      "dynamics.launchRpm",
      dynamicLimit(
        "Launch speed",
        "rpm",
        engine.idleRpm,
        engine.redlineRpm,
        1_500,
        5_000,
      ),
      dynamics.launchRpm,
    );
    if (launchValid && dynamics.launchRpm >= engine.redlineRpm) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.IMPOSSIBLE_RPM_RANGE,
          "Launch speed must be below redline.",
          { field: "dynamics.launchRpm" },
        ),
      );
    }
  }

  if (torqueValid && dynamics.clutchCapacityNm < engine.peakTorqueNm) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.CLUTCH_CAPACITY_BELOW_TORQUE,
        `Clutch capacity (${dynamics.clutchCapacityNm.toFixed(0)} N·m) is below peak engine torque (${engine.peakTorqueNm.toFixed(0)} N·m).`,
        {
          field: "dynamics.clutchCapacityNm",
          suggestion: "Raise clutch capacity or expect launch torque to be clipped.",
        },
      ),
    );
  }

  const deduped = dedupeDiagnostics(diagnostics);
  return {
    valid: !hasErrors(deduped),
    diagnostics: deduped,
    errors: filterBySeverity(deduped, "error"),
    warnings: filterBySeverity(deduped, "warning"),
  };
}

/* ------------------------------------------------------------------ */
/* Normalization                                                       */
/* ------------------------------------------------------------------ */

const NORMALIZATION_ASSUMPTIONS = [
  "RIGID_LONGITUDINAL_BODY",
  "CONSTANT_ROLLING_RESISTANCE",
  "NO_TIRE_SLIP_CURVE",
  "CONSTANT_TRANSMISSION_EFFICIENCY",
  "NO_WIND",
  "STEADY_STATE_TORQUE",
  "NO_THERMAL_DERATE",
  "RIGID_TIRE_SPEED_RELATION",
] as const;

const NORMALIZED_UNITS: readonly UnitDescriptor[] = [
  ...SI_UNITS,
  { quantity: "engine.idleRadS", unit: "rad/s" },
  { quantity: "engine.redlineRadS", unit: "rad/s" },
  { quantity: "engine.peakPowerW", unit: "W" },
  { quantity: "engine.peakTorqueNm", unit: "N·m" },
  { quantity: "transmission.shiftTimeS", unit: "s" },
  { quantity: "dynamics.launchRadS", unit: "rad/s" },
  {
    quantity: "engine.curve.radS",
    unit: "rad/s",
    note: "Anchor points; interpolate with the exported evaluator",
  },
  { quantity: "engine.curve.torqueNm", unit: "N·m" },
];

function deepFreeze<T>(value: T): T {
  if (Array.isArray(value)) {
    for (const entry of value) deepFreeze(entry);
  } else if (value !== null && typeof value === "object") {
    for (const entry of Object.values(value as Record<string, unknown>)) {
      deepFreeze(entry);
    }
  }
  return Object.freeze(value) as T;
}

function baseAssumptions(derivedCurve: boolean): Assumption[] {
  const codes: string[] = [...NORMALIZATION_ASSUMPTIONS];
  codes.push(derivedCurve ? "DERIVED_TORQUE_CURVE" : "USER_TORQUE_CURVE");
  return assumptions(...codes);
}

export function normalizeVehicle(
  config: VehicleConfig,
  context: SimulationContext,
): EngineResult<NormalizedVehicle, VehicleConfig> {
  const validation = validateVehicleConfig(config);
  const assumptionsList = baseAssumptions(config.engine.torqueCurve === undefined);

  if (!validation.valid) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "VEHICLE",
      inputs: config,
      assumptions: assumptionsList,
      diagnostics: validation.diagnostics,
      units: NORMALIZED_UNITS,
    });
    return engineFailure(meta);
  }

  const idleRadS = rpmToRadS(config.engine.idleRpm);
  const redlineRadS = rpmToRadS(config.engine.redlineRpm);
  const declaredPeakTorqueRadS = rpmToRadS(config.engine.peakTorqueRpm);
  const declaredPeakPowerRadS = rpmToRadS(config.engine.peakPowerRpm);
  const declaredPeakPowerW = config.engine.peakPowerKw * 1000;

  const curveOutcome = buildTorqueCurve({
    idleRadS,
    redlineRadS,
    peakTorqueNm: config.engine.peakTorqueNm,
    peakTorqueRadS: declaredPeakTorqueRadS,
    peakPowerW: declaredPeakPowerW,
    peakPowerRadS: declaredPeakPowerRadS,
    ...(config.engine.torqueCurve
      ? {
          anchors: config.engine.torqueCurve.map((point) => ({
            radS: rpmToRadS(point.rpm),
            torqueNm: point.torqueNm,
          })),
        }
      : {}),
  });

  const diagnostics: Diagnostic[] = [...validation.diagnostics, ...curveOutcome.diagnostics];

  if (!curveOutcome.ok || !curveOutcome.curve || !curveOutcome.peaks) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "VEHICLE",
      inputs: config,
      assumptions: assumptionsList,
      diagnostics,
      units: NORMALIZED_UNITS,
    });
    return engineFailure(meta);
  }

  const userCurve = curveOutcome.curve.source === "USER";
  const normalizedEngine: NormalizedEngine = {
    idleRadS,
    redlineRadS,
    peakTorqueNm: userCurve
      ? curveOutcome.peaks.peakTorqueNm
      : config.engine.peakTorqueNm,
    peakTorqueRadS: userCurve
      ? curveOutcome.peaks.peakTorqueRadS
      : declaredPeakTorqueRadS,
    peakPowerW: userCurve ? curveOutcome.peaks.peakPowerW : declaredPeakPowerW,
    peakPowerRadS: userCurve
      ? curveOutcome.peaks.peakPowerRadS
      : declaredPeakPowerRadS,
    declaredPeakTorqueNm: config.engine.peakTorqueNm,
    declaredPeakTorqueRadS,
    declaredPeakPowerW,
    declaredPeakPowerRadS,
    curve: curveOutcome.curve.anchors,
    curveSource: curveOutcome.curve.source,
    curvePeaks: curveOutcome.peaks,
  };

  const standardAir =
    Math.abs(
      config.aero.airDensityKgM3 - STANDARD_AIR_DENSITY_KG_M3,
    ) <= 1e-9;
  if (standardAir) {
    assumptionsList.push(...assumptions("STANDARD_AIR_DENSITY"));
  }

  const normalized: NormalizedVehicle = deepFreeze({
    id: config.id,
    name: config.name,
    manufacturer: config.manufacturer,
    model: config.model,
    massKg: config.massKg,
    drivetrain: config.drivetrain,
    engine: normalizedEngine,
    transmission: {
      ratios: [...config.transmission.gearRatios],
      finalDrive: config.transmission.finalDrive,
      efficiency: config.transmission.efficiency,
      shiftTimeS: config.transmission.shiftTimeMs / 1000,
    },
    wheels: {
      rollingRadiusM: config.wheels.rollingRadiusM,
      wheelInertiaKgm2: config.wheels.wheelInertiaKgm2,
    },
    aero: {
      dragCoefficient: config.aero.dragCoefficient,
      frontalAreaM2: config.aero.frontalAreaM2,
      airDensityKgM3: config.aero.airDensityKgM3,
    },
    tires: {
      rollingResistanceCoefficient: config.tires.rollingResistanceCoefficient,
      longitudinalMu: config.tires.longitudinalMu,
    },
    fuel: { ...config.fuel },
    dynamics: {
      wheelbaseM: config.dynamics.wheelbaseM,
      cgHeightM: config.dynamics.cgHeightM,
      driveAxleShare: config.dynamics.driveAxleShare,
      engineInertiaKgm2: config.dynamics.engineInertiaKgm2,
      launchRadS: rpmToRadS(config.dynamics.launchRpm),
      clutchCapacityNm: config.dynamics.clutchCapacityNm,
    },
  });

  const meta = buildMeta({
    simulationId: context.simulationId,
    model: "VEHICLE",
    inputs: config,
    assumptions: dedupeAssumptions(assumptionsList),
    diagnostics: dedupeDiagnostics(diagnostics),
    units: NORMALIZED_UNITS,
  });

  return engineSuccess(normalized, meta);
}

function dedupeAssumptions(list: readonly Assumption[]): Assumption[] {
  const seen = new Set<string>();
  const result: Assumption[] = [];
  for (const entry of list) {
    if (seen.has(entry.code)) continue;
    seen.add(entry.code);
    result.push(entry);
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Normalized-model guards and invocation shape                        */
/* ------------------------------------------------------------------ */

/**
 * Exact input envelope for a model run. The normalized vehicle is immutable and
 * is repeated in the result metadata so every output can be reproduced.
 */
export interface SimulationInvocation<O> {
  readonly vehicle: NormalizedVehicle;
  readonly options: O;
}

function requireFinite(
  diagnostics: Diagnostic[],
  field: string,
  label: string,
  value: number,
  options: { positive?: boolean; nonNegative?: boolean } = {},
): boolean {
  if (!isFiniteNumber(value)) {
    diagnostics.push(
      errorDiagnostic(DiagnosticCodes.NON_FINITE_VALUE, `${label} must be finite.`, {
        field,
      }),
    );
    return false;
  }
  if (options.positive && value <= 0) {
    diagnostics.push(
      errorDiagnostic(DiagnosticCodes.OUT_OF_RANGE, `${label} must be greater than zero.`, {
        field,
      }),
    );
    return false;
  }
  if (options.nonNegative && value < 0) {
    diagnostics.push(
      errorDiagnostic(DiagnosticCodes.OUT_OF_RANGE, `${label} must be zero or greater.`, {
        field,
      }),
    );
    return false;
  }
  return true;
}

/**
 * Defensive guard for callers that construct a `NormalizedVehicle` by hand or
 * deserialize one. `normalizeVehicle` already performs full input validation;
 * this check ensures a solver never receives non-finite or structurally broken
 * values and silently emits nonsense.
 */
export function validateNormalizedVehicle(vehicle: NormalizedVehicle): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];

  requireFinite(diagnostics, "massKg", "Test mass", vehicle.massKg, { positive: true });
  requireFinite(diagnostics, "wheels.rollingRadiusM", "Rolling radius", vehicle.wheels.rollingRadiusM, {
    positive: true,
  });
  requireFinite(diagnostics, "wheels.wheelInertiaKgm2", "Wheel inertia", vehicle.wheels.wheelInertiaKgm2, {
    nonNegative: true,
  });
  requireFinite(diagnostics, "aero.dragCoefficient", "Drag coefficient", vehicle.aero.dragCoefficient, {
    positive: true,
  });
  requireFinite(diagnostics, "aero.frontalAreaM2", "Frontal area", vehicle.aero.frontalAreaM2, {
    positive: true,
  });
  requireFinite(diagnostics, "aero.airDensityKgM3", "Air density", vehicle.aero.airDensityKgM3, {
    positive: true,
  });
  requireFinite(
    diagnostics,
    "tires.rollingResistanceCoefficient",
    "Rolling-resistance coefficient",
    vehicle.tires.rollingResistanceCoefficient,
    { nonNegative: true },
  );
  requireFinite(diagnostics, "tires.longitudinalMu", "Longitudinal friction", vehicle.tires.longitudinalMu, {
    positive: true,
  });
  requireFinite(diagnostics, "transmission.finalDrive", "Final drive", vehicle.transmission.finalDrive, {
    positive: true,
  });
  requireFinite(diagnostics, "transmission.efficiency", "Transmission efficiency", vehicle.transmission.efficiency, {
    positive: true,
  });
  requireFinite(diagnostics, "transmission.shiftTimeS", "Shift time", vehicle.transmission.shiftTimeS, {
    nonNegative: true,
  });
  requireFinite(diagnostics, "engine.idleRadS", "Idle speed", vehicle.engine.idleRadS, {
    positive: true,
  });
  requireFinite(diagnostics, "engine.redlineRadS", "Redline", vehicle.engine.redlineRadS, {
    positive: true,
  });
  requireFinite(diagnostics, "engine.peakTorqueNm", "Peak torque", vehicle.engine.peakTorqueNm, {
    nonNegative: true,
  });
  requireFinite(diagnostics, "dynamics.driveAxleShare", "Driven-axle load share", vehicle.dynamics.driveAxleShare, {
    positive: true,
  });
  requireFinite(diagnostics, "dynamics.wheelbaseM", "Wheelbase", vehicle.dynamics.wheelbaseM, {
    positive: true,
  });
  requireFinite(diagnostics, "dynamics.cgHeightM", "Centre-of-gravity height", vehicle.dynamics.cgHeightM, {
    nonNegative: true,
  });
  requireFinite(diagnostics, "dynamics.engineInertiaKgm2", "Engine inertia", vehicle.dynamics.engineInertiaKgm2, {
    nonNegative: true,
  });
  requireFinite(diagnostics, "dynamics.launchRadS", "Launch speed", vehicle.dynamics.launchRadS, {
    positive: true,
  });
  requireFinite(diagnostics, "dynamics.clutchCapacityNm", "Clutch capacity", vehicle.dynamics.clutchCapacityNm, {
    positive: true,
  });
  requireFinite(diagnostics, "fuel.densityKgPerL", "Fuel density", vehicle.fuel.densityKgPerL, {
    positive: true,
  });
  requireFinite(diagnostics, "fuel.tankCapacityL", "Fuel tank capacity", vehicle.fuel.tankCapacityL, {
    positive: true,
  });
  requireFinite(diagnostics, "fuel.bsfcMinGPerKwh", "Minimum BSFC", vehicle.fuel.bsfcMinGPerKwh, {
    positive: true,
  });
  requireFinite(diagnostics, "fuel.idleFuelLph", "Idle fuel flow", vehicle.fuel.idleFuelLph, {
    nonNegative: true,
  });

  if (vehicle.engine.redlineRadS <= vehicle.engine.idleRadS) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.IMPOSSIBLE_RPM_RANGE,
        "Normalized redline must be greater than normalized idle speed.",
        { field: "engine.redlineRadS" },
      ),
    );
  }

  if (vehicle.transmission.efficiency > 1) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.INVALID_EFFICIENCY,
        "Normalized transmission efficiency must not exceed 1.",
        { field: "transmission.efficiency" },
      ),
    );
  }

  if (vehicle.dynamics.driveAxleShare > 1) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.OUT_OF_RANGE,
        "Normalized driven-axle load share must not exceed 1.",
        { field: "dynamics.driveAxleShare" },
      ),
    );
  }

  const ratios = vehicle.transmission.ratios;
  if (!Array.isArray(ratios) || ratios.length < 1 || ratios.length > 10) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.INVALID_GEAR_COUNT,
        `A normalized vehicle must have 1–10 gear ratios; received ${ratios.length}.`,
        { field: "transmission.ratios" },
      ),
    );
  } else {
    for (let index = 0; index < ratios.length; index += 1) {
      const ratio = ratios[index];
      if (ratio === undefined || !isFiniteNumber(ratio) || ratio <= 0) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.INVALID_GEAR_RATIO,
            `Gear ${index + 1} ratio must be a finite positive number.`,
            { field: `transmission.ratios[${index}]` },
          ),
        );
      }
    }
  }

  const anchors = vehicle.engine.curve;
  if (!Array.isArray(anchors) || anchors.length < 2) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.ENGINE_CURVE_UNUSABLE,
        "The normalized torque curve needs at least two anchors.",
        { field: "engine.curve" },
      ),
    );
  } else {
    let previousRadS = -Infinity;
    for (let index = 0; index < anchors.length; index += 1) {
      const anchor = anchors[index];
      if (!anchor || !isFiniteNumber(anchor.radS) || !isFiniteNumber(anchor.torqueNm)) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.NON_FINITE_VALUE,
            `Torque-curve anchor ${index + 1} must be finite.`,
            { field: `engine.curve[${index}]` },
          ),
        );
        continue;
      }
      if (anchor.radS <= previousRadS) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.TORQUE_CURVE_UNSORTED,
            "Normalized torque-curve anchors must be strictly increasing.",
            { field: `engine.curve[${index}].radS` },
          ),
        );
      }
      if (anchor.torqueNm < 0) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.NEGATIVE_TORQUE,
            `Normalized torque-curve anchor ${index + 1} is negative.`,
            { field: `engine.curve[${index}].torqueNm` },
          ),
        );
      }
      previousRadS = anchor.radS;
    }
    const first = anchors[0];
    const last = anchors[anchors.length - 1];
    if (first && first.radS < vehicle.engine.idleRadS - 1e-6) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.TORQUE_CURVE_OUT_OF_RANGE,
          "The normalized torque curve starts below idle speed.",
          { field: "engine.curve[0].radS" },
        ),
      );
    }
    if (last && last.radS > vehicle.engine.redlineRadS + 1e-6) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.TORQUE_CURVE_OUT_OF_RANGE,
          "The normalized torque curve extends above redline.",
          { field: "engine.curve" },
        ),
      );
    }
  }

  return dedupeDiagnostics(diagnostics);
}
