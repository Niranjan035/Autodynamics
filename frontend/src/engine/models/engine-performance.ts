/**
 * Engine performance module.
 *
 * Samples the canonical torque curve to report torque, power, and the usable
 * rev band. Every value is derived from the normalized engine curve; nothing is
 * interpolated from nameplate marketing figures by the UI.
 *
 * Reference: docs/engineering/engine-model.md and docs/engineering/result-contract.md.
 */

import { RAD_S_TO_RPM } from "../core/constants";
import type { Diagnostic } from "../core/diagnostics";
import {
  DiagnosticCodes,
  assumptions,
  dedupeDiagnostics,
  errorDiagnostic,
  hasErrors,
} from "../core/diagnostics";
import type { EngineResult, SimulationContext, UnitDescriptor } from "../core/result";
import { SI_UNITS, buildMeta, engineFailure, engineSuccess } from "../core/result";
import type { FieldLimit } from "../core/validation";
import { checkNumber } from "../core/validation";
import { rpmToRadS } from "../core/units";
import { createCurveEvaluator, type CurvePeaks } from "./engine-curve";
import type { NormalizedVehicle, SimulationInvocation } from "./vehicle";
import { validateNormalizedVehicle } from "./vehicle";

/* ------------------------------------------------------------------ */
/* Public types                                                        */
/* ------------------------------------------------------------------ */

export interface EnginePerformanceOptions {
  /** Number of samples including idle and redline. Defaults to 41. */
  readonly sampleCount?: number;
}

export interface ResolvedEnginePerformanceOptions {
  readonly sampleCount: number;
}

export interface EnginePerformancePoint {
  readonly rpm: number;
  readonly torqueNm: number;
  readonly powerKw: number;
}

export interface EnginePerformancePeaks {
  readonly peakTorqueNm: number;
  readonly peakTorqueRpm: number;
  readonly peakPowerKw: number;
  readonly peakPowerRpm: number;
}

export interface EnginePerformanceResult {
  readonly idleRpm: number;
  readonly redlineRpm: number;
  readonly curveSource: "DERIVED" | "USER";
  readonly points: readonly EnginePerformancePoint[];
  /** Peaks taken from the normalized curve, not from the UI inputs. */
  readonly peaks: EnginePerformancePeaks;
  /** Nameplate values exactly as declared on the vehicle. */
  readonly declared: EnginePerformancePeaks;
  /** Widest contiguous band at or above 80 % of peak torque, from the samples. */
  readonly torqueBand80: {
    readonly lowRpm: number;
    readonly highRpm: number;
    readonly widthRpm: number;
  } | null;
  readonly sampleCount: number;
}

/* ------------------------------------------------------------------ */
/* Constants and units                                                 */
/* ------------------------------------------------------------------ */

const SAMPLE_COUNT_LIMIT: FieldLimit = {
  label: "Curve samples",
  unit: "points",
  min: 2,
  max: 401,
};

const DEFAULT_SAMPLE_COUNT = 41;
const BAND_FRACTION_OF_PEAK = 0.8;

const ENGINE_PERFORMANCE_UNITS: readonly UnitDescriptor[] = [
  ...SI_UNITS,
  { quantity: "points.rpm", unit: "rpm" },
  { quantity: "points.torqueNm", unit: "N·m" },
  { quantity: "points.powerKw", unit: "kW" },
  { quantity: "peaks.peakTorqueNm", unit: "N·m" },
  { quantity: "peaks.peakTorqueRpm", unit: "rpm" },
  { quantity: "peaks.peakPowerKw", unit: "kW" },
  { quantity: "peaks.peakPowerRpm", unit: "rpm" },
  { quantity: "declared.peakTorqueNm", unit: "N·m" },
  { quantity: "declared.peakTorqueRpm", unit: "rpm" },
  { quantity: "declared.peakPowerKw", unit: "kW" },
  { quantity: "declared.peakPowerRpm", unit: "rpm" },
  { quantity: "torqueBand80.lowRpm", unit: "rpm" },
  { quantity: "torqueBand80.highRpm", unit: "rpm" },
  { quantity: "torqueBand80.widthRpm", unit: "rpm" },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function peaksFromCurve(peaks: CurvePeaks): EnginePerformancePeaks {
  return {
    peakTorqueNm: peaks.peakTorqueNm,
    peakTorqueRpm: peaks.peakTorqueRadS * RAD_S_TO_RPM,
    peakPowerKw: peaks.peakPowerW / 1000,
    peakPowerRpm: peaks.peakPowerRadS * RAD_S_TO_RPM,
  };
}

function bandAtFraction(
  points: readonly EnginePerformancePoint[],
  fraction: number,
): EnginePerformanceResult["torqueBand80"] {
  if (points.length === 0) return null;
  const peak = points.reduce((maximum, point) =>
    point.torqueNm > maximum ? point.torqueNm : maximum,
  0);
  const threshold = peak * fraction;
  let low: number | null = null;
  let high: number | null = null;

  for (const point of points) {
    if (point.torqueNm >= threshold) {
      if (low === null) low = point.rpm;
      high = point.rpm;
    }
  }

  if (low === null || high === null) return null;
  return { lowRpm: low, highRpm: high, widthRpm: high - low };
}

/* ------------------------------------------------------------------ */
/* Solver                                                              */
/* ------------------------------------------------------------------ */

/**
 * Report the engine curve for a normalized vehicle.
 *
 * The application layer must normalize the vehicle first so a failure there is
 * reported as a `VEHICLE` validation envelope rather than a partial curve.
 */
export function runEngineCurve(
  vehicle: NormalizedVehicle,
  context: SimulationContext,
  options: EnginePerformanceOptions = {},
): EngineResult<
  EnginePerformanceResult,
  SimulationInvocation<ResolvedEnginePerformanceOptions>
> {
  const diagnostics: Diagnostic[] = [...validateNormalizedVehicle(vehicle)];
  const requested =
    options.sampleCount === undefined ? DEFAULT_SAMPLE_COUNT : options.sampleCount;
  checkNumber(diagnostics, "options.sampleCount", SAMPLE_COUNT_LIMIT, requested);

  const sampleCount =
    Number.isInteger(requested) && requested >= 2 && requested <= 401
      ? requested
      : DEFAULT_SAMPLE_COUNT;
  const resolved: ResolvedEnginePerformanceOptions = { sampleCount };
  const invocation: SimulationInvocation<ResolvedEnginePerformanceOptions> = {
    vehicle,
    options: resolved,
  };
  const assumptionList = assumptions(
    vehicle.engine.curveSource === "DERIVED" ? "DERIVED_TORQUE_CURVE" : "USER_TORQUE_CURVE",
  );

  if (hasErrors(diagnostics)) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "ENGINE_CURVE",
      inputs: invocation,
      assumptions: assumptionList,
      diagnostics: dedupeDiagnostics(diagnostics),
      units: ENGINE_PERFORMANCE_UNITS,
    });
    return engineFailure(meta);
  }

  const evaluator = createCurveEvaluator({
    anchors: vehicle.engine.curve,
    source: vehicle.engine.curveSource,
  });

  const points: EnginePerformancePoint[] = [];
  const steps = sampleCount - 1;
  for (let index = 0; index < sampleCount; index += 1) {
    const rpm =
      vehicle.engine.idleRadS * RAD_S_TO_RPM +
      ((vehicle.engine.redlineRadS - vehicle.engine.idleRadS) * RAD_S_TO_RPM * index) / steps;
    const radS = rpmToRadS(rpm);
    const torqueNm = evaluator.torqueAt(radS);
    const powerW = evaluator.powerAt(radS);
    if (torqueNm === null || powerW === null) continue;
    points.push({ rpm, torqueNm, powerKw: powerW / 1000 });
  }

  if (points.length < 2) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.ENGINE_CURVE_UNUSABLE,
        "The engine curve produced fewer than two usable samples.",
        {
          field: "engine.curve",
          suggestion: "Check idle, redline, and the declared power and torque peaks.",
        },
      ),
    );
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "ENGINE_CURVE",
      inputs: invocation,
      assumptions: assumptionList,
      diagnostics: dedupeDiagnostics(diagnostics),
      units: ENGINE_PERFORMANCE_UNITS,
    });
    return engineFailure(meta);
  }

  const peaks = peaksFromCurve(vehicle.engine.curvePeaks);
  const result: EnginePerformanceResult = {
    idleRpm: vehicle.engine.idleRadS * RAD_S_TO_RPM,
    redlineRpm: vehicle.engine.redlineRadS * RAD_S_TO_RPM,
    curveSource: vehicle.engine.curveSource,
    points,
    peaks,
    declared: {
      peakTorqueNm: vehicle.engine.declaredPeakTorqueNm,
      peakTorqueRpm: vehicle.engine.declaredPeakTorqueRadS * RAD_S_TO_RPM,
      peakPowerKw: vehicle.engine.declaredPeakPowerW / 1000,
      peakPowerRpm: vehicle.engine.declaredPeakPowerRadS * RAD_S_TO_RPM,
    },
    torqueBand80: bandAtFraction(points, BAND_FRACTION_OF_PEAK),
    sampleCount: points.length,
  };

  const meta = buildMeta({
    simulationId: context.simulationId,
    model: "ENGINE_CURVE",
    inputs: invocation,
    assumptions: assumptionList,
    diagnostics: dedupeDiagnostics(diagnostics),
    units: ENGINE_PERFORMANCE_UNITS,
  });

  return engineSuccess(result, meta);
}
