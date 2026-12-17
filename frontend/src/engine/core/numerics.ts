/**
 * Small, dependency-free numerical helpers used by the solvers.
 * No randomness, clocks, or platform-dependent behaviour.
 */

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function clamp(value: number, minimum: number, maximum: number): number {
  if (value < minimum) return minimum;
  if (value > maximum) return maximum;
  return value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function nearlyEqual(a: number, b: number, tolerance = 1e-9): boolean {
  return Math.abs(a - b) <= tolerance;
}

export interface BisectionOptions {
  readonly maxIterations?: number;
  /** Absolute tolerance on the bracket width. */
  readonly tolerance?: number;
  readonly target?: number;
}

export interface BisectionResult {
  readonly root: number | null;
  readonly fRoot: number | null;
  readonly iterations: number;
  readonly converged: boolean;
}

/**
 * Bisection root finder. Returns `root: null` when the initial bracket does not
 * contain a sign change; callers decide whether that is an error or an envelope.
 */
export function bisect(
  f: (x: number) => number,
  lower: number,
  upper: number,
  options: BisectionOptions = {},
): BisectionResult {
  const maxIterations = options.maxIterations ?? 100;
  const tolerance = options.tolerance ?? 1e-9;
  const target = options.target ?? 0;

  if (!isFiniteNumber(lower) || !isFiniteNumber(upper) || lower >= upper) {
    return { root: null, fRoot: null, iterations: 0, converged: false };
  }

  let fLower = f(lower) - target;
  const fUpper = f(upper) - target;

  if (!isFiniteNumber(fLower) || !isFiniteNumber(fUpper)) {
    return { root: null, fRoot: null, iterations: 0, converged: false };
  }
  if (Math.abs(fLower) <= tolerance) {
    return { root: lower, fRoot: fLower, iterations: 0, converged: true };
  }
  if (Math.abs(fUpper) <= tolerance) {
    return { root: upper, fRoot: fUpper, iterations: 0, converged: true };
  }
  if (fLower * fUpper > 0) {
    return { root: null, fRoot: null, iterations: 0, converged: false };
  }

  let a = lower;
  let b = upper;
  let root = (a + b) / 2;
  let fRoot = f(root) - target;
  let iterations = 0;

  for (let index = 0; index < maxIterations; index += 1) {
    iterations = index + 1;
    root = (a + b) / 2;
    fRoot = f(root) - target;

    if (!isFiniteNumber(fRoot)) {
      return { root: null, fRoot: null, iterations, converged: false };
    }
    if (Math.abs(fRoot) <= tolerance || b - a <= tolerance) {
      return { root, fRoot, iterations, converged: true };
    }

    if (fLower * fRoot <= 0) {
      b = root;
    } else {
      a = root;
      fLower = fRoot;
    }
  }

  return { root, fRoot, iterations, converged: false };
}

export interface GoldenSectionResult {
  readonly x: number;
  readonly fx: number;
  readonly iterations: number;
  readonly converged: boolean;
}

/** Maximize a unimodal function on [lower, upper]. */
export function goldenSectionMaximum(
  f: (x: number) => number,
  lower: number,
  upper: number,
  options: { maxIterations?: number; tolerance?: number } = {},
): GoldenSectionResult {
  const maxIterations = options.maxIterations ?? 80;
  const tolerance = options.tolerance ?? 1e-8;
  const phi = (Math.sqrt(5) - 1) / 2;
  const invPhi = 1 - phi;

  let a = lower;
  let b = upper;
  let c = a + invPhi * (b - a);
  let d = a + phi * (b - a);
  let fc = f(c);
  let fd = f(d);
  let iterations = 0;

  while (b - a > tolerance && iterations < maxIterations) {
    iterations += 1;
    if (fc > fd) {
      b = d;
      d = c;
      fd = fc;
      c = a + invPhi * (b - a);
      fc = f(c);
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + phi * (b - a);
      fd = f(d);
    }
  }

  const x = fc > fd ? c : d;
  return { x, fx: fc > fd ? fc : fd, iterations, converged: b - a <= tolerance };
}

export interface KinematicState {
  readonly vMps: number;
  readonly xM: number;
}

/**
 * Fourth-order Runge–Kutta for x' = v, v' = a(v).
 * The caller keeps gear, phase, and other discrete state fixed for the step.
 */
export function rk4Kinematics(
  vMps: number,
  dtS: number,
  accelerationAt: (speedMps: number) => number,
): KinematicState {
  const a1 = accelerationAt(vMps);
  const v2 = vMps + 0.5 * dtS * a1;
  const a2 = accelerationAt(v2);
  const v3 = vMps + 0.5 * dtS * a2;
  const a3 = accelerationAt(v3);
  const v4 = vMps + dtS * a3;
  const a4 = accelerationAt(v4);

  const nextV = vMps + (dtS / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
  const nextX = vMps * dtS + (dtS * dtS / 6) * (a1 + a2 + a3);

  return { vMps: nextV, xM: nextX };
}

/** Linear interpolation of a value between two samples. */
export function interpolateAtFraction(
  start: number,
  end: number,
  fraction: number,
): number {
  return start + (end - start) * fraction;
}

/** Fraction of a monotonic change at which a target is crossed. */
export function crossingFraction(start: number, end: number, target: number): number | null {
  if (!isFiniteNumber(start) || !isFiniteNumber(end) || !isFiniteNumber(target)) return null;
  if (start === end) return null;
  const fraction = (target - start) / (end - start);
  if (fraction < 0 || fraction > 1) return null;
  return fraction;
}
