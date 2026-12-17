/**
 * Road-load, gradient, and gradeability model.
 *
 * Reference: docs/engineering/vehicle-models.md §3 and §9.
 *
 * The module consumes the shared resistance and operating-point functions so
 * the force breakdown cannot drift from acceleration or fuel:
 *   F_drag  = 0.5 · ρ · Cd · A · v²
 *   F_roll  = Crr · m · g · cosθ
 *   F_grade = m · g · sinθ
 *   P_req   = (F_drag + F_roll + F_grade) · v
 *
 * Gradeability solves the steady-state equilibrium for θ, bounded by the
 * documented ±60 % envelope. Traction and engine limits are reported
 * separately; no gradeability value is fabricated outside the envelope.
 */

import { KMH_PER_MPS, RAD_S_TO_RPM } from "../core/constants";
import type { Diagnostic } from "../core/diagnostics";
import {
  DiagnosticCodes,
  assumptions,
  dedupeDiagnostics,
  errorDiagnostic,
  hasErrors,
  warningDiagnostic,
} from "../core/diagnostics";
import { bisect } from "../core/numerics";
import type {
  EngineResult,
  SimulationContext,
  UnitDescriptor,
} from "../core/result";
import { SI_UNITS, buildMeta, engineFailure, engineSuccess } from "../core/result";
import {
  gradePctToRad,
  kmhToMps,
  radToGradePct,
} from "../core/units";
import type { FieldLimit } from "../core/validation";
import { checkNumber, VEHICLE_LIMITS } from "../core/validation";
import type { TorqueCurveEvaluator } from "./engine-curve";
import {
  createVehicleCurveEvaluator,
  gearOverallRatio,
} from "./operating-point";
import {
  resistanceBreakdown,
  staticDrivenAxleLoadN,
  tractionForceCapN,
  type ResistanceBreakdown,
} from "./resistance";
import type { NormalizedVehicle, SimulationInvocation } from "./vehicle";
import { validateNormalizedVehicle } from "./vehicle";

/* ------------------------------------------------------------------ */
/* Public types                                                        */
/* ------------------------------------------------------------------ */

export type RoadLimitingFactor = "TRACTION" | "POWER" | "BOTH" | "REDLINE" | "NONE";

export interface RoadOptions {
  /** Evaluation speed in km/h. Defaults to 100 km/h. */
  readonly speedKph?: number;
  /** Uphill positive, percent. Hard envelope ±60 %. */
  readonly gradePct?: number;
  /** 1-based gear. Defaults to top gear. */
  readonly gear?: number;
  /** Peak longitudinal friction. Defaults to the vehicle's configured μ. */
  readonly surfaceMu?: number;
  /** Grades compared in the multiple-grade table, in percent. */
  readonly gradeSweepPct?: readonly number[];
  /** Speeds compared in the speed sweep, in km/h. */
  readonly speedSweepKph?: readonly number[];
  /** Speed used for the gradeability solve. Defaults to `speedKph`. */
  readonly gradeabilitySpeedKph?: number;
  /** Gear used for the gradeability solve. Defaults to `gear`. */
  readonly gradeabilityGear?: number;
}

export interface ResolvedRoadOptions {
  readonly speedKph: number;
  readonly gradePct: number;
  readonly gradeRad: number;
  readonly gear: number;
  readonly surfaceMu: number;
  readonly gradeSweepPct: readonly number[];
  readonly speedSweepKph: readonly number[];
  readonly gradeabilitySpeedKph: number;
  readonly gradeabilityGear: number;
}

export interface RoadOperatingPoint {
  readonly speedMps: number;
  readonly speedKph: number;
  readonly gradePct: number;
  readonly gradeRad: number;
  readonly gear: number;
  readonly engineRadS: number;
  readonly engineRpm: number;
  /** Engine-limited force before the surface cap (N). */
  readonly engineForceN: number;
  /** Surface friction cap at the driven axle (N). */
  readonly tractionCapN: number;
  /** Force actually available after the traction cap (N). */
  readonly availableForceN: number;
  readonly dragN: number;
  readonly rollingN: number;
  readonly gradeN: number;
  readonly totalResistanceN: number;
  /** Available force minus resistance; negative means the speed cannot be held. */
  readonly netForceN: number;
  readonly wheelPowerRequiredW: number;
  readonly enginePowerRequiredW: number;
  readonly canMaintainSpeed: boolean;
  readonly tractionLimited: boolean;
  readonly redlineLimited: boolean;
  readonly belowIdle: boolean;
  readonly resistance: ResistanceBreakdown;
}

export interface GradeabilityResult {
  readonly speedMps: number;
  readonly speedKph: number;
  readonly gear: number;
  readonly maxGradePct: number | null;
  readonly maxGradeRad: number | null;
  readonly limitingFactor: RoadLimitingFactor;
  readonly envelopeLimited: boolean;
  readonly engineForceN: number;
  readonly tractionCapN: number | null;
  readonly resistanceN: number | null;
}

export interface RoadResult {
  readonly operatingPoint: RoadOperatingPoint;
  readonly gradeability: GradeabilityResult;
  readonly gradeSweep: readonly RoadOperatingPoint[];
  readonly speedSweep: readonly RoadOperatingPoint[];
  readonly gradePct: number;
  readonly speedKph: number;
  readonly gear: number;
  readonly surfaceMu: number;
}

/* ------------------------------------------------------------------ */
/* Constants and units                                                 */
/* ------------------------------------------------------------------ */

const SPEED_LIMIT: FieldLimit = {
  label: "Evaluation speed",
  unit: "km/h",
  min: 0,
  max: 400,
  typicalMin: 10,
  typicalMax: 250,
};

const GRADEABILITY_SPEED_LIMIT: FieldLimit = {
  label: "Gradeability evaluation speed",
  unit: "km/h",
  min: 1,
  max: 400,
  typicalMin: 10,
  typicalMax: 250,
};

const DEFAULT_GRADE_SWEEP_PCT = [-20, -10, -5, 0, 5, 10, 20] as const;
const DEFAULT_SPEED_SWEEP_KPH = [40, 60, 80, 100, 120, 140, 160] as const;
const GRADE_HARD_LIMIT = 60;
const GRADE_BISECTION_TOLERANCE_RAD = 1e-7;

const ROAD_UNITS: readonly UnitDescriptor[] = [
  ...SI_UNITS,
  { quantity: "operatingPoint.speedKph", unit: "km/h" },
  { quantity: "operatingPoint.gradePct", unit: "%" },
  { quantity: "operatingPoint.gradeRad", unit: "rad" },
  { quantity: "operatingPoint.engineRpm", unit: "rpm" },
  { quantity: "operatingPoint.engineForceN", unit: "N" },
  { quantity: "operatingPoint.tractionCapN", unit: "N" },
  { quantity: "operatingPoint.availableForceN", unit: "N" },
  { quantity: "operatingPoint.dragN", unit: "N" },
  { quantity: "operatingPoint.rollingN", unit: "N" },
  { quantity: "operatingPoint.gradeN", unit: "N" },
  { quantity: "operatingPoint.totalResistanceN", unit: "N" },
  { quantity: "operatingPoint.netForceN", unit: "N" },
  { quantity: "operatingPoint.wheelPowerRequiredW", unit: "W" },
  { quantity: "operatingPoint.enginePowerRequiredW", unit: "W" },
  { quantity: "gradeability.speedKph", unit: "km/h" },
  { quantity: "gradeability.maxGradePct", unit: "%" },
  { quantity: "gradeability.maxGradeRad", unit: "rad" },
  { quantity: "gradeability.engineForceN", unit: "N" },
  { quantity: "gradeability.tractionCapN", unit: "N" },
  { quantity: "gradeability.resistanceN", unit: "N" },
  { quantity: "gradeSweep.gradePct", unit: "%" },
  { quantity: "speedSweep.speedKph", unit: "km/h" },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

interface EngineForceState {
  readonly forceN: number;
  readonly engineRadS: number;
  readonly engineRpm: number;
  readonly redlineLimited: boolean;
  readonly belowIdle: boolean;
}

function engineForceAtSpeed(
  vehicle: NormalizedVehicle,
  evaluator: TorqueCurveEvaluator,
  gear: number,
  speedMps: number,
): EngineForceState {
  const idleRadS = vehicle.engine.idleRadS;
  const idleRpm = idleRadS * RAD_S_TO_RPM;
  const overallRatio = gearOverallRatio(vehicle, gear);

  if (overallRatio === null || !(speedMps > 0)) {
    return {
      forceN: 0,
      engineRadS: idleRadS,
      engineRpm: idleRpm,
      redlineLimited: false,
      belowIdle: true,
    };
  }

  const rawEngineRadS =
    (speedMps / vehicle.wheels.rollingRadiusM) * overallRatio;
  const rawEngineRpm = rawEngineRadS * RAD_S_TO_RPM;

  if (rawEngineRadS >= vehicle.engine.redlineRadS - 1e-9) {
    return {
      forceN: 0,
      engineRadS: rawEngineRadS,
      engineRpm: rawEngineRpm,
      redlineLimited: true,
      belowIdle: false,
    };
  }

  const belowIdle = rawEngineRadS < idleRadS;
  const effectiveRadS = belowIdle ? idleRadS : rawEngineRadS;
  const torque = evaluator.torqueAt(effectiveRadS);
  if (torque === null) {
    return {
      forceN: 0,
      engineRadS: effectiveRadS,
      engineRpm: effectiveRadS * RAD_S_TO_RPM,
      redlineLimited: false,
      belowIdle,
    };
  }

  // Below idle the clutch slips at idle speed; energy and slip heating are not
  // modelled and are documented as assumptions.
  const driveTorqueNm = belowIdle
    ? Math.min(torque, vehicle.dynamics.clutchCapacityNm)
    : torque;
  const forceN =
    (driveTorqueNm * overallRatio * vehicle.transmission.efficiency) /
    vehicle.wheels.rollingRadiusM;

  return {
    forceN,
    engineRadS: effectiveRadS,
    engineRpm: effectiveRadS * RAD_S_TO_RPM,
    redlineLimited: false,
    belowIdle,
  };
}

function buildOperatingPoint(
  vehicle: NormalizedVehicle,
  evaluator: TorqueCurveEvaluator,
  speedMps: number,
  gradeRad: number,
  gradePct: number,
  gear: number,
  surfaceMu: number,
): RoadOperatingPoint {
  const resistance = resistanceBreakdown(vehicle, speedMps, gradeRad);
  const engine = engineForceAtSpeed(vehicle, evaluator, gear, speedMps);
  const tractionCapN = tractionForceCapN(
    surfaceMu,
    staticDrivenAxleLoadN(vehicle, gradeRad),
  );
  const availableForceN = Math.min(engine.forceN, tractionCapN);
  const netForceN = availableForceN - resistance.totalN;
  const wheelPowerRequiredW = resistance.totalN * speedMps;
  const enginePowerRequiredW = wheelPowerRequiredW / vehicle.transmission.efficiency;

  return {
    speedMps,
    speedKph: speedMps * KMH_PER_MPS,
    gradePct,
    gradeRad,
    gear,
    engineRadS: engine.engineRadS,
    engineRpm: engine.engineRpm,
    engineForceN: engine.forceN,
    tractionCapN,
    availableForceN,
    dragN: resistance.dragN,
    rollingN: resistance.rollingN,
    gradeN: resistance.gradeN,
    totalResistanceN: resistance.totalN,
    netForceN,
    wheelPowerRequiredW,
    enginePowerRequiredW,
    canMaintainSpeed: netForceN >= -1e-9,
    tractionLimited: engine.forceN > tractionCapN + 1e-9,
    redlineLimited: engine.redlineLimited,
    belowIdle: engine.belowIdle,
    resistance,
  };
}

function resolveOptions(
  vehicle: NormalizedVehicle,
  options: RoadOptions,
  diagnostics: Diagnostic[],
): ResolvedRoadOptions {
  const topGear = vehicle.transmission.ratios.length;
  const speedKph = options.speedKph ?? 100;
  checkNumber(diagnostics, "options.speedKph", SPEED_LIMIT, speedKph);

  const gradePct = options.gradePct ?? 0;
  checkNumber(diagnostics, "options.gradePct", VEHICLE_LIMITS.gradePct, gradePct);

  const gear = options.gear ?? topGear;
  if (!Number.isInteger(gear) || gear < 1 || gear > topGear) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.GEAR_INFEASIBLE,
        `Gear ${String(gear)} does not exist; this vehicle has ${topGear} gears.`,
        { field: "options.gear" },
      ),
    );
  }

  const surfaceMu = options.surfaceMu ?? vehicle.tires.longitudinalMu;
  checkNumber(
    diagnostics,
    "options.surfaceMu",
    VEHICLE_LIMITS.longitudinalMu,
    surfaceMu,
  );

  const requestedGradeSweep = options.gradeSweepPct ?? DEFAULT_GRADE_SWEEP_PCT;
  const gradeSweep: number[] = [];
  for (let index = 0; index < requestedGradeSweep.length; index += 1) {
    const value = requestedGradeSweep[index];
    if (value === undefined) continue;
    if (!checkNumber(diagnostics, `options.gradeSweepPct[${index}]`, VEHICLE_LIMITS.gradePct, value)) {
      continue;
    }
    if (!gradeSweep.includes(value)) gradeSweep.push(value);
  }
  if (!gradeSweep.includes(gradePct)) gradeSweep.push(gradePct);
  gradeSweep.sort((a, b) => a - b);

  const requestedSpeedSweep = options.speedSweepKph ?? DEFAULT_SPEED_SWEEP_KPH;
  const speedSweep: number[] = [];
  for (let index = 0; index < requestedSpeedSweep.length; index += 1) {
    const value = requestedSpeedSweep[index];
    if (value === undefined) continue;
    if (!checkNumber(diagnostics, `options.speedSweepKph[${index}]`, SPEED_LIMIT, value)) {
      continue;
    }
    if (!speedSweep.includes(value)) speedSweep.push(value);
  }
  if (!speedSweep.includes(speedKph)) speedSweep.push(speedKph);
  speedSweep.sort((a, b) => a - b);

  const gradeabilitySpeedKph = options.gradeabilitySpeedKph ?? speedKph;
  checkNumber(
    diagnostics,
    "options.gradeabilitySpeedKph",
    GRADEABILITY_SPEED_LIMIT,
    gradeabilitySpeedKph,
  );

  const gradeabilityGear = options.gradeabilityGear ?? gear;
  if (!Number.isInteger(gradeabilityGear) || gradeabilityGear < 1 || gradeabilityGear > topGear) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.GEAR_INFEASIBLE,
        `Gradeability gear ${String(gradeabilityGear)} does not exist; this vehicle has ${topGear} gears.`,
        { field: "options.gradeabilityGear" },
      ),
    );
  }

  return {
    speedKph,
    gradePct,
    gradeRad: gradePctToRad(gradePct),
    gear,
    surfaceMu,
    gradeSweepPct: gradeSweep,
    speedSweepKph: speedSweep,
    gradeabilitySpeedKph,
    gradeabilityGear,
  };
}

function solveGradeability(
  vehicle: NormalizedVehicle,
  evaluator: TorqueCurveEvaluator,
  speedKph: number,
  gear: number,
  surfaceMu: number,
): { gradeability: GradeabilityResult; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  const speedMps = kmhToMps(speedKph);
  const engine = engineForceAtSpeed(vehicle, evaluator, gear, speedMps);

  const empty = (
    limitingFactor: RoadLimitingFactor,
    message: string,
  ): GradeabilityResult => {
    diagnostics.push(
      warningDiagnostic(DiagnosticCodes.SPEED_ON_GRADE_UNREACHABLE, message, {
        field: "options.gradeabilitySpeedKph",
      }),
    );
    return {
      speedMps,
      speedKph,
      gear,
      maxGradePct: null,
      maxGradeRad: null,
      limitingFactor,
      envelopeLimited: false,
      engineForceN: engine.forceN,
      tractionCapN: null,
      resistanceN: null,
    };
  };

  if (!(speedMps > 0)) {
    return {
      gradeability: empty(
        "NONE",
        "Gradeability is not defined at zero speed; choose a positive evaluation speed.",
      ),
      diagnostics,
    };
  }

  if (engine.redlineLimited) {
    return {
      gradeability: empty(
        "REDLINE",
        `The engine is at redline in gear ${gear} at ${speedKph.toFixed(0)} km/h, so no grade can be held in that gear.`,
      ),
      diagnostics,
    };
  }

  if (!(engine.forceN > 0)) {
    return {
      gradeability: empty(
        "NONE",
        `No tractive force is available in gear ${gear} at ${speedKph.toFixed(0)} km/h.`,
      ),
      diagnostics,
    };
  }

  const lowerRad = gradePctToRad(-GRADE_HARD_LIMIT);
  const upperRad = gradePctToRad(GRADE_HARD_LIMIT);

  const netAt = (gradeRad: number): number => {
    const cap = tractionForceCapN(
      surfaceMu,
      staticDrivenAxleLoadN(vehicle, gradeRad),
    );
    const available = Math.min(engine.forceN, cap);
    return available - resistanceBreakdown(vehicle, speedMps, gradeRad).totalN;
  };

  const netLower = netAt(lowerRad);
  const netUpper = netAt(upperRad);

  if (netLower <= 0) {
    return {
      gradeability: empty(
        "NONE",
        `Even at the −${GRADE_HARD_LIMIT} % envelope limit, the vehicle cannot hold ${speedKph.toFixed(0)} km/h in gear ${gear}.`,
      ),
      diagnostics,
    };
  }

  let rootRad: number;
  let envelopeLimited = false;

  if (netUpper >= 0) {
    rootRad = upperRad;
    envelopeLimited = true;
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.GRADEABILITY_ENVELOPE,
        `Gradeability exceeds the +${GRADE_HARD_LIMIT} % envelope; the reported limit is clipped to the envelope.`,
        { field: "options.gradeabilitySpeedKph" },
      ),
    );
  } else {
    const result = bisect(netAt, lowerRad, upperRad, {
      maxIterations: 100,
      tolerance: GRADE_BISECTION_TOLERANCE_RAD,
    });
    if (!result.converged || result.root === null) {
      return {
        gradeability: empty(
          "NONE",
          "Gradeability bisection did not converge; no grade value is reported.",
        ),
        diagnostics,
      };
    }
    rootRad = result.root;
  }

  const capAtRoot = tractionForceCapN(
    surfaceMu,
    staticDrivenAxleLoadN(vehicle, rootRad),
  );
  const resistanceAtRoot = resistanceBreakdown(vehicle, speedMps, rootRad).totalN;

  let limitingFactor: RoadLimitingFactor;
  if (capAtRoot < engine.forceN - 1e-6) {
    limitingFactor = "TRACTION";
  } else if (engine.forceN < capAtRoot - 1e-6) {
    limitingFactor = "POWER";
  } else {
    limitingFactor = "BOTH";
  }

  return {
    gradeability: {
      speedMps,
      speedKph,
      gear,
      maxGradePct: radToGradePct(rootRad),
      maxGradeRad: rootRad,
      limitingFactor,
      envelopeLimited,
      engineForceN: engine.forceN,
      tractionCapN: capAtRoot,
      resistanceN: resistanceAtRoot,
    },
    diagnostics,
  };
}

/* ------------------------------------------------------------------ */
/* Public solver                                                       */
/* ------------------------------------------------------------------ */

export function runRoad(
  vehicle: NormalizedVehicle,
  context: SimulationContext,
  options: RoadOptions = {},
): EngineResult<RoadResult, SimulationInvocation<ResolvedRoadOptions>> {
  const diagnostics: Diagnostic[] = [...validateNormalizedVehicle(vehicle)];
  const resolved = resolveOptions(vehicle, options, diagnostics);
  const invocation: SimulationInvocation<ResolvedRoadOptions> = {
    vehicle,
    options: resolved,
  };

  const assumptionList = assumptions(
    "RIGID_LONGITUDINAL_BODY",
    "CONSTANT_ROLLING_RESISTANCE",
    "NO_WIND",
    "CONSTANT_GRADE",
    "RIGID_TIRE_SPEED_RELATION",
    "STEADY_STATE_TORQUE",
    "TRACTION_FORCE_CAP",
    "NO_THERMAL_DERATE",
  );

  if (hasErrors(diagnostics)) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "ROAD",
      inputs: invocation,
      assumptions: assumptionList,
      diagnostics: dedupeDiagnostics(diagnostics),
      units: ROAD_UNITS,
    });
    return engineFailure(meta);
  }

  const evaluator = createVehicleCurveEvaluator(vehicle);
  const speedMps = kmhToMps(resolved.speedKph);

  const operatingPoint = buildOperatingPoint(
    vehicle,
    evaluator,
    speedMps,
    resolved.gradeRad,
    resolved.gradePct,
    resolved.gear,
    resolved.surfaceMu,
  );

  const gradeSweep = resolved.gradeSweepPct.map((gradePct) =>
    buildOperatingPoint(
      vehicle,
      evaluator,
      speedMps,
      gradePctToRad(gradePct),
      gradePct,
      resolved.gear,
      resolved.surfaceMu,
    ),
  );

  const speedSweep = resolved.speedSweepKph.map((speedKph) =>
    buildOperatingPoint(
      vehicle,
      evaluator,
      kmhToMps(speedKph),
      resolved.gradeRad,
      resolved.gradePct,
      resolved.gear,
      resolved.surfaceMu,
    ),
  );

  const gradeabilityOutcome = solveGradeability(
    vehicle,
    evaluator,
    resolved.gradeabilitySpeedKph,
    resolved.gradeabilityGear,
    resolved.surfaceMu,
  );
  diagnostics.push(...gradeabilityOutcome.diagnostics);

  const result: RoadResult = {
    operatingPoint,
    gradeability: gradeabilityOutcome.gradeability,
    gradeSweep,
    speedSweep,
    gradePct: resolved.gradePct,
    speedKph: resolved.speedKph,
    gear: resolved.gear,
    surfaceMu: resolved.surfaceMu,
  };

  const meta = buildMeta({
    simulationId: context.simulationId,
    model: "ROAD",
    inputs: invocation,
    assumptions: assumptionList,
    diagnostics: dedupeDiagnostics(diagnostics),
    units: ROAD_UNITS,
  });

  return engineSuccess(result, meta);
}

/** Pure helper: steady-state gradeability at a speed and gear (percent). */
export function gradeabilityPctAtSpeed(
  vehicle: NormalizedVehicle,
  speedKph: number,
  gear: number,
  surfaceMu: number,
): number | null {
  const evaluator = createVehicleCurveEvaluator(vehicle);
  const outcome = solveGradeability(vehicle, evaluator, speedKph, gear, surfaceMu);
  return outcome.gradeability.maxGradePct;
}
