/**
 * Steady-state fuel and economy model.
 *
 * Reference: docs/engineering/vehicle-models.md §8 and
 * docs/architecture/simulation-engine.md §10.
 *
 * The model is deliberately transparent:
 * - wheel power is the road-load resistance at the requested speed and grade;
 * - engine power is wheel power divided by transmission efficiency plus an
 *   explicit accessory load;
 * - BSFC is a documented smooth approximation, not a measured fuel map;
 * - economy and range are unavailable (null) when speed is zero.
 *
 * Cycle profiles are intentionally not implemented in this phase. Only
 * steady-state cruise, a speed sweep and a reference journey are reported.
 */

import {
  DEFAULT_ACCESSORY_LOAD_KW,
  FUEL_GEAR_MIN_RPM,
  RAD_S_TO_RPM,
} from "../core/constants";
import type { Diagnostic } from "../core/diagnostics";
import {
  DiagnosticCodes,
  assumptions,
  dedupeDiagnostics,
  errorDiagnostic,
  hasErrors,
  warningDiagnostic,
} from "../core/diagnostics";
import { clamp, isFiniteNumber } from "../core/numerics";
import type {
  EngineResult,
  SimulationContext,
  UnitDescriptor,
} from "../core/result";
import { SI_UNITS, buildMeta, engineFailure, engineSuccess } from "../core/result";
import { gradePctToRad, kmhToMps, mpsToKmh } from "../core/units";
import type { FieldLimit } from "../core/validation";
import { checkNumber, VEHICLE_LIMITS } from "../core/validation";
import { createVehicleCurveEvaluator, gearOverallRatio } from "./operating-point";
import { resistanceBreakdown } from "./resistance";
import type { FuelType, NormalizedVehicle, SimulationInvocation } from "./vehicle";
import { validateNormalizedVehicle } from "./vehicle";

/* ------------------------------------------------------------------ */
/* Public types                                                        */
/* ------------------------------------------------------------------ */

export type FuelPowertrainState =
  | "CRUISE"
  | "IDLE"
  | "OVERRUN"
  | "MOTORED"
  | "INFEASIBLE";

export interface FuelOptions {
  /** Cruise speed in km/h. Defaults to 100 km/h. */
  readonly speedKph?: number;
  /** Gear number (1-based) or automatic selection. Defaults to AUTO. */
  readonly gear?: number | "AUTO";
  /** Uphill positive, percent. Hard envelope ±60 %. */
  readonly gradePct?: number;
  /** Constant accessory load in kW. Defaults to 0. */
  readonly accessoryLoadKw?: number;
  /** Fuel price per litre. When omitted, costs are not reported. */
  readonly fuelPricePerL?: number | null;
  /**
   * Reference journey distance in km. Defaults to 100 km; pass `null` to omit
   * the journey block.
   */
  readonly journeyDistanceKm?: number | null;
  /** Speeds compared in the speed sweep, in km/h. */
  readonly speedSweepKph?: readonly number[];
  /** Enable a simple fuel cut during negative wheel-power demand. */
  readonly overrunFuelCut?: boolean;
}

export interface ResolvedFuelOptions {
  readonly speedKph: number;
  readonly gear: number | "AUTO";
  readonly gradePct: number;
  readonly gradeRad: number;
  readonly accessoryLoadKw: number;
  readonly fuelPricePerL: number | null;
  readonly journeyDistanceKm: number | null;
  readonly speedSweepKph: readonly number[];
  readonly overrunFuelCut: boolean;
}

export interface FuelOperatingPoint {
  readonly speedMps: number;
  readonly speedKph: number;
  /** Null at standstill. */
  readonly gear: number | null;
  readonly overallRatio: number | null;
  readonly engineRadS: number | null;
  readonly engineRpm: number | null;
  readonly wheelPowerW: number;
  readonly enginePowerW: number;
  readonly accessoryPowerW: number;
  readonly demandTorqueNm: number | null;
  readonly maxTorqueNm: number | null;
  readonly loadFactor: number | null;
  readonly bsfcGPerKwh: number | null;
  readonly fuelMassFlowGps: number | null;
  readonly fuelFlowLph: number | null;
  readonly economyLPer100Km: number | null;
  readonly rangeKm: number | null;
  readonly co2KgPerKm: number | null;
  readonly engineEfficiency: number | null;
  readonly feasible: boolean;
  readonly state: FuelPowertrainState;
}

export interface FuelJourney {
  readonly distanceKm: number;
  readonly speedKph: number;
  readonly durationH: number;
  readonly fuelUsedL: number;
  readonly economyLPer100Km: number;
  readonly cost: number | null;
  readonly costPer100Km: number | null;
  readonly co2Kg: number | null;
}

export interface FuelResult {
  readonly cruise: FuelOperatingPoint;
  readonly speedSweep: readonly FuelOperatingPoint[];
  readonly journey: FuelJourney | null;
  readonly fuelPricePerL: number | null;
  readonly accessoryLoadKw: number;
  readonly gradePct: number;
  readonly gradeRad: number;
  readonly lowerHeatingValueMjPerKg: number;
  /** Engine efficiency at the cruise point, or null when unavailable. */
  readonly engineEfficiency: number | null;
}

/* ------------------------------------------------------------------ */
/* Constants, units and fuel properties                                */
/* ------------------------------------------------------------------ */

const SPEED_LIMIT: FieldLimit = {
  label: "Cruise speed",
  unit: "km/h",
  min: 0,
  max: 400,
  typicalMin: 20,
  typicalMax: 250,
};

const SWEEP_SPEED_LIMIT: FieldLimit = {
  label: "Sweep speed",
  unit: "km/h",
  min: 0,
  max: 400,
};

const DEFAULT_SPEED_SWEEP_KPH = [30, 50, 70, 90, 100, 120, 140, 160] as const;
const DEFAULT_JOURNEY_DISTANCE_KM = 100;

/**
 * Lower heating value by fuel type (MJ/kg). These are documented reference
 * values, not measurements of a specific batch of fuel. `custom` uses the
 * petrol value as a labelled engineering default.
 */
const LOWER_HEATING_VALUE_MJ_PER_KG: Record<FuelType, number> = {
  petrol: 44.0,
  diesel: 42.8,
  e10: 42.2,
  e85: 29.2,
  custom: 44.0,
};

const BSFC_LOAD_COEFFICIENT = 0.9;
const BSFC_SPEED_COEFFICIENT = 0.06;
const MIN_LOAD_FACTOR = 0.05;
const MAX_LOAD_FACTOR = 1.0;

const FUEL_UNITS: readonly UnitDescriptor[] = [
  ...SI_UNITS,
  { quantity: "cruise.speedKph", unit: "km/h" },
  { quantity: "cruise.engineRpm", unit: "rpm" },
  { quantity: "cruise.wheelPowerW", unit: "W" },
  { quantity: "cruise.enginePowerW", unit: "W" },
  { quantity: "cruise.demandTorqueNm", unit: "N·m" },
  { quantity: "cruise.maxTorqueNm", unit: "N·m" },
  { quantity: "cruise.loadFactor", unit: "—" },
  { quantity: "cruise.bsfcGPerKwh", unit: "g/kWh" },
  { quantity: "cruise.fuelMassFlowGps", unit: "g/s" },
  { quantity: "cruise.fuelFlowLph", unit: "L/h" },
  { quantity: "cruise.economyLPer100Km", unit: "L/100 km" },
  { quantity: "cruise.rangeKm", unit: "km" },
  { quantity: "cruise.co2KgPerKm", unit: "kg/km" },
  { quantity: "cruise.engineEfficiency", unit: "—" },
  { quantity: "speedSweep.speedKph", unit: "km/h" },
  { quantity: "speedSweep.fuelFlowLph", unit: "L/h" },
  { quantity: "speedSweep.economyLPer100Km", unit: "L/100 km" },
  { quantity: "journey.distanceKm", unit: "km" },
  { quantity: "journey.durationH", unit: "h" },
  { quantity: "journey.fuelUsedL", unit: "L" },
  { quantity: "journey.cost", unit: "currency" },
  { quantity: "journey.co2Kg", unit: "kg" },
  { quantity: "lowerHeatingValueMjPerKg", unit: "MJ/kg" },
];

/* ------------------------------------------------------------------ */
/* Documented BSFC approximation                                       */
/* ------------------------------------------------------------------ */

/**
 * BSFC(load, ω) = BSFC_min × (1 + 0.90·(1−load)²) × (1 + 0.06·((ω−ω_ref)/ω_ref)²)
 */
export function bsfcForOperatingPoint(
  bsfcMinGPerKwh: number,
  loadFactor: number,
  engineRadS: number,
  referenceRadS: number,
): number {
  const load = clamp(loadFactor, MIN_LOAD_FACTOR, MAX_LOAD_FACTOR);
  const speedReference = referenceRadS > 0 ? referenceRadS : 1;
  const loadTerm = 1 + BSFC_LOAD_COEFFICIENT * Math.pow(1 - load, 2);
  const speedTerm =
    1 +
    BSFC_SPEED_COEFFICIENT *
      Math.pow((engineRadS - speedReference) / speedReference, 2);
  return bsfcMinGPerKwh * loadTerm * speedTerm;
}

/** Engine thermal efficiency from BSFC and lower heating value. */
export function engineEfficiencyFromBsfc(
  bsfcGPerKwh: number,
  lowerHeatingValueMjPerKg: number,
): number | null {
  if (bsfcGPerKwh <= 0 || lowerHeatingValueMjPerKg <= 0) return null;
  return 3600 / (bsfcGPerKwh * lowerHeatingValueMjPerKg);
}

export function lowerHeatingValueMjPerKg(fuelType: FuelType): number {
  return LOWER_HEATING_VALUE_MJ_PER_KG[fuelType];
}

/* ------------------------------------------------------------------ */
/* Option resolution                                                   */
/* ------------------------------------------------------------------ */

function resolveOptions(
  vehicle: NormalizedVehicle,
  options: FuelOptions,
  diagnostics: Diagnostic[],
): ResolvedFuelOptions {
  const speedKph = options.speedKph ?? 100;
  checkNumber(diagnostics, "options.speedKph", SPEED_LIMIT, speedKph);

  const gear = options.gear ?? "AUTO";
  if (gear !== "AUTO") {
    if (!Number.isInteger(gear)) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.INVALID_GEAR_COUNT,
          "The fuel gear must be an integer or AUTO.",
          { field: "options.gear" },
        ),
      );
    } else if (gear < 1 || gear > vehicle.transmission.ratios.length) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.GEAR_INFEASIBLE,
          `Gear ${gear} does not exist; this vehicle has ${vehicle.transmission.ratios.length} gears.`,
          { field: "options.gear" },
        ),
      );
    }
  }

  const gradePct = options.gradePct ?? 0;
  checkNumber(diagnostics, "options.gradePct", VEHICLE_LIMITS.gradePct, gradePct);

  const accessoryLoadKw = options.accessoryLoadKw ?? DEFAULT_ACCESSORY_LOAD_KW;
  checkNumber(
    diagnostics,
    "options.accessoryLoadKw",
    VEHICLE_LIMITS.accessoryLoadKw,
    accessoryLoadKw,
  );

  const fuelPricePerL =
    options.fuelPricePerL === undefined ? null : options.fuelPricePerL;
  if (fuelPricePerL !== null) {
    checkNumber(
      diagnostics,
      "options.fuelPricePerL",
      VEHICLE_LIMITS.fuelPricePerL,
      fuelPricePerL,
    );
  }

  const journeyDistanceKm =
    options.journeyDistanceKm === undefined
      ? DEFAULT_JOURNEY_DISTANCE_KM
      : options.journeyDistanceKm;
  if (journeyDistanceKm !== null) {
    checkNumber(
      diagnostics,
      "options.journeyDistanceKm",
      VEHICLE_LIMITS.journeyDistanceKm,
      journeyDistanceKm,
    );
  }

  const requestedSweep = options.speedSweepKph ?? DEFAULT_SPEED_SWEEP_KPH;
  const sweep: number[] = [];
  for (let index = 0; index < requestedSweep.length; index += 1) {
    const speed = requestedSweep[index];
    if (speed === undefined) continue;
    if (!checkNumber(diagnostics, `options.speedSweepKph[${index}]`, SWEEP_SPEED_LIMIT, speed)) {
      continue;
    }
    if (!sweep.includes(speed)) sweep.push(speed);
  }

  return {
    speedKph,
    gear,
    gradePct,
    gradeRad: gradePctToRad(gradePct),
    accessoryLoadKw,
    fuelPricePerL,
    journeyDistanceKm,
    speedSweepKph: sweep,
    overrunFuelCut: options.overrunFuelCut ?? true,
  };
}

/* ------------------------------------------------------------------ */
/* Operating-point evaluation                                          */
/* ------------------------------------------------------------------ */

interface GearAttempt {
  readonly point: FuelOperatingPoint;
  readonly flowLph: number | null;
  readonly rpm: number | null;
}

function idlePoint(
  vehicle: NormalizedVehicle,
  speedMps: number,
  accessoryLoadKw: number,
  state: "IDLE" | "MOTORED" | "OVERRUN",
  fuelFlowLph: number,
): FuelOperatingPoint {
  return {
    speedMps,
    speedKph: mpsToKmh(speedMps),
    gear: null,
    overallRatio: null,
    engineRadS: vehicle.engine.idleRadS,
    engineRpm: vehicle.engine.idleRadS * RAD_S_TO_RPM,
    wheelPowerW: 0,
    enginePowerW: -accessoryLoadKw * 1000,
    accessoryPowerW: accessoryLoadKw * 1000,
    demandTorqueNm: null,
    maxTorqueNm: null,
    loadFactor: null,
    bsfcGPerKwh: null,
    fuelMassFlowGps: null,
    fuelFlowLph,
    economyLPer100Km: null,
    rangeKm: null,
    co2KgPerKm: null,
    engineEfficiency: null,
    feasible: true,
    state,
  };
}

function evaluateGear(
  vehicle: NormalizedVehicle,
  speedMps: number,
  gradeRad: number,
  gear: number,
  accessoryLoadKw: number,
  overrunFuelCut: boolean,
  lowerHeatingValue: number,
): GearAttempt | null {
  const overallRatio = gearOverallRatio(vehicle, gear);
  if (overallRatio === null) return null;

  const wheelPowerW = resistanceBreakdown(vehicle, speedMps, gradeRad).totalN * speedMps;
  const enginePowerW = wheelPowerW / vehicle.transmission.efficiency + accessoryLoadKw * 1000;
  const accessoryPowerW = accessoryLoadKw * 1000;

  if (speedMps === 0) {
    return {
      point: idlePoint(vehicle, 0, accessoryLoadKw, "IDLE", vehicle.fuel.idleFuelLph),
      flowLph: vehicle.fuel.idleFuelLph,
      rpm: vehicle.engine.idleRadS * RAD_S_TO_RPM,
    };
  }

  const wheelRadS = speedMps / vehicle.wheels.rollingRadiusM;
  const rawEngineRadS = wheelRadS * overallRatio;
  const engineRadS = Math.max(rawEngineRadS, vehicle.engine.idleRadS);
  const engineRpm = engineRadS * RAD_S_TO_RPM;
  const engineAtOrAboveRedline = rawEngineRadS >= vehicle.engine.redlineRadS - 1e-9;

  if (engineAtOrAboveRedline) {
    return {
      point: {
        speedMps,
        speedKph: mpsToKmh(speedMps),
        gear,
        overallRatio,
        engineRadS,
        engineRpm,
        wheelPowerW,
        enginePowerW,
        accessoryPowerW,
        demandTorqueNm: null,
        maxTorqueNm: null,
        loadFactor: null,
        bsfcGPerKwh: null,
        fuelMassFlowGps: null,
        fuelFlowLph: null,
        economyLPer100Km: null,
        rangeKm: null,
        co2KgPerKm: null,
        engineEfficiency: null,
        feasible: false,
        state: "INFEASIBLE",
      },
      flowLph: null,
      rpm: engineRpm,
    };
  }

  if (enginePowerW <= 0) {
    const cut = overrunFuelCut && engineRpm >= FUEL_GEAR_MIN_RPM;
    const flow = cut ? 0 : vehicle.fuel.idleFuelLph;
    return {
      point: {
        speedMps,
        speedKph: mpsToKmh(speedMps),
        gear,
        overallRatio,
        engineRadS,
        engineRpm,
        wheelPowerW,
        enginePowerW,
        accessoryPowerW,
        demandTorqueNm: 0,
        maxTorqueNm: null,
        loadFactor: null,
        bsfcGPerKwh: null,
        fuelMassFlowGps: null,
        fuelFlowLph: flow,
        economyLPer100Km: null,
        rangeKm: null,
        co2KgPerKm: null,
        engineEfficiency: null,
        feasible: true,
        state: cut ? "OVERRUN" : "MOTORED",
      },
      flowLph: flow,
      rpm: engineRpm,
    };
  }

  const evaluator = createVehicleCurveEvaluator(vehicle);
  const maxTorqueNm = evaluator.torqueAt(engineRadS);
  if (maxTorqueNm === null || maxTorqueNm <= 0) {
    return {
      point: {
        speedMps,
        speedKph: mpsToKmh(speedMps),
        gear,
        overallRatio,
        engineRadS,
        engineRpm,
        wheelPowerW,
        enginePowerW,
        accessoryPowerW,
        demandTorqueNm: null,
        maxTorqueNm: null,
        loadFactor: null,
        bsfcGPerKwh: null,
        fuelMassFlowGps: null,
        fuelFlowLph: null,
        economyLPer100Km: null,
        rangeKm: null,
        co2KgPerKm: null,
        engineEfficiency: null,
        feasible: false,
        state: "INFEASIBLE",
      },
      flowLph: null,
      rpm: engineRpm,
    };
  }

  const demandTorqueNm = enginePowerW / engineRadS;
  if (demandTorqueNm > maxTorqueNm + 1e-6) {
    return {
      point: {
        speedMps,
        speedKph: mpsToKmh(speedMps),
        gear,
        overallRatio,
        engineRadS,
        engineRpm,
        wheelPowerW,
        enginePowerW,
        accessoryPowerW,
        demandTorqueNm,
        maxTorqueNm,
        loadFactor: 1,
        bsfcGPerKwh: null,
        fuelMassFlowGps: null,
        fuelFlowLph: null,
        economyLPer100Km: null,
        rangeKm: null,
        co2KgPerKm: null,
        engineEfficiency: null,
        feasible: false,
        state: "INFEASIBLE",
      },
      flowLph: null,
      rpm: engineRpm,
    };
  }

  const loadFactor = clamp(demandTorqueNm / maxTorqueNm, MIN_LOAD_FACTOR, MAX_LOAD_FACTOR);
  const bsfc = bsfcForOperatingPoint(
    vehicle.fuel.bsfcMinGPerKwh,
    loadFactor,
    engineRadS,
    vehicle.engine.peakTorqueRadS,
  );
  const enginePowerKw = enginePowerW / 1000;
  const fuelMassFlowGps = (bsfc * enginePowerKw) / 3600;
  const fuelFlowLph = (fuelMassFlowGps * 3.6) / vehicle.fuel.densityKgPerL;
  const speedKph = mpsToKmh(speedMps);
  const economyLPer100Km =
    speedKph > 0 ? (100 * fuelFlowLph) / speedKph : null;
  const rangeKm =
    economyLPer100Km !== null && economyLPer100Km > 0
      ? (vehicle.fuel.tankCapacityL * 100) / economyLPer100Km
      : null;
  const co2KgPerKm =
    speedKph > 0 ? (vehicle.fuel.co2KgPerL * fuelFlowLph) / speedKph : null;

  return {
    point: {
      speedMps,
      speedKph,
      gear,
      overallRatio,
      engineRadS,
      engineRpm,
      wheelPowerW,
      enginePowerW,
      accessoryPowerW,
      demandTorqueNm,
      maxTorqueNm,
      loadFactor,
      bsfcGPerKwh: bsfc,
      fuelMassFlowGps,
      fuelFlowLph,
      economyLPer100Km,
      rangeKm,
      co2KgPerKm,
      engineEfficiency: engineEfficiencyFromBsfc(bsfc, lowerHeatingValue),
      feasible: true,
      state: "CRUISE",
    },
    flowLph: fuelFlowLph,
    rpm: engineRpm,
  };
}

function selectCruisePoint(
  vehicle: NormalizedVehicle,
  speedMps: number,
  gradeRad: number,
  options: ResolvedFuelOptions,
  diagnostics: Diagnostic[],
): FuelOperatingPoint {
  const lowerHeatingValue = lowerHeatingValueMjPerKg(vehicle.fuel.type);

  if (speedMps <= 0) {
    return idlePoint(vehicle, 0, options.accessoryLoadKw, "IDLE", vehicle.fuel.idleFuelLph);
  }

  if (options.gear === "AUTO") {
    let best: GearAttempt | null = null;
    for (let gear = 1; gear <= vehicle.transmission.ratios.length; gear += 1) {
      const attempt = evaluateGear(
        vehicle,
        speedMps,
        gradeRad,
        gear,
        options.accessoryLoadKw,
        options.overrunFuelCut,
        lowerHeatingValue,
      );
      if (!attempt || !attempt.point.feasible) continue;
      if (attempt.point.engineRpm === null) continue;
      if (attempt.point.engineRpm < FUEL_GEAR_MIN_RPM - 1e-9) continue;
      if (attempt.flowLph === null) continue;
      if (
        !best ||
        attempt.flowLph < (best.flowLph ?? Infinity) - 1e-9 ||
        (Math.abs(attempt.flowLph - (best.flowLph ?? Infinity)) <= 1e-9 &&
          (attempt.rpm ?? Infinity) < (best.rpm ?? Infinity))
      ) {
        best = attempt;
      }
    }

    if (best) return best.point;

    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.NO_FEASIBLE_GEAR,
        `No gear can hold ${mpsToKmh(speedMps).toFixed(0)} km/h on the selected grade with the available torque.`,
        {
          field: "options.gear",
          suggestion:
            "Reduce the grade, choose a lower speed, or increase available engine torque.",
        },
      ),
    );

    return {
      speedMps,
      speedKph: mpsToKmh(speedMps),
      gear: null,
      overallRatio: null,
      engineRadS: null,
      engineRpm: null,
      wheelPowerW: resistanceBreakdown(vehicle, speedMps, gradeRad).totalN * speedMps,
      enginePowerW: 0,
      accessoryPowerW: options.accessoryLoadKw * 1000,
      demandTorqueNm: null,
      maxTorqueNm: null,
      loadFactor: null,
      bsfcGPerKwh: null,
      fuelMassFlowGps: null,
      fuelFlowLph: null,
      economyLPer100Km: null,
      rangeKm: null,
      co2KgPerKm: null,
      engineEfficiency: null,
      feasible: false,
      state: "INFEASIBLE",
    };
  }

  const attempt = evaluateGear(
    vehicle,
    speedMps,
    gradeRad,
    options.gear,
    options.accessoryLoadKw,
    options.overrunFuelCut,
    lowerHeatingValue,
  );

  if (!attempt) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.GEAR_INFEASIBLE,
        `Gear ${options.gear} could not be resolved.`,
        { field: "options.gear" },
      ),
    );
    return {
      speedMps,
      speedKph: mpsToKmh(speedMps),
      gear: options.gear,
      overallRatio: null,
      engineRadS: null,
      engineRpm: null,
      wheelPowerW: 0,
      enginePowerW: 0,
      accessoryPowerW: options.accessoryLoadKw * 1000,
      demandTorqueNm: null,
      maxTorqueNm: null,
      loadFactor: null,
      bsfcGPerKwh: null,
      fuelMassFlowGps: null,
      fuelFlowLph: null,
      economyLPer100Km: null,
      rangeKm: null,
      co2KgPerKm: null,
      engineEfficiency: null,
      feasible: false,
      state: "INFEASIBLE",
    };
  }

  if (!attempt.point.feasible) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.GEAR_INFEASIBLE,
        `Gear ${options.gear} cannot deliver the demanded torque at ${mpsToKmh(speedMps).toFixed(0)} km/h.`,
        {
          field: "options.gear",
          suggestion: "Choose a lower gear or reduce the road load.",
        },
      ),
    );
  }

  return attempt.point;
}

/* ------------------------------------------------------------------ */
/* Public solver                                                       */
/* ------------------------------------------------------------------ */

export function runFuel(
  vehicle: NormalizedVehicle,
  context: SimulationContext,
  options: FuelOptions = {},
): EngineResult<FuelResult, SimulationInvocation<ResolvedFuelOptions>> {
  const diagnostics: Diagnostic[] = [...validateNormalizedVehicle(vehicle)];
  const resolved = resolveOptions(vehicle, options, diagnostics);
  const invocation: SimulationInvocation<ResolvedFuelOptions> = {
    vehicle,
    options: resolved,
  };

  const assumptionList = assumptions(
    "BSFC_LOAD_CURVE_ASSUMED",
    "NO_COLD_START",
    "CONSTANT_TRANSMISSION_EFFICIENCY",
    "CONSTANT_ROLLING_RESISTANCE",
    "CONSTANT_GRADE",
    "RIGID_TIRE_SPEED_RELATION",
    "STEADY_STATE_TORQUE",
    "NO_ACCESSORY_DUTY_CYCLE",
    ...(resolved.gear === "AUTO" ? (["OPTIMAL_FUEL_GEAR"] as const) : []),
    ...(resolved.overrunFuelCut ? (["FUEL_CUT_ON_OVERRUN"] as const) : []),
    "CO2_FACTOR_ASSUMED",
  );

  if (hasErrors(diagnostics)) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "FUEL",
      inputs: invocation,
      assumptions: assumptionList,
      diagnostics: dedupeDiagnostics(diagnostics),
      units: FUEL_UNITS,
    });
    return engineFailure(meta);
  }

  const speedMps = kmhToMps(resolved.speedKph);
  const cruise = selectCruisePoint(
    vehicle,
    speedMps,
    resolved.gradeRad,
    resolved,
    diagnostics,
  );

  const speedSweep = resolved.speedSweepKph.map((speedKph) =>
    selectCruisePoint(
      vehicle,
      kmhToMps(speedKph),
      resolved.gradeRad,
      { ...resolved, gear: "AUTO" },
      diagnostics,
    ),
  );

  let journey: FuelJourney | null = null;
  if (
    resolved.journeyDistanceKm !== null &&
    resolved.speedKph > 0 &&
    cruise.feasible &&
    cruise.fuelFlowLph !== null &&
    cruise.economyLPer100Km !== null
  ) {
    const durationH = resolved.journeyDistanceKm / resolved.speedKph;
    const fuelUsedL = cruise.fuelFlowLph * durationH;
    const cost =
      resolved.fuelPricePerL === null ? null : fuelUsedL * resolved.fuelPricePerL;
    const costPer100Km =
      resolved.fuelPricePerL === null
        ? null
        : cruise.economyLPer100Km * resolved.fuelPricePerL;
    const co2Kg = vehicle.fuel.co2KgPerL * fuelUsedL;
    journey = {
      distanceKm: resolved.journeyDistanceKm,
      speedKph: resolved.speedKph,
      durationH,
      fuelUsedL,
      economyLPer100Km: cruise.economyLPer100Km,
      cost,
      costPer100Km,
      co2Kg,
    };
  } else if (resolved.journeyDistanceKm !== null && resolved.speedKph > 0) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.SPEED_ON_GRADE_UNREACHABLE,
        "Journey fuel was not computed because the cruise point is not feasible.",
        { field: "options.journeyDistanceKm" },
      ),
    );
  }

  const lowerHeatingValue = lowerHeatingValueMjPerKg(vehicle.fuel.type);

  const result: FuelResult = {
    cruise,
    speedSweep,
    journey,
    fuelPricePerL: resolved.fuelPricePerL,
    accessoryLoadKw: resolved.accessoryLoadKw,
    gradePct: resolved.gradePct,
    gradeRad: resolved.gradeRad,
    lowerHeatingValueMjPerKg: lowerHeatingValue,
    engineEfficiency: cruise.engineEfficiency,
  };

  const meta = buildMeta({
    simulationId: context.simulationId,
    model: "FUEL",
    inputs: invocation,
    assumptions: assumptionList,
    diagnostics: dedupeDiagnostics(diagnostics),
    units: FUEL_UNITS,
  });

  return engineSuccess(result, meta);
}

/** Guard used by the UI before calling the solver. */
export function isFuelInputFinite(options: FuelOptions): boolean {
  const values: readonly unknown[] = [
    options.speedKph,
    options.gradePct,
    options.accessoryLoadKw,
    options.fuelPricePerL,
    options.journeyDistanceKm,
  ];
  return values.every(
    (value) => value === undefined || value === null || isFiniteNumber(value),
  );
}

/** Converts a g/kWh BSFC to g/s at a given engine power; useful for tables. */
export function bsfcToMassFlowGps(bsfcGPerKwh: number, enginePowerKw: number): number {
  return (bsfcGPerKwh * enginePowerKw) / 3600;
}

/** Converts a mass flow to volume flow at a given fuel density. */
export function massFlowGpsToLitresPerHour(
  massFlowGps: number,
  densityKgPerL: number,
): number {
  return (massFlowGps * 3.6) / densityKgPerL;
}

/** Economy at a positive speed; returns null at standstill. */
export function economyLPer100Km(
  volumeRateLph: number,
  speedKph: number,
): number | null {
  if (!(speedKph > 0) || !isFiniteNumber(volumeRateLph)) return null;
  return (100 * volumeRateLph) / speedKph;
}
