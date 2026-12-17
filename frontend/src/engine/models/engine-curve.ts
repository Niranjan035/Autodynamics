/**
 * Engine torque curve: anchors, monotone cubic (PCHIP) interpolation, and
 * derived power. Power is always T·ω; it is never interpolated independently.
 *
 * Reference: docs/engineering/vehicle-models.md §4.
 */

import type { Diagnostic } from "../core/diagnostics";
import {
  DiagnosticCodes,
  errorDiagnostic,
  hasErrors,
  warningDiagnostic,
} from "../core/diagnostics";
import { goldenSectionMaximum, isFiniteNumber } from "../core/numerics";

export interface CurveAnchor {
  readonly radS: number;
  readonly torqueNm: number;
}

export type TorqueCurveSource = "DERIVED" | "USER";

export interface TorqueCurve {
  readonly anchors: readonly CurveAnchor[];
  readonly source: TorqueCurveSource;
}

export interface CurvePeaks {
  readonly peakTorqueNm: number;
  readonly peakTorqueRadS: number;
  readonly peakPowerW: number;
  readonly peakPowerRadS: number;
}

export interface EngineCurveBuildInput {
  readonly idleRadS: number;
  readonly redlineRadS: number;
  readonly peakTorqueNm: number;
  readonly peakTorqueRadS: number;
  readonly peakPowerW: number;
  readonly peakPowerRadS: number;
  /** Optional measured curve in SI. Must include idle and redline. */
  readonly anchors?: readonly CurveAnchor[];
}

export interface CurveBuildOutcome {
  readonly ok: boolean;
  readonly curve: TorqueCurve | null;
  readonly peaks: CurvePeaks | null;
  readonly diagnostics: readonly Diagnostic[];
}

const ENDPOINT_TOLERANCE_RAD_S = 1e-3;
const DUPLICATE_TOLERANCE_RAD_S = 1e-9;

function relativeDifference(a: number, b: number): number {
  const scale = Math.max(Math.abs(a), Math.abs(b), 1e-9);
  return Math.abs(a - b) / scale;
}

function slopes(xs: readonly number[], ys: readonly number[]): number[] {
  const n = xs.length;
  if (n < 2) return [0];

  const h: number[] = [];
  const delta: number[] = [];
  for (let index = 0; index < n - 1; index += 1) {
    const x0 = xs[index];
    const x1 = xs[index + 1];
    const y0 = ys[index];
    const y1 = ys[index + 1];
    if (x0 === undefined || x1 === undefined || y0 === undefined || y1 === undefined) {
      return new Array<number>(n).fill(0);
    }
    const width = x1 - x0;
    h.push(width);
    delta.push(width === 0 ? 0 : (y1 - y0) / width);
  }

  if (n === 2) {
    const only = delta[0] ?? 0;
    return [only, only];
  }

  const m = new Array<number>(n).fill(0);

  for (let index = 1; index < n - 1; index += 1) {
    const previous = delta[index - 1] ?? 0;
    const next = delta[index] ?? 0;
    const hPrevious = h[index - 1] ?? 1;
    const hNext = h[index] ?? 1;

    if (previous === 0 || next === 0 || Math.sign(previous) !== Math.sign(next)) {
      m[index] = 0;
      continue;
    }

    const w1 = 2 * hNext + hPrevious;
    const w2 = hNext + 2 * hPrevious;
    m[index] = (w1 + w2) / (w1 / previous + w2 / next);
  }

  const h0 = h[0] ?? 1;
  const h1 = h[1] ?? 1;
  const d0 = delta[0] ?? 0;
  const d1 = delta[1] ?? 0;
  let first = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
  if (Math.sign(first) !== Math.sign(d0)) first = 0;
  else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(first) > 3 * Math.abs(d0)) {
    first = 3 * d0;
  }
  m[0] = first;

  const hLast = h[n - 2] ?? 1;
  const hPrev = h[n - 3] ?? 1;
  const dLast = delta[n - 2] ?? 0;
  const dPrev = delta[n - 3] ?? 0;
  let last = ((2 * hLast + hPrev) * dLast - hLast * dPrev) / (hLast + hPrev);
  if (Math.sign(last) !== Math.sign(dLast)) last = 0;
  else if (Math.sign(dLast) !== Math.sign(dPrev) && Math.abs(last) > 3 * Math.abs(dLast)) {
    last = 3 * dLast;
  }
  m[n - 1] = last;

  return m;
}

function hermite(
  x: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  m0: number,
  m1: number,
): number {
  const width = x1 - x0;
  if (width === 0) return y0;
  const t = (x - x0) / width;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return h00 * y0 + h10 * width * m0 + h01 * y1 + h11 * width * m1;
}

export interface TorqueCurveEvaluator {
  torqueAt(radS: number): number | null;
  powerAt(radS: number): number | null;
}

/**
 * Build an evaluator once per run. `torqueAt` returns null outside the curve
 * domain; callers must handle that rather than silently extending the curve.
 */
export function createCurveEvaluator(curve: TorqueCurve): TorqueCurveEvaluator {
  const xs = curve.anchors.map((anchor) => anchor.radS);
  const ys = curve.anchors.map((anchor) => anchor.torqueNm);
  const ms = slopes(xs, ys);
  const firstX = xs[0];
  const lastX = xs[xs.length - 1];

  const torqueAt = (radS: number): number | null => {
    if (!isFiniteNumber(radS) || firstX === undefined || lastX === undefined) return null;
    if (radS < firstX - ENDPOINT_TOLERANCE_RAD_S || radS > lastX + ENDPOINT_TOLERANCE_RAD_S) {
      return null;
    }
    const clamped = Math.min(Math.max(radS, firstX), lastX);

    if (xs.length === 1) return ys[0] ?? null;

    let low = 0;
    let high = xs.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      const middleX = xs[middle];
      if (middleX === undefined) return null;
      if (middleX <= clamped) low = middle;
      else high = middle;
    }

    const x0 = xs[low];
    const x1 = xs[high];
    const y0 = ys[low];
    const y1 = ys[high];
    const m0 = ms[low];
    const m1 = ms[high];
    if (x0 === undefined || x1 === undefined || y0 === undefined || y1 === undefined) {
      return null;
    }
    if (m0 === undefined || m1 === undefined) return null;
    return hermite(clamped, x0, x1, y0, y1, m0, m1);
  };

  return {
    torqueAt,
    powerAt: (radS: number) => {
      const torque = torqueAt(radS);
      if (torque === null) return null;
      return torque * radS;
    },
  };
}

export function evaluateTorqueCurve(curve: TorqueCurve, radS: number): number | null {
  return createCurveEvaluator(curve).torqueAt(radS);
}

export function evaluateCurvePower(curve: TorqueCurve, radS: number): number | null {
  return createCurveEvaluator(curve).powerAt(radS);
}

/**
 * Locate peak torque and peak power numerically on the PCHIP curve.
 * A coarse scan brackets each maximum; golden-section refinement improves the
 * reported RPM without inventing values between anchors.
 */
export function findCurvePeaks(curve: TorqueCurve): CurvePeaks | null {
  const first = curve.anchors[0];
  const last = curve.anchors[curve.anchors.length - 1];
  if (!first || !last || curve.anchors.length < 2 || last.radS <= first.radS) return null;

  const evaluator = createCurveEvaluator(curve);
  const samples = 512;
  const step = (last.radS - first.radS) / samples;

  let torqueIndex = 0;
  let powerIndex = 0;
  let bestTorque = -Infinity;
  let bestPower = -Infinity;
  const torqueValues: number[] = [];
  const powerValues: number[] = [];

  for (let index = 0; index <= samples; index += 1) {
    const x = first.radS + step * index;
    const torque = evaluator.torqueAt(x) ?? 0;
    const power = torque * x;
    torqueValues.push(torque);
    powerValues.push(power);
    if (torque > bestTorque) {
      bestTorque = torque;
      torqueIndex = index;
    }
    if (power > bestPower) {
      bestPower = power;
      powerIndex = index;
    }
  }

  const refine = (
    index: number,
    values: readonly number[],
  ): { x: number; y: number } => {
    const previous = values[index - 1] ?? values[index] ?? 0;
    const current = values[index] ?? 0;
    const next = values[index + 1] ?? values[index] ?? 0;
    const lower = first.radS + step * Math.max(0, index - 1);
    const upper = first.radS + step * Math.min(samples, index + 1);

    if (index === 0 || index === samples) {
      return { x: first.radS + step * index, y: current };
    }
    if (current >= previous && current >= next) {
      const result = goldenSectionMaximum((x) => evaluator.torqueAt(x) ?? 0, lower, upper);
      return { x: result.x, y: result.fx };
    }
    return { x: first.radS + step * index, y: current };
  };

  const torquePeak = refine(torqueIndex, torqueValues);
  const powerPeak = refine(powerIndex, powerValues);

  if (!Number.isFinite(torquePeak.y) || !Number.isFinite(powerPeak.y)) return null;

  return {
    peakTorqueNm: torquePeak.y,
    peakTorqueRadS: torquePeak.x,
    peakPowerW: powerPeak.y,
    peakPowerRadS: powerPeak.x,
  };
}

function mergeAnchors(anchors: CurveAnchor[]): CurveAnchor[] {
  const sorted = [...anchors].sort((a, b) => a.radS - b.radS);
  const merged: CurveAnchor[] = [];
  for (const anchor of sorted) {
    const previous = merged[merged.length - 1];
    if (previous && Math.abs(previous.radS - anchor.radS) <= DUPLICATE_TOLERANCE_RAD_S) {
      // Keep the higher torque at a coincident speed; the difference is
      // otherwise a nameplate-consistency diagnostic.
      if (anchor.torqueNm > previous.torqueNm) {
        merged[merged.length - 1] = { radS: previous.radS, torqueNm: anchor.torqueNm };
      }
      continue;
    }
    merged.push({ radS: anchor.radS, torqueNm: anchor.torqueNm });
  }
  return merged;
}

export function buildTorqueCurve(input: EngineCurveBuildInput): CurveBuildOutcome {
  const diagnostics: Diagnostic[] = [];

  const basic = [
    { field: "engine.idleRpm", value: input.idleRadS, label: "idle speed" },
    { field: "engine.redlineRpm", value: input.redlineRadS, label: "redline" },
    { field: "engine.peakTorqueNm", value: input.peakTorqueNm, label: "peak torque" },
    { field: "engine.peakTorqueRpm", value: input.peakTorqueRadS, label: "peak-torque speed" },
    { field: "engine.peakPowerKw", value: input.peakPowerW, label: "peak power" },
    { field: "engine.peakPowerRpm", value: input.peakPowerRadS, label: "peak-power speed" },
  ];

  for (const entry of basic) {
    if (!isFiniteNumber(entry.value)) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.NON_FINITE_VALUE,
          `The ${entry.label} must be finite.`,
          { field: entry.field },
        ),
      );
    }
  }
  if (hasErrors(diagnostics)) return { ok: false, curve: null, peaks: null, diagnostics };

  if (input.idleRadS <= 0 || input.redlineRadS <= input.idleRadS) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.IMPOSSIBLE_RPM_RANGE,
        "Redline must be greater than a positive idle speed.",
        {
          field: "engine.redlineRpm",
          suggestion: "Increase redline above idle (for example 6,500 rpm above 800 rpm).",
        },
      ),
    );
  }
  if (input.peakTorqueRadS < input.idleRadS || input.peakTorqueRadS > input.redlineRadS) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.INVALID_PEAK_RPM,
        "Peak-torque speed must lie between idle and redline.",
        { field: "engine.peakTorqueRpm" },
      ),
    );
  }
  if (input.peakPowerRadS < input.idleRadS || input.peakPowerRadS > input.redlineRadS) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.INVALID_PEAK_RPM,
        "Peak-power speed must lie between idle and redline.",
        { field: "engine.peakPowerRpm" },
      ),
    );
  }
  if (hasErrors(diagnostics)) return { ok: false, curve: null, peaks: null, diagnostics };

  let curve: TorqueCurve;

  if (input.anchors) {
    if (input.anchors.length < 4) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.TORQUE_CURVE_TOO_SHORT,
          `A measured torque curve needs at least 4 points; received ${input.anchors.length}.`,
          {
            field: "engine.torqueCurve",
            suggestion: "Provide at least idle, peak torque, peak power, and redline points.",
          },
        ),
      );
    }

    for (let index = 0; index < input.anchors.length; index += 1) {
      const anchor = input.anchors[index];
      if (!anchor || !isFiniteNumber(anchor.radS) || !isFiniteNumber(anchor.torqueNm)) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.NON_FINITE_VALUE,
            "Every torque-curve point needs finite speed and torque values.",
            { field: `engine.torqueCurve[${index}]` },
          ),
        );
        continue;
      }
      if (anchor.torqueNm < 0) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.NEGATIVE_TORQUE,
            `Torque at point ${index + 1} is negative (${anchor.torqueNm} N·m).`,
            {
              field: `engine.torqueCurve[${index}].torqueNm`,
              suggestion: "Enter measured crank torque at or above zero.",
            },
          ),
        );
      }
      if (anchor.radS < input.idleRadS || anchor.radS > input.redlineRadS) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.TORQUE_CURVE_OUT_OF_RANGE,
            `Point ${index + 1} lies outside idle–redline.`,
            { field: `engine.torqueCurve[${index}].rpm` },
          ),
        );
      }
      const previous = index > 0 ? input.anchors[index - 1] : undefined;
      if (previous && anchor.radS <= previous.radS) {
        diagnostics.push(
          errorDiagnostic(
            DiagnosticCodes.TORQUE_CURVE_UNSORTED,
            "Torque-curve speeds must be strictly increasing.",
            {
              field: `engine.torqueCurve[${index}].rpm`,
              suggestion: "Sort points by RPM and remove duplicates.",
            },
          ),
        );
      }
    }

    const first = input.anchors[0];
    const last = input.anchors[input.anchors.length - 1];
    if (first && Math.abs(first.radS - input.idleRadS) > ENDPOINT_TOLERANCE_RAD_S) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.TORQUE_CURVE_ENDPOINTS,
          "The torque curve must start at idle speed.",
          {
            field: "engine.torqueCurve",
            suggestion: `Add a point at the ${Math.round((input.idleRadS * 30) / Math.PI)} rpm idle speed.`,
          },
        ),
      );
    }
    if (last && Math.abs(last.radS - input.redlineRadS) > ENDPOINT_TOLERANCE_RAD_S) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.TORQUE_CURVE_ENDPOINTS,
          "The torque curve must end at redline.",
          {
            field: "engine.torqueCurve",
            suggestion: `Add a point at the ${Math.round((input.redlineRadS * 30) / Math.PI)} rpm redline.`,
          },
        ),
      );
    }

    if (hasErrors(diagnostics)) return { ok: false, curve: null, peaks: null, diagnostics };

    curve = { anchors: mergeAnchors([...input.anchors]), source: "USER" };
  } else {
    const impliedTorqueAtPeakPower = input.peakPowerW / input.peakPowerRadS;
    if (impliedTorqueAtPeakPower > input.peakTorqueNm * 1.02) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.NAMEPLATE_INCONSISTENT,
          `Peak power implies ${impliedTorqueAtPeakPower.toFixed(1)} N·m at the peak-power speed, which exceeds the stated peak torque of ${input.peakTorqueNm.toFixed(1)} N·m.`,
          {
            field: "engine.peakPowerKw",
            suggestion:
              "Reduce peak power, raise peak torque, or move the peak-power speed higher so the figures are physically consistent.",
          },
        ),
      );
      return { ok: false, curve: null, peaks: null, diagnostics };
    }

    const redlineTorque = Math.min(
      0.85 * impliedTorqueAtPeakPower,
      0.95 * (input.peakPowerW / input.redlineRadS),
    );

    const anchors = mergeAnchors([
      { radS: input.idleRadS, torqueNm: 0.55 * input.peakTorqueNm },
      { radS: input.peakTorqueRadS, torqueNm: input.peakTorqueNm },
      { radS: input.peakPowerRadS, torqueNm: impliedTorqueAtPeakPower },
      { radS: input.redlineRadS, torqueNm: Math.max(0, redlineTorque) },
    ]);

    if (anchors.length < 2) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.DERIVED_CURVE_REDUCED_ANCHORS,
          "The nameplate values do not leave enough distinct anchors to build a torque curve.",
          {
            field: "engine",
            suggestion: "Separate idle, peak torque, peak power, and redline speeds.",
          },
        ),
      );
      return { ok: false, curve: null, peaks: null, diagnostics };
    }

    if (anchors.length < 4) {
      diagnostics.push(
        warningDiagnostic(
          DiagnosticCodes.DERIVED_CURVE_REDUCED_ANCHORS,
          `Coincident speed values reduced the derived curve to ${anchors.length} anchors.`,
          {
            field: "engine.torqueCurve",
            suggestion: "Provide distinct peak-torque and peak-power speeds for a fuller curve.",
          },
        ),
      );
    }

    curve = { anchors, source: "DERIVED" };
  }

  const peaks = findCurvePeaks(curve);
  if (!peaks) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.ENGINE_CURVE_UNUSABLE,
        "The torque curve could not produce finite peak values.",
        { field: "engine.torqueCurve" },
      ),
    );
    return { ok: false, curve: null, peaks: null, diagnostics };
  }

  if (curve.source === "DERIVED" && peaks.peakPowerW > input.peakPowerW * 1.02) {
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.CURVE_POWER_EXCEEDS_NAMEPLATE,
        `The derived curve peaks at ${(peaks.peakPowerW / 1000).toFixed(1)} kW, above the stated ${(input.peakPowerW / 1000).toFixed(1)} kW.`,
        {
          field: "engine.peakPowerKw",
          suggestion:
            "Report the curve-derived peak or supply a measured curve; the nameplate value is not silently changed.",
        },
      ),
    );
  }

  if (curve.source === "USER") {
    if (relativeDifference(peaks.peakTorqueNm, input.peakTorqueNm) > 0.05) {
      diagnostics.push(
        warningDiagnostic(
          DiagnosticCodes.CURVE_DIFFERS_FROM_NAMEPLATE,
          `The measured curve peaks at ${peaks.peakTorqueNm.toFixed(1)} N·m, ${(
            relativeDifference(peaks.peakTorqueNm, input.peakTorqueNm) * 100
          ).toFixed(1)}% away from the stated ${input.peakTorqueNm.toFixed(1)} N·m.`,
          {
            field: "engine.torqueCurve",
            suggestion: "Results use the measured curve; update the nameplate values to match.",
          },
        ),
      );
    }
    if (relativeDifference(peaks.peakPowerW, input.peakPowerW) > 0.05) {
      diagnostics.push(
        warningDiagnostic(
          DiagnosticCodes.CURVE_DIFFERS_FROM_NAMEPLATE,
          `The measured curve peaks at ${(peaks.peakPowerW / 1000).toFixed(1)} kW, ${(
            relativeDifference(peaks.peakPowerW, input.peakPowerW) * 100
          ).toFixed(1)}% away from the stated ${(input.peakPowerW / 1000).toFixed(1)} kW.`,
          {
            field: "engine.torqueCurve",
            suggestion: "Results use the measured curve; update the nameplate values to match.",
          },
        ),
      );
    }
  }

  return { ok: true, curve, peaks, diagnostics };
}
