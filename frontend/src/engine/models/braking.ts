/**
 * Longitudinal braking model.
 *
 * Closed-form model from docs/engineering/vehicle-models.md §7:
 *   a_eff      = min(μ·g·cosθ, a_brakeCap) + g·sinθ   (positive grade = uphill)
 *   reaction   = v₀ · t_reaction
 *   braking    = v₀² / (2 · a_eff)
 *   total      = reaction + braking
 *   stop time  = t_reaction + v₀ / a_eff
 *
 * The model is deliberately simplified: constant deceleration after a
 * constant-speed reaction phase, no ABS cycling, no brake-force distribution,
 * no fade, and no suspension load transfer. When effective deceleration is not
 * positive the vehicle cannot stop on the selected grade and μ; the result is
 * returned as blocked (`canStop: false`) instead of inventing a distance.
 */

import {
  DEFAULT_BRAKE_DECEL_CAP_MPS2,
  DEFAULT_REACTION_TIME_S,
  STANDARD_GRAVITY_MPS2,
} from "../core/constants";
import type { Diagnostic } from "../core/diagnostics";
import {
  DiagnosticCodes,
  assumptions,
  dedupeDiagnostics,
  hasErrors,
  warningDiagnostic,
} from "../core/diagnostics";
import { isFiniteNumber } from "../core/numerics";
import type {
  EngineResult,
  SimulationContext,
  UnitDescriptor,
} from "../core/result";
import { SI_UNITS, buildMeta, engineFailure, engineSuccess } from "../core/result";
import { gradePctToRad, kmhToMps, mpsToKmh } from "../core/units";
import type { FieldLimit } from "../core/validation";
import { checkNumber, VEHICLE_LIMITS } from "../core/validation";
import type { NormalizedVehicle, SimulationInvocation } from "./vehicle";
import { validateNormalizedVehicle } from "./vehicle";

/* ------------------------------------------------------------------ */
/* Public types                                                        */
/* ------------------------------------------------------------------ */

export type BrakingPhase = "REACTION" | "BRAKING" | "STOPPED";

export interface BrakingOptions {
  /** Initial speed in km/h. Defaults to 100 km/h. */
  readonly initialSpeedKph?: number;
  /** Uphill positive, percent. Hard envelope ±60 %. */
  readonly gradePct?: number;
  /** Peak longitudinal friction. Defaults to the vehicle's configured μ. */
  readonly surfaceMu?: number;
  /** Driver reaction time in seconds. Defaults to 1.0 s. */
  readonly reactionTimeS?: number;
  /**
   * Optional brake-system deceleration cap in m/s². `null` means the tire grip
   * is the only limit. Defaults to `null`.
   */
  readonly brakeDecelCapMps2?: number | null;
  /** Speeds compared in the distance-vs-speed table. Defaults to a fixed set. */
  readonly speedSweepKph?: readonly number[];
  /** Sampling interval for the deceleration trace. Defaults to 0.1 s. */
  readonly traceIntervalS?: number;
}

export interface ResolvedBrakingOptions {
  readonly initialSpeedKph: number;
  readonly initialSpeedMps: number;
  readonly gradePct: number;
  readonly gradeRad: number;
  readonly surfaceMu: number;
  readonly reactionTimeS: number;
  readonly brakeDecelCapMps2: number | null;
  readonly speedSweepKph: readonly number[];
  readonly traceIntervalS: number;
}

export interface BrakingSpeedPoint {
  readonly speedMps: number;
  readonly speedKph: number;
  readonly canStop: boolean;
  readonly reactionDistanceM: number;
  readonly brakingDistanceM: number | null;
  readonly totalDistanceM: number | null;
  readonly stopTimeS: number | null;
  readonly effectiveDecelerationMps2: number;
}

export interface BrakingTracePoint {
  readonly tS: number;
  readonly speedMps: number;
  readonly speedKph: number;
  readonly distanceM: number;
  /** Deceleration magnitude applied at this instant (m/s²). */
  readonly decelerationMps2: number;
  readonly phase: BrakingPhase;
}

export interface BrakingResult {
  readonly initialSpeedMps: number;
  readonly initialSpeedKph: number;
  readonly gradePct: number;
  readonly gradeRad: number;
  readonly surfaceMu: number;
  readonly reactionTimeS: number;
  readonly brakeDecelCapMps2: number | null;
  /** Grip-limited deceleration before grade (m/s², magnitude). */
  readonly gripDecelerationMps2: number;
  /** Grade contribution to deceleration (m/s², positive uphill). */
  readonly gradeDecelerationMps2: number;
  /** Signed effective deceleration (m/s², positive uphill). */
  readonly effectiveDecelerationMps2: number;
  readonly canStop: boolean;
  readonly reactionDistanceM: number;
  readonly brakingDistanceM: number | null;
  readonly totalDistanceM: number | null;
  readonly stopTimeS: number | null;
  readonly peakDecelerationMps2: number | null;
  readonly speedComparison: readonly BrakingSpeedPoint[];
  readonly decelerationTrace: readonly BrakingTracePoint[];
}

/* ------------------------------------------------------------------ */
/* Internal helpers                                                    */
/* ------------------------------------------------------------------ */

const DEFAULT_SPEED_SWEEP_KPH = [30, 50, 60, 80, 100, 120, 150, 200] as const;
const SPEED_LIMIT: FieldLimit = {
  label: "Initial speed",
  unit: "km/h",
  min: 0,
  max: 400,
  typicalMin: 10,
  typicalMax: 250,
};
const TRACE_INTERVAL_LIMIT: FieldLimit = {
  label: "Trace sampling interval",
  unit: "s",
  min: 0.01,
  max: 1,
  typicalMin: 0.05,
  typicalMax: 0.5,
};
const MAX_TRACE_POINTS = 600;

const BRAKING_UNITS: readonly UnitDescriptor[] = [
  ...SI_UNITS,
  { quantity: "initialSpeedKph", unit: "km/h" },
  { quantity: "gradePct", unit: "%" },
  { quantity: "gradeRad", unit: "rad" },
  { quantity: "reactionTimeS", unit: "s" },
  { quantity: "gripDecelerationMps2", unit: "m/s²" },
  { quantity: "gradeDecelerationMps2", unit: "m/s²" },
  { quantity: "effectiveDecelerationMps2", unit: "m/s²" },
  { quantity: "reactionDistanceM", unit: "m" },
  { quantity: "brakingDistanceM", unit: "m" },
  { quantity: "totalDistanceM", unit: "m" },
  { quantity: "stopTimeS", unit: "s" },
  { quantity: "peakDecelerationMps2", unit: "m/s²" },
  { quantity: "speedComparison.speedKph", unit: "km/h" },
  { quantity: "speedComparison.brakingDistanceM", unit: "m" },
  { quantity: "speedComparison.totalDistanceM", unit: "m" },
  { quantity: "decelerationTrace.tS", unit: "s" },
  { quantity: "decelerationTrace.speedKph", unit: "km/h" },
  { quantity: "decelerationTrace.distanceM", unit: "m" },
  { quantity: "decelerationTrace.decelerationMps2", unit: "m/s²" },
];

function resolveOptions(
  vehicle: NormalizedVehicle,
  options: BrakingOptions,
  diagnostics: Diagnostic[],
): ResolvedBrakingOptions {
  const initialSpeedKph = options.initialSpeedKph ?? 100;
  checkNumber(diagnostics, "options.initialSpeedKph", SPEED_LIMIT, initialSpeedKph);

  const gradePct = options.gradePct ?? 0;
  checkNumber(diagnostics, "options.gradePct", VEHICLE_LIMITS.gradePct, gradePct);

  const surfaceMu = options.surfaceMu ?? vehicle.tires.longitudinalMu;
  checkNumber(
    diagnostics,
    "options.surfaceMu",
    VEHICLE_LIMITS.longitudinalMu,
    surfaceMu,
  );

  const reactionTimeS = options.reactionTimeS ?? DEFAULT_REACTION_TIME_S;
  checkNumber(
    diagnostics,
    "options.reactionTimeS",
    VEHICLE_LIMITS.reactionTimeS,
    reactionTimeS,
  );

  const brakeDecelCapMps2 =
    options.brakeDecelCapMps2 === undefined
      ? DEFAULT_BRAKE_DECEL_CAP_MPS2
      : options.brakeDecelCapMps2;
  if (brakeDecelCapMps2 !== null) {
    checkNumber(
      diagnostics,
      "options.brakeDecelCapMps2",
      VEHICLE_LIMITS.brakeDecelCapMps2,
      brakeDecelCapMps2,
    );
  }

  const requestedSweep = options.speedSweepKph ?? DEFAULT_SPEED_SWEEP_KPH;
  const sweep: number[] = [];
  for (let index = 0; index < requestedSweep.length; index += 1) {
    const speed = requestedSweep[index];
    if (speed === undefined) continue;
    if (!checkNumber(diagnostics, `options.speedSweepKph[${index}]`, SPEED_LIMIT, speed)) {
      continue;
    }
    if (!sweep.includes(speed)) sweep.push(speed);
  }
  if (!sweep.includes(initialSpeedKph)) sweep.push(initialSpeedKph);
  sweep.sort((a, b) => a - b);

  const traceIntervalS = options.traceIntervalS ?? 0.1;
  checkNumber(
    diagnostics,
    "options.traceIntervalS",
    TRACE_INTERVAL_LIMIT,
    traceIntervalS,
  );

  return {
    initialSpeedKph,
    initialSpeedMps: kmhToMps(initialSpeedKph),
    gradePct,
    gradeRad: gradePctToRad(gradePct),
    surfaceMu,
    reactionTimeS,
    brakeDecelCapMps2,
    speedSweepKph: sweep,
    traceIntervalS,
  };
}

function decelerations(vehicle: NormalizedVehicle, options: ResolvedBrakingOptions): {
  grip: number;
  grade: number;
  effective: number;
} {
  const gripLimited =
    options.surfaceMu * STANDARD_GRAVITY_MPS2 * Math.cos(options.gradeRad);
  const grip =
    options.brakeDecelCapMps2 === null
      ? gripLimited
      : Math.min(gripLimited, options.brakeDecelCapMps2);
  const grade = STANDARD_GRAVITY_MPS2 * Math.sin(options.gradeRad);
  // Silence the unused-parameter lint without changing the public signature.
  void vehicle;
  return { grip, grade, effective: grip + grade };
}

function buildSpeedPoint(
  speedKph: number,
  options: ResolvedBrakingOptions,
  effectiveDecelerationMps2: number,
): BrakingSpeedPoint {
  const speedMps = kmhToMps(speedKph);
  if (speedMps === 0) {
    return {
      speedMps: 0,
      speedKph: 0,
      canStop: true,
      reactionDistanceM: 0,
      brakingDistanceM: 0,
      totalDistanceM: 0,
      stopTimeS: 0,
      effectiveDecelerationMps2,
    };
  }

  const reactionDistanceM = speedMps * options.reactionTimeS;
  if (!(effectiveDecelerationMps2 > 0)) {
    return {
      speedMps,
      speedKph,
      canStop: false,
      reactionDistanceM,
      brakingDistanceM: null,
      totalDistanceM: null,
      stopTimeS: null,
      effectiveDecelerationMps2,
    };
  }

  const brakingDistanceM = (speedMps * speedMps) / (2 * effectiveDecelerationMps2);
  return {
    speedMps,
    speedKph,
    canStop: true,
    reactionDistanceM,
    brakingDistanceM,
    totalDistanceM: reactionDistanceM + brakingDistanceM,
    stopTimeS: options.reactionTimeS + speedMps / effectiveDecelerationMps2,
    effectiveDecelerationMps2,
  };
}

function buildTrace(
  initialSpeedMps: number,
  options: ResolvedBrakingOptions,
  effectiveDecelerationMps2: number,
  totalDistanceM: number,
  stopTimeS: number,
): BrakingTracePoint[] {
  const makePoint = (
    tS: number,
    speedMps: number,
    distanceM: number,
    decelerationMps2: number,
    phase: BrakingPhase,
  ): BrakingTracePoint => ({
    tS,
    speedMps,
    speedKph: mpsToKmh(speedMps),
    distanceM,
    decelerationMps2,
    phase,
  });

  if (initialSpeedMps === 0) {
    return [makePoint(0, 0, 0, 0, "STOPPED")];
  }

  const sampleCount = Math.min(
    MAX_TRACE_POINTS,
    Math.max(1, Math.ceil(stopTimeS / options.traceIntervalS)),
  );
  const dtS = stopTimeS / sampleCount;
  const trace: BrakingTracePoint[] = [];

  for (let index = 0; index <= sampleCount; index += 1) {
    const tS = index === sampleCount ? stopTimeS : index * dtS;
    if (tS <= options.reactionTimeS - 1e-12) {
      trace.push(
        makePoint(
          tS,
          initialSpeedMps,
          initialSpeedMps * tS,
          0,
          "REACTION",
        ),
      );
      continue;
    }

    const brakingTimeS = Math.min(tS - options.reactionTimeS, stopTimeS - options.reactionTimeS);
    if (brakingTimeS >= stopTimeS - options.reactionTimeS - 1e-12) {
      trace.push(makePoint(stopTimeS, 0, totalDistanceM, 0, "STOPPED"));
      continue;
    }

    const speedMps = Math.max(
      0,
      initialSpeedMps - effectiveDecelerationMps2 * brakingTimeS,
    );
    const distanceM =
      initialSpeedMps * options.reactionTimeS +
      initialSpeedMps * brakingTimeS -
      0.5 * effectiveDecelerationMps2 * brakingTimeS * brakingTimeS;
    trace.push(
      makePoint(tS, speedMps, distanceM, effectiveDecelerationMps2, "BRAKING"),
    );
  }

  return trace;
}

/* ------------------------------------------------------------------ */
/* Public solver                                                       */
/* ------------------------------------------------------------------ */

export function runBraking(
  vehicle: NormalizedVehicle,
  context: SimulationContext,
  options: BrakingOptions = {},
): EngineResult<BrakingResult, SimulationInvocation<ResolvedBrakingOptions>> {
  const diagnostics: Diagnostic[] = [...validateNormalizedVehicle(vehicle)];
  const resolved = resolveOptions(vehicle, options, diagnostics);
  const invocation: SimulationInvocation<ResolvedBrakingOptions> = {
    vehicle,
    options: resolved,
  };

  const assumptionList = assumptions(
    "CONSTANT_DECELERATION",
    "NO_ABS_OR_FADE",
    "RIGID_LONGITUDINAL_BODY",
    "CONSTANT_GRADE",
    "RIGID_TIRE_SPEED_RELATION",
    "NO_WIND",
  );

  if (hasErrors(diagnostics)) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "BRAKING",
      inputs: invocation,
      assumptions: assumptionList,
      diagnostics: dedupeDiagnostics(diagnostics),
      units: BRAKING_UNITS,
    });
    return engineFailure(meta);
  }

  const decel = decelerations(vehicle, resolved);
  const initial = buildSpeedPoint(
    resolved.initialSpeedKph,
    resolved,
    decel.effective,
  );

  if (!initial.canStop) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.BRAKING_INSUFFICIENT_GRIP,
        `Available deceleration (${decel.effective.toFixed(2)} m/s²) is not positive on a ${resolved.gradePct.toFixed(1)} % grade with μ = ${resolved.surfaceMu.toFixed(2)}. The vehicle cannot stop using grip alone.`,
        {
          field: "options.gradePct",
          suggestion:
            "Reduce the downhill grade, increase surface friction, or raise the brake-system cap if the hardware can sustain it.",
        },
      ),
    );
  }

  const speedComparison = resolved.speedSweepKph.map((speedKph) =>
    buildSpeedPoint(speedKph, resolved, decel.effective),
  );

  const trace =
    initial.canStop && initial.stopTimeS !== null && initial.totalDistanceM !== null
      ? buildTrace(
          initial.speedMps,
          resolved,
          decel.effective,
          initial.totalDistanceM,
          initial.stopTimeS,
        )
      : [];

  const result: BrakingResult = {
    initialSpeedMps: initial.speedMps,
    initialSpeedKph: initial.speedKph,
    gradePct: resolved.gradePct,
    gradeRad: resolved.gradeRad,
    surfaceMu: resolved.surfaceMu,
    reactionTimeS: resolved.reactionTimeS,
    brakeDecelCapMps2: resolved.brakeDecelCapMps2,
    gripDecelerationMps2: decel.grip,
    gradeDecelerationMps2: decel.grade,
    effectiveDecelerationMps2: decel.effective,
    canStop: initial.canStop,
    reactionDistanceM: initial.reactionDistanceM,
    brakingDistanceM: initial.brakingDistanceM,
    totalDistanceM: initial.totalDistanceM,
    stopTimeS: initial.stopTimeS,
    peakDecelerationMps2:
      initial.speedMps === 0 || !initial.canStop ? null : decel.effective,
    speedComparison,
    decelerationTrace: trace,
  };

  const meta = buildMeta({
    simulationId: context.simulationId,
    model: "BRAKING",
    inputs: invocation,
    assumptions: assumptionList,
    diagnostics: dedupeDiagnostics(diagnostics),
    units: BRAKING_UNITS,
  });

  return engineSuccess(result, meta);
}

/** Pure helper: effective deceleration; useful for UI previews. */
export function effectiveBrakingDecelerationMps2(
  vehicle: NormalizedVehicle,
  gradePct: number,
  surfaceMu: number,
  brakeDecelCapMps2: number | null = null,
): number {
  const gradeRad = gradePctToRad(gradePct);
  const gripLimited = surfaceMu * STANDARD_GRAVITY_MPS2 * Math.cos(gradeRad);
  const grip =
    brakeDecelCapMps2 === null ? gripLimited : Math.min(gripLimited, brakeDecelCapMps2);
  const grade = STANDARD_GRAVITY_MPS2 * Math.sin(gradeRad);
  void vehicle;
  return grip + grade;
}

/** Guard used by the UI to reject nonsense before calling the solver. */
export function isBrakingInputFinite(options: BrakingOptions): boolean {
  const values: readonly unknown[] = [
    options.initialSpeedKph,
    options.gradePct,
    options.surfaceMu,
    options.reactionTimeS,
    options.brakeDecelCapMps2,
    options.traceIntervalS,
  ];
  return values.every(
    (value) => value === undefined || value === null || isFiniteNumber(value),
  );
}
