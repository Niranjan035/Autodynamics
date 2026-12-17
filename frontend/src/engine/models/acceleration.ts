/**
 * Longitudinal acceleration solver.
 *
 * Fixed-step RK4 with event localization, clutch-slip launch, sequential
 * upshifts, a rev limiter, surface-traction cap and coupled longitudinal load
 * transfer. Reference: docs/engineering/vehicle-models.md §6 and
 * docs/architecture/simulation-engine.md §8.
 *
 * The traction cap and acceleration are coupled through the driven-axle normal
 * load. They are solved by fixed-point iteration, at most 10 passes, with a
 * convergence tolerance of 1e-4 m/s². Non-convergence uses the last value and
 * reports TRACTION_ITERATION_LIMIT.
 */

import {
  DEFAULT_INTEGRATION_STEP_S,
  DEFAULT_MAX_DISTANCE_M,
  DEFAULT_MAX_TIME_S,
  KMH_PER_MPS,
  PRECISE_INTEGRATION_STEP_S,
  QUARTER_MILE_M,
  RAD_S_TO_RPM,
  SERIES_SAMPLE_INTERVAL_S,
  SIXTY_MPH_MPS,
  TRACTION_CONVERGENCE_MPS2,
  TRACTION_ITERATION_LIMIT,
} from "../core/constants";
import type { Diagnostic } from "../core/diagnostics";
import {
  DiagnosticCodes,
  assumptions,
  dedupeDiagnostics,
  errorDiagnostic,
  hasErrors,
  infoDiagnostic,
  warningDiagnostic,
} from "../core/diagnostics";
import { bisect, isFiniteNumber } from "../core/numerics";
import type {
  EngineResult,
  SimulationContext,
  UnitDescriptor,
} from "../core/result";
import { SI_UNITS, buildMeta, engineFailure, engineSuccess } from "../core/result";
import { gradePctToRad, kmhToMps } from "../core/units";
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

export type AccelerationQuality = "standard" | "precise" | "custom";
export type AccelerationPhase = "LAUNCH_SLIP" | "LOCKED" | "SHIFT";
export type AccelerationLimitingFactor = "TRACTION" | "POWER" | "REDLINE" | "MIXED";
export type TopSpeedLimit = "POWER" | "REDLINE" | "TRACTION" | "NONE";

export type StandardTargetKey =
  | "zeroTo60KphS"
  | "zeroTo100KphS"
  | "zeroTo60MphS"
  | "zeroTo200KphS";

export interface AccelerationOptions {
  /** Uphill positive, percent. Hard envelope ±60 %. */
  readonly gradePct?: number;
  /** Peak longitudinal friction. Defaults to the vehicle's configured μ. */
  readonly surfaceMu?: number;
  /** Launch engine speed in rpm. Defaults to the normalized launch speed. */
  readonly launchRpm?: number;
  /** Fixed upshift duration in seconds. Defaults to the vehicle configuration. */
  readonly shiftTimeS?: number;
  /** Explicit RK4 step in seconds. Overrides `quality` when supplied. */
  readonly integrationStepS?: number;
  readonly quality?: "standard" | "precise";
  /** Additional target speeds in km/h. Standard targets are always reported. */
  readonly targetSpeedsKph?: readonly number[];
  readonly maxTimeS?: number;
  readonly maxDistanceM?: number;
  readonly includeSeries?: boolean;
}

export interface ResolvedAccelerationOptions {
  readonly gradePct: number;
  readonly gradeRad: number;
  readonly surfaceMu: number;
  readonly launchRpm: number;
  readonly launchRadS: number;
  readonly shiftTimeS: number;
  readonly integrationStepS: number;
  readonly quality: AccelerationQuality;
  readonly targetSpeedsKph: readonly number[];
  readonly maxTimeS: number;
  readonly maxDistanceM: number;
  readonly includeSeries: boolean;
}

export interface AccelerationSummary {
  readonly zeroTo60KphS: number | null;
  readonly zeroTo100KphS: number | null;
  readonly zeroTo60MphS: number | null;
  readonly zeroTo200KphS: number | null;
  readonly quarterMileS: number | null;
  readonly quarterMileTrapKph: number | null;
  readonly topSpeedMps: number | null;
  readonly topSpeedKph: number | null;
  readonly topSpeedLimit: TopSpeedLimit;
  readonly peakAccelerationMps2: number;
  readonly limitingFactor: AccelerationLimitingFactor;
}

export interface AccelerationSeriesPoint {
  readonly tS: number;
  readonly vMps: number;
  readonly vKph: number;
  readonly aMps2: number;
  readonly distanceM: number;
  /** 0 while the driveline is disengaged during a shift. */
  readonly gear: number;
  readonly phase: AccelerationPhase;
  /** Null during a shift: engine speed is not modelled while disengaged. */
  readonly engineRpm: number | null;
  readonly fTractionN: number;
  readonly fDragN: number;
  readonly fRollingN: number;
  readonly fGradeN: number;
  readonly tractionLimited: boolean;
}

export type AccelerationEventKind =
  | "SPEED_TARGET"
  | "DISTANCE_TARGET"
  | "LAUNCH_LOCK"
  | "SHIFT_START"
  | "SHIFT_COMPLETE"
  | "REV_LIMIT"
  | "VEHICLE_STOP";

export interface AccelerationEvent {
  readonly kind: AccelerationEventKind;
  readonly label: string;
  readonly timeS: number;
  readonly distanceM: number;
  readonly speedMps: number;
  readonly speedKph: number;
  /** 0 while the driveline is disengaged. */
  readonly gear: number;
  readonly targetKph?: number;
  readonly targetDistanceM?: number;
}

export interface AccelerationTargetResult {
  readonly id: string;
  readonly label: string;
  readonly standardKey: StandardTargetKey | null;
  readonly targetKph: number;
  readonly timeS: number | null;
  readonly distanceM: number | null;
}

export interface AccelerationResult {
  readonly summary: AccelerationSummary;
  readonly series: readonly AccelerationSeriesPoint[];
  readonly events: readonly AccelerationEvent[];
  readonly targets: readonly AccelerationTargetResult[];
  readonly gradePct: number;
  readonly surfaceMu: number;
  readonly launchRpm: number;
  readonly shiftTimeS: number;
  readonly integrationStepS: number;
  readonly quality: AccelerationQuality;
}

/* ------------------------------------------------------------------ */
/* Internal types                                                      */
/* ------------------------------------------------------------------ */

interface SpeedTarget {
  readonly id: string;
  readonly label: string;
  readonly speedMps: number;
  readonly speedKph: number;
  readonly standardKey: StandardTargetKey | null;
}

interface KinematicState {
  readonly vMps: number;
  readonly xM: number;
}

interface LocalizedCrossing extends KinematicState {
  readonly dtS: number;
}

interface StepResult extends KinematicState {
  readonly aEndMps2: number;
}

type AccelerationFunction = (speedMps: number, accelerationGuess: number) => number;

interface DiscreteState {
  gear: number;
  phase: AccelerationPhase;
}

interface Evaluation {
  readonly aMps2: number;
  readonly demandForceN: number;
  readonly driveForceN: number;
  readonly tractionCapN: number;
  readonly tractionLimited: boolean;
  readonly converged: boolean;
  readonly resistance: ResistanceBreakdown;
  readonly engineRadS: number | null;
  readonly engineRpm: number | null;
}

interface SpeedHit {
  readonly target: SpeedTarget;
  readonly kind: "SPEED_TARGET";
  readonly timeS: number;
  readonly distanceM: number;
  readonly speedMps: number;
}

interface DistanceHit {
  readonly kind: "DISTANCE_TARGET";
  readonly timeS: number;
  readonly distanceM: number;
  readonly speedMps: number;
}

type Hit = SpeedHit | DistanceHit;

interface TopSpeedOutcome {
  readonly speedMps: number | null;
  readonly limit: TopSpeedLimit;
  readonly diagnostics: readonly Diagnostic[];
}

type StopReason =
  | "TARGETS_REACHED"
  | "MAX_TIME"
  | "MAX_DISTANCE"
  | "PLATEAU"
  | "REDLINE"
  | "NO_MOTION"
  | "VEHICLE_STOPPED";

/* ------------------------------------------------------------------ */
/* Constants and units                                                 */
/* ------------------------------------------------------------------ */

const STANDARD_TARGETS: readonly SpeedTarget[] = [
  {
    id: "ZERO_TO_60_KPH",
    label: "0–60 km/h",
    speedMps: kmhToMps(60),
    speedKph: 60,
    standardKey: "zeroTo60KphS",
  },
  {
    id: "ZERO_TO_100_KPH",
    label: "0–100 km/h",
    speedMps: kmhToMps(100),
    speedKph: 100,
    standardKey: "zeroTo100KphS",
  },
  {
    id: "ZERO_TO_60_MPH",
    label: "0–60 mph",
    speedMps: SIXTY_MPH_MPS,
    speedKph: SIXTY_MPH_MPS * KMH_PER_MPS,
    standardKey: "zeroTo60MphS",
  },
  {
    id: "ZERO_TO_200_KPH",
    label: "0–200 km/h",
    speedMps: kmhToMps(200),
    speedKph: 200,
    standardKey: "zeroTo200KphS",
  },
];

const ACCELERATION_UNITS: readonly UnitDescriptor[] = [
  ...SI_UNITS,
  { quantity: "summary.zeroTo60KphS", unit: "s" },
  { quantity: "summary.zeroTo100KphS", unit: "s" },
  { quantity: "summary.zeroTo60MphS", unit: "s" },
  { quantity: "summary.zeroTo200KphS", unit: "s" },
  { quantity: "summary.quarterMileS", unit: "s" },
  { quantity: "summary.quarterMileTrapKph", unit: "km/h" },
  { quantity: "summary.topSpeedKph", unit: "km/h" },
  { quantity: "summary.peakAccelerationMps2", unit: "m/s²" },
  { quantity: "series.tS", unit: "s" },
  { quantity: "series.vKph", unit: "km/h" },
  { quantity: "series.aMps2", unit: "m/s²" },
  { quantity: "series.distanceM", unit: "m" },
  { quantity: "series.engineRpm", unit: "rpm" },
  { quantity: "series.fTractionN", unit: "N" },
  { quantity: "series.fDragN", unit: "N" },
  { quantity: "series.fRollingN", unit: "N" },
  { quantity: "series.fGradeN", unit: "N" },
  { quantity: "targets.targetKph", unit: "km/h" },
  { quantity: "events.speedKph", unit: "km/h" },
  { quantity: "events.distanceM", unit: "m" },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function rangeLimit(
  label: string,
  unit: string,
  min: number,
  max: number,
  typicalMin?: number,
  typicalMax?: number,
): FieldLimit {
  return { label, unit, min, max, typicalMin, typicalMax };
}

function buildSpeedTargets(customKph: readonly number[]): SpeedTarget[] {
  const targets: SpeedTarget[] = [...STANDARD_TARGETS];
  for (let index = 0; index < customKph.length; index += 1) {
    const kph = customKph[index];
    if (kph === undefined || !isFiniteNumber(kph)) continue;
    const speedMps = kmhToMps(kph);
    if (targets.some((target) => Math.abs(target.speedMps - speedMps) <= 1e-9)) continue;
    targets.push({
      id: `CUSTOM_${index}`,
      label: `0–${String(kph)} km/h`,
      speedMps,
      speedKph: kph,
      standardKey: null,
    });
  }
  return targets;
}

function resolveOptions(
  vehicle: NormalizedVehicle,
  options: AccelerationOptions,
  diagnostics: Diagnostic[],
): ResolvedAccelerationOptions {
  const gradePct = options.gradePct ?? 0;
  checkNumber(diagnostics, "options.gradePct", VEHICLE_LIMITS.gradePct, gradePct);

  const surfaceMu = options.surfaceMu ?? vehicle.tires.longitudinalMu;
  checkNumber(
    diagnostics,
    "options.surfaceMu",
    VEHICLE_LIMITS.longitudinalMu,
    surfaceMu,
  );

  const launchRpm =
    options.launchRpm ?? vehicle.dynamics.launchRadS * RAD_S_TO_RPM;
  const launchLimit = rangeLimit(
    "Launch speed",
    "rpm",
    vehicle.engine.idleRadS * RAD_S_TO_RPM,
    vehicle.engine.redlineRadS * RAD_S_TO_RPM,
    1_500,
    5_000,
  );
  if (checkNumber(diagnostics, "options.launchRpm", launchLimit, launchRpm)) {
    if (launchRpm >= vehicle.engine.redlineRadS * RAD_S_TO_RPM) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.IMPOSSIBLE_RPM_RANGE,
          "Launch speed must be below redline.",
          { field: "options.launchRpm" },
        ),
      );
    }
  }

  const shiftTimeS = options.shiftTimeS ?? vehicle.transmission.shiftTimeS;
  checkNumber(
    diagnostics,
    "options.shiftTimeS",
    rangeLimit("Shift time", "s", 0, 2, 0.05, 0.5),
    shiftTimeS,
  );

  let quality: AccelerationQuality = options.quality ?? "standard";
  if (options.integrationStepS !== undefined) {
    quality = "custom";
  }
  if (quality !== "standard" && quality !== "precise" && quality !== "custom") {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.INVALID_SIMULATION_CONFIG,
        `Unknown integration quality "${String(quality)}".`,
        { field: "options.quality", suggestion: "Use standard or precise." },
      ),
    );
    quality = "standard";
  }

  const integrationStepS =
    options.integrationStepS ??
    (quality === "precise"
      ? PRECISE_INTEGRATION_STEP_S
      : DEFAULT_INTEGRATION_STEP_S);
  checkNumber(
    diagnostics,
    "options.integrationStepS",
    VEHICLE_LIMITS.integrationStepS,
    integrationStepS,
  );

  const maxTimeS = options.maxTimeS ?? DEFAULT_MAX_TIME_S;
  checkNumber(diagnostics, "options.maxTimeS", VEHICLE_LIMITS.maxTimeS, maxTimeS);

  const maxDistanceM = options.maxDistanceM ?? DEFAULT_MAX_DISTANCE_M;
  checkNumber(
    diagnostics,
    "options.maxDistanceM",
    VEHICLE_LIMITS.maxDistanceM,
    maxDistanceM,
  );

  const customTargets = options.targetSpeedsKph ?? [];
  for (let index = 0; index < customTargets.length; index += 1) {
    checkNumber(
      diagnostics,
      `options.targetSpeedsKph[${index}]`,
      rangeLimit("Target speed", "km/h", 1, 400),
      customTargets[index],
    );
  }

  return {
    gradePct,
    gradeRad: gradePctToRad(gradePct),
    surfaceMu,
    launchRpm,
    launchRadS: (launchRpm * Math.PI) / 30,
    shiftTimeS,
    integrationStepS,
    quality,
    targetSpeedsKph: [...customTargets],
    maxTimeS,
    maxDistanceM,
    includeSeries: options.includeSeries ?? true,
  };
}

/* ------------------------------------------------------------------ */
/* Core physics evaluation                                             */
/* ------------------------------------------------------------------ */

function evaluateAcceleration(
  vehicle: NormalizedVehicle,
  evaluator: TorqueCurveEvaluator,
  discrete: DiscreteState,
  gradeRad: number,
  surfaceMu: number,
  speedMps: number,
  accelerationGuess: number,
): Evaluation {
  const resistance = resistanceBreakdown(vehicle, speedMps, gradeRad);

  let overallRatio: number | null = null;
  let engineRadS: number | null = null;
  let engineRpm: number | null = null;
  let driveTorqueNm = 0;
  let clutchLocked = false;

  if (discrete.phase === "LAUNCH_SLIP") {
    overallRatio = gearOverallRatio(vehicle, 1);
    engineRadS = vehicle.dynamics.launchRadS;
    engineRpm = engineRadS * RAD_S_TO_RPM;
    const launchTorque = evaluator.torqueAt(engineRadS) ?? 0;
    driveTorqueNm = Math.min(launchTorque, vehicle.dynamics.clutchCapacityNm);
  } else if (discrete.phase === "LOCKED") {
    overallRatio = gearOverallRatio(vehicle, discrete.gear);
    if (overallRatio !== null) {
      const wheelRadS = speedMps / vehicle.wheels.rollingRadiusM;
      const rawEngineRadS = wheelRadS * overallRatio;
      const atRedline = rawEngineRadS >= vehicle.engine.redlineRadS - 1e-9;
      if (!atRedline) {
        const effectiveEngineRadS = Math.max(rawEngineRadS, vehicle.engine.idleRadS);
        clutchLocked = rawEngineRadS >= vehicle.engine.idleRadS;
        engineRadS = effectiveEngineRadS;
        engineRpm = effectiveEngineRadS * RAD_S_TO_RPM;
        const torque = evaluator.torqueAt(effectiveEngineRadS);
        if (torque !== null) {
          driveTorqueNm = clutchLocked
            ? torque
            : Math.min(torque, vehicle.dynamics.clutchCapacityNm);
        }
      } else {
        engineRadS = rawEngineRadS;
        engineRpm = rawEngineRadS * RAD_S_TO_RPM;
      }
    }
  }

  const demandForceN =
    overallRatio === null
      ? 0
      : (driveTorqueNm * overallRatio * vehicle.transmission.efficiency) /
        vehicle.wheels.rollingRadiusM;

  const wheelInertiaTerm =
    vehicle.wheels.wheelInertiaKgm2 /
    (vehicle.wheels.rollingRadiusM * vehicle.wheels.rollingRadiusM);
  const engineInertiaTerm =
    discrete.phase === "LOCKED" && clutchLocked && overallRatio !== null
      ? vehicle.dynamics.engineInertiaKgm2 *
        Math.pow(overallRatio / vehicle.wheels.rollingRadiusM, 2)
      : 0;
  const effectiveMassKg = Math.max(
    vehicle.massKg + wheelInertiaTerm + engineInertiaTerm,
    1e-9,
  );

  const staticLoadN = staticDrivenAxleLoadN(vehicle, gradeRad);

  const normalLoadForAcceleration = (acceleration: number): number => {
    if (vehicle.drivetrain === "AWD") return staticLoadN;
    const transfer =
      (vehicle.massKg * acceleration * vehicle.dynamics.cgHeightM) /
      vehicle.dynamics.wheelbaseM;
    return vehicle.drivetrain === "RWD"
      ? staticLoadN + transfer
      : staticLoadN - transfer;
  };

  let acceleration = isFiniteNumber(accelerationGuess) ? accelerationGuess : 0;
  let capN: number;
  let driveForceN: number;
  let converged = false;

  for (let iteration = 0; iteration < TRACTION_ITERATION_LIMIT; iteration += 1) {
    capN = tractionForceCapN(surfaceMu, normalLoadForAcceleration(acceleration));
    driveForceN = Math.min(demandForceN, capN);
    const nextAcceleration = (driveForceN - resistance.totalN) / effectiveMassKg;
    if (Math.abs(nextAcceleration - acceleration) < TRACTION_CONVERGENCE_MPS2) {
      acceleration = nextAcceleration;
      converged = true;
      break;
    }
    acceleration = nextAcceleration;
  }

  capN = tractionForceCapN(surfaceMu, normalLoadForAcceleration(acceleration));
  driveForceN = Math.min(demandForceN, capN);

  return {
    aMps2: acceleration,
    demandForceN,
    driveForceN,
    tractionCapN: capN,
    tractionLimited: demandForceN > capN + 1e-9,
    converged,
    resistance,
    engineRadS,
    engineRpm,
  };
}

function rk4Step(
  vMps: number,
  dtS: number,
  accelerationAt: AccelerationFunction,
  accelerationGuess: number,
): KinematicState {
  const a1 = accelerationAt(vMps, accelerationGuess);
  const a2 = accelerationAt(vMps + 0.5 * dtS * a1, a1);
  const a3 = accelerationAt(vMps + 0.5 * dtS * a2, a2);
  const a4 = accelerationAt(vMps + dtS * a3, a3);

  return {
    vMps: vMps + (dtS / 6) * (a1 + 2 * a2 + 2 * a3 + a4),
    xM: vMps * dtS + (dtS * dtS / 6) * (a1 + a2 + a3),
  };
}

function integrateStep(
  vMps: number,
  dtS: number,
  accelerationAt: AccelerationFunction,
  accelerationGuess: number,
  evaluateAtEnd: (speedMps: number, guess: number) => Evaluation,
): StepResult {
  const state = rk4Step(vMps, dtS, accelerationAt, accelerationGuess);
  const end = evaluateAtEnd(state.vMps, accelerationGuess);
  return { vMps: state.vMps, xM: state.xM, aEndMps2: end.aMps2 };
}

function localizeSpeedCrossing(
  vMps: number,
  maxDtS: number,
  targetSpeedMps: number,
  accelerationAt: AccelerationFunction,
  accelerationGuess: number,
): LocalizedCrossing | null {
  const end = rk4Step(vMps, maxDtS, accelerationAt, accelerationGuess);
  if (vMps >= targetSpeedMps || end.vMps < targetSpeedMps) return null;

  let low = 0;
  let high = maxDtS;
  const toleranceS = Math.min(0.0005, maxDtS);
  for (let iteration = 0; iteration < 50 && high - low > toleranceS; iteration += 1) {
    const middle = (low + high) / 2;
    const middleState = rk4Step(vMps, middle, accelerationAt, accelerationGuess);
    if (middleState.vMps >= targetSpeedMps) high = middle;
    else low = middle;
  }
  const state = rk4Step(vMps, high, accelerationAt, accelerationGuess);
  return { ...state, dtS: high };
}

function localizeDistanceCrossing(
  vMps: number,
  maxDtS: number,
  targetDistanceM: number,
  accelerationAt: AccelerationFunction,
  accelerationGuess: number,
): LocalizedCrossing | null {
  const end = rk4Step(vMps, maxDtS, accelerationAt, accelerationGuess);
  if (targetDistanceM <= 0 || end.xM < targetDistanceM) return null;

  let low = 0;
  let high = maxDtS;
  const toleranceS = Math.min(0.0005, maxDtS);
  for (let iteration = 0; iteration < 50 && high - low > toleranceS; iteration += 1) {
    const middle = (low + high) / 2;
    const middleState = rk4Step(vMps, middle, accelerationAt, accelerationGuess);
    if (middleState.xM >= targetDistanceM) high = middle;
    else low = middle;
  }
  const state = rk4Step(vMps, high, accelerationAt, accelerationGuess);
  return { ...state, dtS: high };
}

function localizeStop(
  vMps: number,
  maxDtS: number,
  accelerationAt: AccelerationFunction,
  accelerationGuess: number,
): LocalizedCrossing | null {
  const end = rk4Step(vMps, maxDtS, accelerationAt, accelerationGuess);
  if (vMps <= 0 || end.vMps > 0) return null;

  let low = 0;
  let high = maxDtS;
  const toleranceS = Math.min(0.0005, maxDtS);
  for (let iteration = 0; iteration < 50 && high - low > toleranceS; iteration += 1) {
    const middle = (low + high) / 2;
    const middleState = rk4Step(vMps, middle, accelerationAt, accelerationGuess);
    if (middleState.vMps <= 0) high = middle;
    else low = middle;
  }
  const state = rk4Step(vMps, high, accelerationAt, accelerationGuess);
  return { vMps: Math.max(state.vMps, 0), xM: state.xM, dtS: high };
}

/* ------------------------------------------------------------------ */
/* Target detection                                                    */
/* ------------------------------------------------------------------ */

function detectHits(
  tS: number,
  xM: number,
  vMps: number,
  dtS: number,
  accelerationAt: AccelerationFunction,
  accelerationGuess: number,
  targets: readonly SpeedTarget[],
  recorded: ReadonlySet<string>,
  quarterMileRecorded: boolean,
): { hits: readonly SpeedHit[]; quarterMile: DistanceHit | null } {
  const end = rk4Step(vMps, dtS, accelerationAt, accelerationGuess);
  const hits: SpeedHit[] = [];
  let quarterMile: DistanceHit | null = null;

  for (const target of targets) {
    if (recorded.has(target.id)) continue;
    if (vMps >= target.speedMps || end.vMps < target.speedMps) continue;
    const localized = localizeSpeedCrossing(
      vMps,
      dtS,
      target.speedMps,
      accelerationAt,
      accelerationGuess,
    );
    if (!localized) continue;
    hits.push({
      target,
      kind: "SPEED_TARGET",
      timeS: tS + localized.dtS,
      distanceM: xM + localized.xM,
      speedMps: localized.vMps,
    });
  }

  if (!quarterMileRecorded && xM < QUARTER_MILE_M && xM + end.xM >= QUARTER_MILE_M) {
    const localized = localizeDistanceCrossing(
      vMps,
      dtS,
      QUARTER_MILE_M - xM,
      accelerationAt,
      accelerationGuess,
    );
    if (localized) {
      quarterMile = {
        kind: "DISTANCE_TARGET",
        timeS: tS + localized.dtS,
        distanceM: QUARTER_MILE_M,
        speedMps: localized.vMps,
      };
    }
  }

  hits.sort((a, b) => a.timeS - b.timeS);
  return { hits, quarterMile };
}

/* ------------------------------------------------------------------ */
/* Top speed                                                           */
/* ------------------------------------------------------------------ */

function computeTopSpeed(
  vehicle: NormalizedVehicle,
  evaluator: TorqueCurveEvaluator,
  gradeRad: number,
  surfaceMu: number,
): TopSpeedOutcome {
  const diagnostics: Diagnostic[] = [];
  const topGear = vehicle.transmission.ratios.length;
  const overallRatio = gearOverallRatio(vehicle, topGear);
  if (overallRatio === null) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.TOP_SPEED_NO_EQUILIBRIUM,
        "Top speed could not be solved because the top gear is invalid.",
        { field: "transmission.ratios" },
      ),
    );
    return { speedMps: null, limit: "NONE", diagnostics };
  }

  const redlineSpeedMps =
    (vehicle.engine.redlineRadS * vehicle.wheels.rollingRadiusM) / overallRatio;
  if (!(redlineSpeedMps > 0)) {
    return { speedMps: null, limit: "NONE", diagnostics };
  }

  const frictionCapN = tractionForceCapN(
    surfaceMu,
    staticDrivenAxleLoadN(vehicle, gradeRad),
  );

  const demandAt = (speedMps: number): number => {
    const engineRadS = (speedMps / vehicle.wheels.rollingRadiusM) * overallRatio;
    if (engineRadS >= vehicle.engine.redlineRadS - 1e-9) return 0;
    const torque = evaluator.torqueAt(engineRadS);
    if (torque === null) return 0;
    return (
      (torque * overallRatio * vehicle.transmission.efficiency) /
      vehicle.wheels.rollingRadiusM
    );
  };

  const forceAt = (speedMps: number): number =>
    Math.min(demandAt(speedMps), frictionCapN);

  const netAt = (speedMps: number): number =>
    forceAt(speedMps) - resistanceBreakdown(vehicle, speedMps, gradeRad).totalN;

  const idleSpeedMps =
    (vehicle.engine.idleRadS * vehicle.wheels.rollingRadiusM) / overallRatio;
  const probeSpeedMps = redlineSpeedMps * (1 - 1e-9);
  if (probeSpeedMps <= idleSpeedMps) {
    return { speedMps: null, limit: "NONE", diagnostics };
  }

  const samples = 400;
  let previousSpeed = idleSpeedMps;
  let previousNet = netAt(previousSpeed);
  let bracket: { low: number; high: number } | null = null;

  for (let index = 1; index <= samples; index += 1) {
    const speed = idleSpeedMps + ((probeSpeedMps - idleSpeedMps) * index) / samples;
    const net = netAt(speed);
    if (previousNet > 0 && net <= 0) {
      bracket = { low: previousSpeed, high: speed };
    }
    previousSpeed = speed;
    previousNet = net;
  }

  if (previousNet > 0) {
    diagnostics.push(
      infoDiagnostic(
        DiagnosticCodes.REV_LIMITED_TOP_SPEED,
        "Top speed is limited by redline in top gear, not by road load.",
      ),
    );
    return { speedMps: redlineSpeedMps, limit: "REDLINE", diagnostics };
  }

  if (!bracket) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.TOP_SPEED_NO_EQUILIBRIUM,
        "No tractive-force/road-load equilibrium was found in top gear.",
        {
          suggestion:
            "Check the grade, friction and top-gear ratio; the result is not fabricated.",
        },
      ),
    );
    return { speedMps: null, limit: "NONE", diagnostics };
  }

  const root = bisect(netAt, bracket.low, bracket.high, {
    maxIterations: 80,
    tolerance: 1e-6,
  });
  if (!root.converged || root.root === null) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.TOP_SPEED_NO_EQUILIBRIUM,
        "Top-speed bisection did not converge.",
      ),
    );
    return { speedMps: null, limit: "NONE", diagnostics };
  }

  const demand = demandAt(root.root);
  const limit: TopSpeedLimit = frictionCapN < demand - 1e-6 ? "TRACTION" : "POWER";
  return { speedMps: root.root, limit, diagnostics };
}

/* ------------------------------------------------------------------ */
/* Public solver                                                       */
/* ------------------------------------------------------------------ */

export function runAcceleration(
  vehicle: NormalizedVehicle,
  context: SimulationContext,
  options: AccelerationOptions = {},
): EngineResult<AccelerationResult, SimulationInvocation<ResolvedAccelerationOptions>> {
  const diagnostics: Diagnostic[] = [...validateNormalizedVehicle(vehicle)];
  const resolved = resolveOptions(vehicle, options, diagnostics);
  const invocation: SimulationInvocation<ResolvedAccelerationOptions> = {
    vehicle,
    options: resolved,
  };

  const assumptionList = assumptions(
    vehicle.engine.curveSource === "DERIVED"
      ? "DERIVED_TORQUE_CURVE"
      : "USER_TORQUE_CURVE",
    "RIGID_LONGITUDINAL_BODY",
    "CONSTANT_ROLLING_RESISTANCE",
    "CONSTANT_TRANSMISSION_EFFICIENCY",
    "NO_TIRE_SLIP_CURVE",
    "TRACTION_FORCE_CAP",
    "CLUTCH_SLIP_LAUNCH",
    "IDLE_CLUTCH_PROTECTION",
    "IDEAL_SHIFT_TIME",
    "REV_LIMITER_HARD_CUT",
    "NO_ENGINE_BRAKING",
    "FULL_THROTTLE",
    "CONSTANT_GRADE",
    "NO_WIND",
    "NO_DRIVELINE_DYNAMICS",
    "STEADY_STATE_TORQUE",
    "NO_THERMAL_DERATE",
  );

  if (hasErrors(diagnostics)) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "ACCELERATION",
      inputs: invocation,
      assumptions: assumptionList,
      diagnostics: dedupeDiagnostics(diagnostics),
      units: ACCELERATION_UNITS,
    });
    return engineFailure(meta);
  }

  const evaluator = createVehicleCurveEvaluator(vehicle);
  const discrete: DiscreteState = { gear: 1, phase: "LAUNCH_SLIP" };
  let shiftRemainingS = 0;
  let shiftTargetGear: number | null = null;

  const accelerationAt: AccelerationFunction = (speedMps, guess) =>
    evaluateAcceleration(
      vehicle,
      evaluator,
      discrete,
      resolved.gradeRad,
      resolved.surfaceMu,
      speedMps,
      guess,
    ).aMps2;

  const evaluateAt = (speedMps: number, guess: number): Evaluation =>
    evaluateAcceleration(
      vehicle,
      evaluator,
      discrete,
      resolved.gradeRad,
      resolved.surfaceMu,
      speedMps,
      guess,
    );

  const targets = buildSpeedTargets(resolved.targetSpeedsKph);
  const recorded = new Set<string>();
  const hits = new Map<string, SpeedHit>();
  let quarterMileHit: DistanceHit | null = null;
  const events: AccelerationEvent[] = [];
  const series: AccelerationSeriesPoint[] = [];

  let tS = 0;
  let xM = 0;
  let vMps = 0;
  let accelerationGuess = accelerationAt(0, 0);
  let peakAccelerationMps2 = Math.max(0, accelerationGuess);
  let tractionLimitedTimeS = 0;
  let launchTractionLimited = false;
  let lowAccelerationTimeS = 0;
  let iterationLimitSeen = false;
  let stopReason: StopReason = "TARGETS_REACHED";

  const initialEvaluation = evaluateAt(0, accelerationGuess);
  if (initialEvaluation.tractionLimited) launchTractionLimited = true;
  if (!initialEvaluation.converged) iterationLimitSeen = true;

  const makeSeriesPoint = (
    timeS: number,
    distanceM: number,
    speedMps: number,
    evaluation: Evaluation,
  ): AccelerationSeriesPoint => ({
    tS: timeS,
    vMps: speedMps,
    vKph: speedMps * KMH_PER_MPS,
    aMps2: evaluation.aMps2,
    distanceM,
    gear: discrete.phase === "SHIFT" ? 0 : discrete.gear,
    phase: discrete.phase,
    engineRpm: discrete.phase === "SHIFT" ? null : evaluation.engineRpm,
    fTractionN: evaluation.driveForceN,
    fDragN: evaluation.resistance.dragN,
    fRollingN: evaluation.resistance.rollingN,
    fGradeN: evaluation.resistance.gradeN,
    tractionLimited: evaluation.tractionLimited,
  });

  if (resolved.includeSeries) {
    series.push(makeSeriesPoint(0, 0, 0, initialEvaluation));
  }
  let nextSampleTimeS = SERIES_SAMPLE_INTERVAL_S;

  const pushTargetEvent = (hit: Hit): void => {
    if (hit.kind === "SPEED_TARGET") {
      events.push({
        kind: "SPEED_TARGET",
        label: hit.target.label,
        timeS: hit.timeS,
        distanceM: hit.distanceM,
        speedMps: hit.speedMps,
        speedKph: hit.speedMps * KMH_PER_MPS,
        gear: discrete.phase === "SHIFT" ? 0 : discrete.gear,
        targetKph: hit.target.speedKph,
      });
    } else {
      events.push({
        kind: "DISTANCE_TARGET",
        label: "Quarter mile (402.336 m)",
        timeS: hit.timeS,
        distanceM: hit.distanceM,
        speedMps: hit.speedMps,
        speedKph: hit.speedMps * KMH_PER_MPS,
        gear: discrete.phase === "SHIFT" ? 0 : discrete.gear,
        targetDistanceM: QUARTER_MILE_M,
      });
    }
    if (resolved.includeSeries) {
      const evaluation = evaluateAt(hit.speedMps, accelerationGuess);
      series.push(
        makeSeriesPoint(hit.timeS, hit.distanceM, hit.speedMps, evaluation),
      );
    }
  };

  while (tS < resolved.maxTimeS - 1e-12 && xM < resolved.maxDistanceM - 1e-12) {
    if (discrete.phase === "SHIFT" && shiftRemainingS <= 1e-12) {
      discrete.gear = shiftTargetGear ?? discrete.gear;
      discrete.phase = "LOCKED";
      shiftRemainingS = 0;
      shiftTargetGear = null;
      const evaluation = evaluateAt(vMps, accelerationGuess);
      events.push({
        kind: "SHIFT_COMPLETE",
        label: `Gear ${discrete.gear} engaged`,
        timeS: tS,
        distanceM: xM,
        speedMps: vMps,
        speedKph: vMps * KMH_PER_MPS,
        gear: discrete.gear,
      });
      if (resolved.includeSeries) {
        series.push(makeSeriesPoint(tS, xM, vMps, evaluation));
      }
    }

    const allTargetsHit = targets.every((target) => recorded.has(target.id));
    if (allTargetsHit && quarterMileHit !== null) {
      stopReason = "TARGETS_REACHED";
      break;
    }

    let dtS = Math.min(resolved.integrationStepS, resolved.maxTimeS - tS);
    if (discrete.phase === "SHIFT") {
      dtS = Math.min(dtS, shiftRemainingS);
    }
    if (!(dtS > 0)) {
      stopReason = "MAX_TIME";
      break;
    }

    const trial = rk4Step(vMps, dtS, accelerationAt, accelerationGuess);
    if (trial.vMps < 0) {
      const stop = localizeStop(vMps, dtS, accelerationAt, accelerationGuess);
      if (stop) {
        const detection = detectHits(
          tS,
          xM,
          vMps,
          stop.dtS,
          accelerationAt,
          accelerationGuess,
          targets,
          recorded,
          quarterMileHit !== null,
        );
        for (const hit of detection.hits) {
          recorded.add(hit.target.id);
          hits.set(hit.target.id, hit);
          pushTargetEvent(hit);
        }
        if (detection.quarterMile) {
          quarterMileHit = detection.quarterMile;
          pushTargetEvent(detection.quarterMile);
        }
        tS += stop.dtS;
        xM += stop.xM;
        vMps = 0;
        accelerationGuess = 0;
        events.push({
          kind: "VEHICLE_STOP",
          label: "Vehicle stopped",
          timeS: tS,
          distanceM: xM,
          speedMps: 0,
          speedKph: 0,
          gear: discrete.phase === "SHIFT" ? 0 : discrete.gear,
        });
        stopReason = "VEHICLE_STOPPED";
        break;
      }
      // Defensive fallback: never allow a negative speed to enter the state.
      tS = Math.min(resolved.maxTimeS, tS + dtS);
      xM += Math.max(trial.xM, 0);
      vMps = 0;
      accelerationGuess = 0;
      stopReason = "VEHICLE_STOPPED";
      break;
    }

    let chosenDtS = dtS;
    let discreteEvent: "LAUNCH_LOCK" | "SHIFT_START" | "TOP_REDLINE" | null = null;

    if (discrete.phase === "LAUNCH_SLIP") {
      const firstOverall = gearOverallRatio(vehicle, 1);
      const lockSpeedMps =
        firstOverall === null
          ? Infinity
          : (vehicle.dynamics.launchRadS * vehicle.wheels.rollingRadiusM) /
            firstOverall;
      if (vMps < lockSpeedMps && trial.vMps >= lockSpeedMps) {
        const localized = localizeSpeedCrossing(
          vMps,
          dtS,
          lockSpeedMps,
          accelerationAt,
          accelerationGuess,
        );
        if (localized) {
          chosenDtS = localized.dtS;
          discreteEvent = "LAUNCH_LOCK";
        }
      }
    } else if (discrete.phase === "LOCKED") {
      const overallRatio = gearOverallRatio(vehicle, discrete.gear);
      if (overallRatio !== null) {
        if (discrete.gear < vehicle.transmission.ratios.length) {
          const shiftSpeedMps =
            (vehicle.engine.redlineRadS * vehicle.wheels.rollingRadiusM) /
            overallRatio;
          if (vMps < shiftSpeedMps && trial.vMps >= shiftSpeedMps) {
            const localized = localizeSpeedCrossing(
              vMps,
              dtS,
              shiftSpeedMps,
              accelerationAt,
              accelerationGuess,
            );
            if (localized) {
              chosenDtS = localized.dtS;
              discreteEvent = "SHIFT_START";
            }
          }
        } else {
          const redlineSpeedMps =
            (vehicle.engine.redlineRadS * vehicle.wheels.rollingRadiusM) /
            overallRatio;
          if (vMps < redlineSpeedMps && trial.vMps >= redlineSpeedMps) {
            const localized = localizeSpeedCrossing(
              vMps,
              dtS,
              redlineSpeedMps,
              accelerationAt,
              accelerationGuess,
            );
            if (localized) {
              chosenDtS = localized.dtS;
              discreteEvent = "TOP_REDLINE";
            }
          }
        }
      }
    }

    const detection = detectHits(
      tS,
      xM,
      vMps,
      chosenDtS,
      accelerationAt,
      accelerationGuess,
      targets,
      recorded,
      quarterMileHit !== null,
    );
    for (const hit of detection.hits) {
      recorded.add(hit.target.id);
      hits.set(hit.target.id, hit);
      pushTargetEvent(hit);
    }
    if (detection.quarterMile) {
      quarterMileHit = detection.quarterMile;
      pushTargetEvent(detection.quarterMile);
    }

    const step = integrateStep(
      vMps,
      chosenDtS,
      accelerationAt,
      accelerationGuess,
      evaluateAt,
    );
    tS += chosenDtS;
    xM += step.xM;
    vMps = step.vMps;
    accelerationGuess = step.aEndMps2;

    const evaluation = evaluateAt(vMps, accelerationGuess);
    peakAccelerationMps2 = Math.max(peakAccelerationMps2, evaluation.aMps2);
    if (evaluation.tractionLimited) tractionLimitedTimeS += chosenDtS;
    if (!evaluation.converged) iterationLimitSeen = true;
    if (discrete.phase === "LAUNCH_SLIP" && evaluation.tractionLimited) {
      launchTractionLimited = true;
    }

    if (discrete.phase === "SHIFT") {
      shiftRemainingS = Math.max(0, shiftRemainingS - chosenDtS);
    }

    if (discreteEvent === "LAUNCH_LOCK") {
      discrete.phase = "LOCKED";
      events.push({
        kind: "LAUNCH_LOCK",
        label: "Clutch locked",
        timeS: tS,
        distanceM: xM,
        speedMps: vMps,
        speedKph: vMps * KMH_PER_MPS,
        gear: discrete.gear,
      });
    } else if (discreteEvent === "SHIFT_START") {
      events.push({
        kind: "SHIFT_START",
        label: `Upshift from gear ${discrete.gear}`,
        timeS: tS,
        distanceM: xM,
        speedMps: vMps,
        speedKph: vMps * KMH_PER_MPS,
        gear: discrete.gear,
      });
      if (resolved.shiftTimeS <= 0) {
        discrete.gear += 1;
        discrete.phase = "LOCKED";
        events.push({
          kind: "SHIFT_COMPLETE",
          label: `Gear ${discrete.gear} engaged`,
          timeS: tS,
          distanceM: xM,
          speedMps: vMps,
          speedKph: vMps * KMH_PER_MPS,
          gear: discrete.gear,
        });
      } else {
        discrete.phase = "SHIFT";
        shiftRemainingS = resolved.shiftTimeS;
        shiftTargetGear = discrete.gear + 1;
      }
    } else if (discreteEvent === "TOP_REDLINE") {
      events.push({
        kind: "REV_LIMIT",
        label: "Rev limiter in top gear",
        timeS: tS,
        distanceM: xM,
        speedMps: vMps,
        speedKph: vMps * KMH_PER_MPS,
        gear: discrete.gear,
      });
      stopReason = "REDLINE";
      break;
    }

    if (discrete.phase === "SHIFT" && shiftRemainingS <= 1e-12) {
      discrete.gear = shiftTargetGear ?? discrete.gear;
      discrete.phase = "LOCKED";
      shiftRemainingS = 0;
      shiftTargetGear = null;
      events.push({
        kind: "SHIFT_COMPLETE",
        label: `Gear ${discrete.gear} engaged`,
        timeS: tS,
        distanceM: xM,
        speedMps: vMps,
        speedKph: vMps * KMH_PER_MPS,
        gear: discrete.gear,
      });
    }

    if (vMps <= 0 && xM <= 0 && tS > 0.2 && evaluation.aMps2 <= 0) {
      stopReason = "NO_MOTION";
      break;
    }

    if (discrete.phase === "LOCKED" && tS > 1 && evaluation.aMps2 < 0.02) {
      lowAccelerationTimeS += chosenDtS;
      if (lowAccelerationTimeS > 3) {
        stopReason = "PLATEAU";
        break;
      }
    } else {
      lowAccelerationTimeS = 0;
    }

    if (resolved.includeSeries && tS >= nextSampleTimeS - 1e-12) {
      series.push(makeSeriesPoint(tS, xM, vMps, evaluation));
      while (nextSampleTimeS <= tS + 1e-12) {
        nextSampleTimeS += SERIES_SAMPLE_INTERVAL_S;
      }
    }
  }

  if (stopReason === "TARGETS_REACHED") {
    if (tS >= resolved.maxTimeS - 1e-9) stopReason = "MAX_TIME";
    else if (xM >= resolved.maxDistanceM - 1e-9) stopReason = "MAX_DISTANCE";
  }

  if (iterationLimitSeen) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.TRACTION_ITERATION_LIMIT,
        `The traction/load-transfer iteration reached ${TRACTION_ITERATION_LIMIT} passes at least once.`,
        {
          suggestion:
            "The last acceleration value was used; inspect the trace near the affected speed.",
        },
      ),
    );
  }

  if (stopReason === "MAX_TIME") {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.MAX_TIME_REACHED,
        `The run hit the ${resolved.maxTimeS} s time cap before all targets were reached.`,
      ),
    );
  } else if (stopReason === "MAX_DISTANCE") {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.MAX_DISTANCE_REACHED,
        `The run hit the ${resolved.maxDistanceM} m distance cap before all targets were reached.`,
      ),
    );
  } else if (stopReason === "PLATEAU") {
    diagnostics.push(
      infoDiagnostic(
        DiagnosticCodes.PLATEAU_REACHED,
        "Acceleration fell below 0.02 m/s² for 3 s; the run was stopped at a speed plateau.",
      ),
    );
  } else if (stopReason === "VEHICLE_STOPPED") {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.VEHICLE_STOPPED,
        "The vehicle decelerated to a standstill before all targets were reached.",
      ),
    );
  } else if (stopReason === "NO_MOTION") {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.NO_MOTION,
        "The vehicle did not accelerate from rest under the selected grade and friction.",
      ),
    );
  }

  for (const target of targets) {
    if (!recorded.has(target.id)) {
      diagnostics.push(
        warningDiagnostic(
          DiagnosticCodes.TARGET_UNREACHABLE,
          `${target.label} was not reached within the run.`,
          {
            field: "options.targetSpeedsKph",
            suggestion:
              "Increase the run caps only if the vehicle can physically reach the target.",
          },
        ),
      );
    }
  }
  if (quarterMileHit === null) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.TARGET_UNREACHABLE,
        "The quarter-mile distance was not reached within the run.",
      ),
    );
  }

  const topSpeed = computeTopSpeed(
    vehicle,
    evaluator,
    resolved.gradeRad,
    resolved.surfaceMu,
  );
  diagnostics.push(...topSpeed.diagnostics);

  if (resolved.includeSeries) {
    const last = series[series.length - 1];
    if (!last || tS > last.tS + 1e-12) {
      series.push(
        makeSeriesPoint(tS, xM, vMps, evaluateAt(vMps, accelerationGuess)),
      );
    }
  }

  const tractionDominant =
    launchTractionLimited ||
    (tS > 0 && tractionLimitedTimeS / tS > 0.1);
  const redlineLimited = topSpeed.limit === "REDLINE";
  const limitingFactor: AccelerationLimitingFactor =
    tractionDominant && redlineLimited
      ? "MIXED"
      : tractionDominant
        ? "TRACTION"
        : redlineLimited
          ? "REDLINE"
          : "POWER";

  const targetResults: AccelerationTargetResult[] = targets.map((target) => {
    const hit = hits.get(target.id);
    return {
      id: target.id,
      label: target.label,
      standardKey: target.standardKey,
      targetKph: target.speedKph,
      timeS: hit?.timeS ?? null,
      distanceM: hit?.distanceM ?? null,
    };
  });

  const getTime = (key: StandardTargetKey): number | null =>
    targetResults.find((target) => target.standardKey === key)?.timeS ?? null;

  const summary: AccelerationSummary = {
    zeroTo60KphS: getTime("zeroTo60KphS"),
    zeroTo100KphS: getTime("zeroTo100KphS"),
    zeroTo60MphS: getTime("zeroTo60MphS"),
    zeroTo200KphS: getTime("zeroTo200KphS"),
    quarterMileS: quarterMileHit?.timeS ?? null,
    quarterMileTrapKph:
      quarterMileHit === null ? null : quarterMileHit.speedMps * KMH_PER_MPS,
    topSpeedMps: topSpeed.speedMps,
    topSpeedKph:
      topSpeed.speedMps === null ? null : topSpeed.speedMps * KMH_PER_MPS,
    topSpeedLimit: topSpeed.limit,
    peakAccelerationMps2: peakAccelerationMps2,
    limitingFactor,
  };

  const result: AccelerationResult = {
    summary,
    series,
    events,
    targets: targetResults,
    gradePct: resolved.gradePct,
    surfaceMu: resolved.surfaceMu,
    launchRpm: resolved.launchRpm,
    shiftTimeS: resolved.shiftTimeS,
    integrationStepS: resolved.integrationStepS,
    quality: resolved.quality,
  };

  const meta = buildMeta({
    simulationId: context.simulationId,
    model: "ACCELERATION",
    inputs: invocation,
    assumptions: assumptionList,
    diagnostics: dedupeDiagnostics(diagnostics),
    units: ACCELERATION_UNITS,
  });

  return engineSuccess(result, meta);
}
