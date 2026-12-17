/**
 * Stable diagnostic codes, assumption registry, and constructors.
 *
 * Codes are part of the public contract (ADR-007): the UI may group and link
 * them but must not paraphrase their meaning into something stronger or weaker.
 */

export type DiagnosticSeverity = "info" | "warning" | "error";

export interface Diagnostic {
  /** Stable machine code, e.g. "NAMEPLATE_INCONSISTENT". */
  readonly code: string;
  readonly severity: DiagnosticSeverity;
  /** Dot path into the input, e.g. "engine.redlineRpm". */
  readonly field?: string;
  /** User-facing, specific message. */
  readonly message: string;
  /** Concrete next action for the user. */
  readonly suggestion?: string;
  /** Learn-topic anchor for a fuller explanation. */
  readonly docsAnchor?: string;
}

export interface Assumption {
  /** Stable machine code, e.g. "DERIVED_TORQUE_CURVE". */
  readonly code: string;
  /** Short user-facing summary. */
  readonly summary: string;
  /** Optional detail explaining the consequence. */
  readonly detail?: string;
}

/** Stable diagnostic codes. Extend, never rename, within a major version. */
export const DiagnosticCodes = {
  NON_FINITE_VALUE: "NON_FINITE_VALUE",
  REQUIRED_VALUE: "REQUIRED_VALUE",
  OUT_OF_RANGE: "OUT_OF_RANGE",
  IMPOSSIBLE_RPM_RANGE: "IMPOSSIBLE_RPM_RANGE",
  INVALID_PEAK_RPM: "INVALID_PEAK_RPM",
  NAMEPLATE_INCONSISTENT: "NAMEPLATE_INCONSISTENT",
  INVALID_GEAR_COUNT: "INVALID_GEAR_COUNT",
  INVALID_GEAR_RATIO: "INVALID_GEAR_RATIO",
  INVALID_FINAL_DRIVE: "INVALID_FINAL_DRIVE",
  INVALID_EFFICIENCY: "INVALID_EFFICIENCY",
  GEAR_RATIOS_NOT_DESCENDING: "GEAR_RATIOS_NOT_DESCENDING",
  POST_SHIFT_BELOW_IDLE: "POST_SHIFT_BELOW_IDLE",
  POST_SHIFT_ABOVE_REDLINE: "POST_SHIFT_ABOVE_REDLINE",
  TORQUE_CURVE_TOO_SHORT: "TORQUE_CURVE_TOO_SHORT",
  TORQUE_CURVE_UNSORTED: "TORQUE_CURVE_UNSORTED",
  TORQUE_CURVE_DUPLICATE: "TORQUE_CURVE_DUPLICATE",
  TORQUE_CURVE_OUT_OF_RANGE: "TORQUE_CURVE_OUT_OF_RANGE",
  TORQUE_CURVE_ENDPOINTS: "TORQUE_CURVE_ENDPOINTS",
  NEGATIVE_TORQUE: "NEGATIVE_TORQUE",
  CURVE_POWER_EXCEEDS_NAMEPLATE: "CURVE_POWER_EXCEEDS_NAMEPLATE",
  CURVE_DIFFERS_FROM_NAMEPLATE: "CURVE_DIFFERS_FROM_NAMEPLATE",
  DERIVED_CURVE_REDUCED_ANCHORS: "DERIVED_CURVE_REDUCED_ANCHORS",
  DRIVE_SHARE_ZERO: "DRIVE_SHARE_ZERO",
  CLUTCH_CAPACITY_BELOW_TORQUE: "CLUTCH_CAPACITY_BELOW_TORQUE",
  ENGINE_SPEED_OUT_OF_RANGE: "ENGINE_SPEED_OUT_OF_RANGE",
  GEAR_INFEASIBLE: "GEAR_INFEASIBLE",
  NO_FEASIBLE_GEAR: "NO_FEASIBLE_GEAR",
  GRADE_OUT_OF_ENVELOPE: "GRADE_OUT_OF_ENVELOPE",
  BRAKING_INSUFFICIENT_GRIP: "BRAKING_INSUFFICIENT_GRIP",
  NO_MOTION: "NO_MOTION",
  TRACTION_ITERATION_LIMIT: "TRACTION_ITERATION_LIMIT",
  TARGET_UNREACHABLE: "TARGET_UNREACHABLE",
  MAX_TIME_REACHED: "MAX_TIME_REACHED",
  MAX_DISTANCE_REACHED: "MAX_DISTANCE_REACHED",
  PLATEAU_REACHED: "PLATEAU_REACHED",
  VEHICLE_STOPPED: "VEHICLE_STOPPED",
  REV_LIMITED_TOP_SPEED: "REV_LIMITED_TOP_SPEED",
  TOP_SPEED_NO_EQUILIBRIUM: "TOP_SPEED_NO_EQUILIBRIUM",
  ACCELERATION_STEP_OUT_OF_RANGE: "ACCELERATION_STEP_OUT_OF_RANGE",
  INVALID_SIMULATION_CONFIG: "INVALID_SIMULATION_CONFIG",
  INVALID_SURFACE: "INVALID_SURFACE",
  INVALID_REACTION_TIME: "INVALID_REACTION_TIME",
  BRAKE_CAP_OUT_OF_RANGE: "BRAKE_CAP_OUT_OF_RANGE",
  GRADEABILITY_ENVELOPE: "GRADEABILITY_ENVELOPE",
  SPEED_ON_GRADE_UNREACHABLE: "SPEED_ON_GRADE_UNREACHABLE",
  ENGINE_CURVE_UNUSABLE: "ENGINE_CURVE_UNUSABLE",
} as const;

export type DiagnosticCode = (typeof DiagnosticCodes)[keyof typeof DiagnosticCodes];

type AssumptionEntry = {
  readonly summary: string;
  readonly detail?: string;
};

const ASSUMPTION_ENTRIES: Record<string, AssumptionEntry> = {
  RIGID_LONGITUDINAL_BODY: {
    summary: "The vehicle is a rigid longitudinal point mass.",
    detail: "Pitch, roll, heave, suspension compliance, and road curvature are not modelled.",
  },
  CONSTANT_ROLLING_RESISTANCE: {
    summary: "Rolling resistance is constant with speed.",
    detail: "Real Crr varies with speed, pressure, temperature, and tire construction.",
  },
  DERIVED_TORQUE_CURVE: {
    summary: "The torque curve is inferred from nameplate peaks, not measured.",
    detail: "Supply at least four measured torque points for higher fidelity.",
  },
  USER_TORQUE_CURVE: {
    summary: "The supplied torque curve is used directly.",
    detail: "Power is always derived from torque and engine speed.",
  },
  NO_TIRE_SLIP_CURVE: {
    summary: "The tire is represented by a peak-friction force cap.",
    detail: "There is no slip-ratio curve, combined slip, relaxation length, or wheelspin state.",
  },
  CONSTANT_TRANSMISSION_EFFICIENCY: {
    summary: "One constant efficiency applies from crank to driven wheel.",
    detail: "Efficiency does not vary with gear, load, speed, or temperature.",
  },
  STANDARD_AIR_DENSITY: {
    summary: "Air density is the standard 1.225 kg/m³ value.",
    detail: "Air density is a user input, not an altitude or weather model.",
  },
  CLUTCH_SLIP_LAUNCH: {
    summary: "Launch uses a clutch-slip phase at a held launch RPM.",
    detail: "Clutch thermal behaviour and slip energy are not modelled.",
  },
  IDLE_CLUTCH_PROTECTION: {
    summary: "Below idle in a locked gear, the clutch slips at idle speed.",
    detail:
      "This avoids an unphysical sub-idle torque lookup after an aggressive ratio step; slip energy is not modelled.",
  },
  IDEAL_SHIFT_TIME: {
    summary: "Each upshift removes drive force for a fixed shift time.",
    detail: "No torque ramp, clutch modulation, or shift-quality model is applied.",
  },
  BSFC_LOAD_CURVE_ASSUMED: {
    summary: "BSFC follows a documented smooth approximation of load and speed.",
    detail: "It is not a measured engine fuel map; Phase 12 calibration may revise it.",
  },
  REV_LIMITER_HARD_CUT: {
    summary: "Torque is cut at and above redline.",
    detail: "The limiter is a hard cut, not a fuel-cut oscillation model.",
  },
  NO_ENGINE_BRAKING: {
    summary: "Engine braking torque is not modelled during acceleration.",
    detail: "During a shift, drive force is zero and resistances decelerate the vehicle.",
  },
  FULL_THROTTLE: {
    summary: "Acceleration assumes full throttle with no driver modulation.",
    detail: "No pedal ramp, launch control, or traction-control intervention is modelled.",
  },
  CONSTANT_GRADE: {
    summary: "Grade is constant for the whole run.",
    detail: "Crests, dips, camber, and curvature are not modelled.",
  },
  NO_WIND: {
    summary: "Aerodynamic drag assumes still air.",
    detail: "Headwind, tailwind, and yaw effects are not modelled.",
  },
  STEADY_STATE_TORQUE: {
    summary: "Torque is available instantly at the requested engine speed.",
    detail: "Turbo lag, boost build, and transient torque response are not modelled.",
  },
  NO_THERMAL_DERATE: {
    summary: "No thermal or altitude derating is applied.",
    detail: "Air density is an explicit input; coolant and intake temperatures are ignored.",
  },
  CONSTANT_DECELERATION: {
    summary: "Braking deceleration is constant after the reaction phase.",
    detail: "Brake-force distribution, suspension load transfer, and ABS cycling are not modelled.",
  },
  NO_ABS_OR_FADE: {
    summary: "ABS, EBD, and brake fade are excluded.",
    detail: "Available grip is the only longitudinal deceleration limit unless a brake cap is set.",
  },
  OPTIMAL_FUEL_GEAR: {
    summary: "Automatic fuel gear selection chooses the feasible gear with the lowest flow.",
    detail: "It is an engineering strategy, not a homologated shift schedule.",
  },
  FUEL_CUT_ON_OVERUN: {
    summary: "Fuel is cut during negative wheel-power demand above 1,200 rpm.",
    detail: "A simple overrun cut is assumed; transient fuelling is not modelled.",
  },
  NO_COLD_START: {
    summary: "No cold-start enrichment or warm-up phase is modelled.",
    detail: "Results represent a warm, steady operating condition.",
  },
  CO2_FACTOR_ASSUMED: {
    summary: "CO₂ uses a documented fuel carbon factor.",
    detail: "It is an editable engineering assumption, not a lifecycle analysis.",
  },
  NO_DRIVELINE_DYNAMICS: {
    summary: "Driveline wind-up, backlash, and shock loads are excluded.",
    detail: "Torque is transmitted without compliance or inertia beyond the modelled terms.",
  },
  RIGID_TIRE_SPEED_RELATION: {
    summary: "Tire radius fixes the wheel-speed relationship.",
    detail: "Longitudinal slip does not change the rolling radius in this model.",
  },
  NO_ACCESSORY_DUTY_CYCLE: {
    summary: "Accessory load is a constant explicit input.",
    detail: "Air-conditioning and electrical duty cycles are not dynamically modelled.",
  },
  TRACTION_FORCE_CAP: {
    summary: "Traction is a peak-friction cap on drive force.",
    detail: "The model cannot predict wheelspin dynamics or a friction-circle shape.",
  },
  NO_LAUNCH_CONTROL: {
    summary: "No launch-control or traction-control strategy is modelled.",
    detail: "Clutch capacity and surface friction bound the launch force.",
  },
  REFERENCE_BASELINE: {
    summary: "This vehicle is a MOTTRIX reference baseline, not manufacturer data.",
    detail: "Values are engineering approximations chosen to exercise the models.",
  },
};

export function assumptionByCode(code: string): Assumption {
  const entry = ASSUMPTION_ENTRIES[code];
  if (!entry) return { code, summary: code };
  return { code, summary: entry.summary, detail: entry.detail };
}

export function assumptions(...codes: readonly string[]): Assumption[] {
  return codes.map(assumptionByCode);
}

export function createDiagnostic(
  code: string,
  severity: DiagnosticSeverity,
  message: string,
  options: {
    field?: string;
    suggestion?: string;
    docsAnchor?: string;
  } = {},
): Diagnostic {
  return {
    code,
    severity,
    message,
    ...(options.field ? { field: options.field } : {}),
    ...(options.suggestion ? { suggestion: options.suggestion } : {}),
    ...(options.docsAnchor ? { docsAnchor: options.docsAnchor } : {}),
  };
}

export function errorDiagnostic(
  code: string,
  message: string,
  options?: { field?: string; suggestion?: string; docsAnchor?: string },
): Diagnostic {
  return createDiagnostic(code, "error", message, options);
}

export function warningDiagnostic(
  code: string,
  message: string,
  options?: { field?: string; suggestion?: string; docsAnchor?: string },
): Diagnostic {
  return createDiagnostic(code, "warning", message, options);
}

export function infoDiagnostic(
  code: string,
  message: string,
  options?: { field?: string; suggestion?: string; docsAnchor?: string },
): Diagnostic {
  return createDiagnostic(code, "info", message, options);
}

export function hasErrors(diagnostics: readonly Diagnostic[]): boolean {
  return diagnostics.some((entry) => entry.severity === "error");
}

export function filterBySeverity(
  diagnostics: readonly Diagnostic[],
  severity: DiagnosticSeverity,
): Diagnostic[] {
  return diagnostics.filter((entry) => entry.severity === severity);
}

export function dedupeDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  const seen = new Set<string>();
  const result: Diagnostic[] = [];
  for (const entry of diagnostics) {
    const key = `${entry.code}|${entry.severity}|${entry.field ?? ""}|${entry.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(entry);
  }
  return result;
}
