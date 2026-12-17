/**
 * Powertrain and gearbox relations.
 *
 *   i_total(g) = i_g(g) · i_f
 *   T_w        = T_e · i_total · η_t
 *   F_trac     = T_w / r
 *   ω_e        = (v / r) · i_total
 *   v          = ω_e · r / i_total
 *
 * Custom order note: this module reports a full gear table in one call so
 * charts, tables and solvers cannot diverge. All ratios are 1-based in public
 * APIs; array indices remain 0-based internally.
 */

import {
  KMH_PER_MPS,
  RAD_S_TO_RPM,
} from "../core/constants";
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
import type { NormalizedVehicle, SimulationInvocation } from "./vehicle";
import { validateNormalizedVehicle } from "./vehicle";
import {
  engineForceN,
  engineOperatingPointAt,
  gearOverallRatio,
  vehicleSpeedAtEngineSpeed,
} from "./operating-point";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type GearSelectionStrategy = "PERFORMANCE" | "ECONOMY";

export interface GearSelectionOptions {
  /** Minimum engine speed in rpm for an economy selection. */
  readonly minRpm?: number;
}

export interface GearSelection {
  readonly gear: number;
  readonly ratio: number;
  readonly overallRatio: number;
  readonly engineRadS: number;
  readonly engineRpm: number;
  readonly maxTorqueNm: number;
  readonly wheelForceN: number;
  readonly strategy: GearSelectionStrategy;
}

export interface GearSummary {
  readonly gear: number;
  readonly ratio: number;
  readonly overallRatio: number;
  readonly wheelTorqueAtPeakTorqueNm: number;
  readonly wheelForceAtPeakTorqueN: number;
  readonly speedAtIdleMps: number;
  readonly speedAtIdleKph: number;
  readonly speedAtRedlineMps: number;
  readonly speedAtRedlineKph: number;
  /** Engine speed at 100 km/h, or null when outside idle–redline. */
  readonly engineRpmAt100Kph: number | null;
  /** Engine speed after an upshift at redline from this gear, or null in top. */
  readonly postShiftEngineRpm: number | null;
}

export interface GearboxAnalysis {
  readonly gears: readonly GearSummary[];
  readonly gearCount: number;
  readonly topGear: number;
  readonly topSpeedAtRedlineMps: number;
  readonly topSpeedAtRedlineKph: number;
  readonly wheelTorqueAtPeakTorqueTopGearNm: number;
}

export interface GearboxAnalysisOptions {
  /** Reserved for future strategies; currently no optional behaviour. */
  readonly strategy?: GearSelectionStrategy;
}

const GEARBOX_UNITS: readonly UnitDescriptor[] = [
  ...SI_UNITS,
  { quantity: "gears.ratio", unit: "—" },
  { quantity: "gears.overallRatio", unit: "—" },
  { quantity: "gears.wheelTorqueAtPeakTorqueNm", unit: "N·m" },
  { quantity: "gears.wheelForceAtPeakTorqueN", unit: "N" },
  { quantity: "gears.speedAtIdleKph", unit: "km/h" },
  { quantity: "gears.speedAtRedlineKph", unit: "km/h" },
  { quantity: "gears.engineRpmAt100Kph", unit: "rpm" },
  { quantity: "topSpeedAtRedlineKph", unit: "km/h" },
];

/* ------------------------------------------------------------------ */
/* Basic relations                                                     */
/* ------------------------------------------------------------------ */

export function overallRatioForGear(vehicle: NormalizedVehicle, gear: number): number | null {
  return gearOverallRatio(vehicle, gear);
}

export function wheelTorqueNm(
  engineTorqueNm: number,
  overallRatio: number,
  efficiency: number,
): number {
  return engineTorqueNm * overallRatio * efficiency;
}

export function wheelForceN(
  engineTorqueNm: number,
  overallRatio: number,
  efficiency: number,
  rollingRadiusM: number,
): number {
  return wheelTorqueNm(engineTorqueNm, overallRatio, efficiency) / rollingRadiusM;
}

export function engineRadSForSpeed(
  vehicle: NormalizedVehicle,
  gear: number,
  speedMps: number,
): number | null {
  const overallRatio = gearOverallRatio(vehicle, gear);
  if (overallRatio === null) return null;
  return (speedMps / vehicle.wheels.rollingRadiusM) * overallRatio;
}

export function speedMpsForEngineRadS(
  vehicle: NormalizedVehicle,
  gear: number,
  engineRadS: number,
): number | null {
  return vehicleSpeedAtEngineSpeed(vehicle, gear, engineRadS);
}

export function speedAtRedlineMps(vehicle: NormalizedVehicle, gear: number): number | null {
  return vehicleSpeedAtEngineSpeed(vehicle, gear, vehicle.engine.redlineRadS);
}

export function speedAtIdleMps(vehicle: NormalizedVehicle, gear: number): number | null {
  return vehicleSpeedAtEngineSpeed(vehicle, gear, vehicle.engine.idleRadS);
}

export function gearCount(vehicle: NormalizedVehicle): number {
  return vehicle.transmission.ratios.length;
}

/* ------------------------------------------------------------------ */
/* Automatic selection                                                 */
/* ------------------------------------------------------------------ */

/**
 * Select a feasible gear at a road speed.
 *
 * - PERFORMANCE: highest available engine-limited wheel force.
 * - ECONOMY: lowest engine speed above `minRpm`, i.e. the highest usable gear.
 *
 * A gear is feasible only when the engine is inside idle–redline and the torque
 * curve resolves. The function does not silently choose an infeasible gear.
 */
export function selectGearAtSpeed(
  vehicle: NormalizedVehicle,
  speedMps: number,
  strategy: GearSelectionStrategy,
  options: GearSelectionOptions = {},
): GearSelection | null {
  const minimumRpm = options.minRpm ?? vehicle.engine.idleRadS * RAD_S_TO_RPM;
  let best: GearSelection | null = null;

  for (let gear = 1; gear <= gearCount(vehicle); gear += 1) {
    const point = engineOperatingPointAt(vehicle, gear, speedMps);
    if (!point) continue;
    if (point.belowIdle || point.atOrAboveRedline) continue;
    if (point.engineRpm < minimumRpm - 1e-9) continue;

    const force = engineForceN(vehicle, point, point.availableTorqueNm);
    const candidate: GearSelection = {
      gear,
      ratio: point.ratio,
      overallRatio: point.overallRatio,
      engineRadS: point.engineRadS,
      engineRpm: point.engineRpm,
      maxTorqueNm: point.availableTorqueNm,
      wheelForceN: force,
      strategy,
    };

    if (!best) {
      best = candidate;
      continue;
    }

    if (strategy === "PERFORMANCE") {
      if (force > best.wheelForceN + 1e-9) best = candidate;
    } else if (
      candidate.engineRpm < best.engineRpm - 1e-9 ||
      (Math.abs(candidate.engineRpm - best.engineRpm) <= 1e-9 &&
        force > best.wheelForceN + 1e-9)
    ) {
      best = candidate;
    }
  }

  return best;
}

/* ------------------------------------------------------------------ */
/* Gearbox analysis (public module)                                    */
/* ------------------------------------------------------------------ */

function buildGearSummary(vehicle: NormalizedVehicle, gear: number): GearSummary | null {
  const ratio = vehicle.transmission.ratios[gear - 1];
  const overallRatio = gearOverallRatio(vehicle, gear);
  if (ratio === undefined || overallRatio === null) return null;

  const idleSpeed = speedAtIdleMps(vehicle, gear);
  const redlineSpeed = speedAtRedlineMps(vehicle, gear);
  if (idleSpeed === null || redlineSpeed === null) return null;

  const pointAt100 = engineOperatingPointAt(vehicle, gear, 100 / KMH_PER_MPS);
  const nextRatio = vehicle.transmission.ratios[gear] ?? null;
  const postShiftEngineRpm =
    nextRatio === null
      ? null
      : (vehicle.engine.redlineRadS * nextRatio * RAD_S_TO_RPM) / ratio;

  const wheelTorqueAtPeakTorque =
    vehicle.engine.peakTorqueNm * overallRatio * vehicle.transmission.efficiency;

  return {
    gear,
    ratio,
    overallRatio,
    wheelTorqueAtPeakTorqueNm: wheelTorqueAtPeakTorque,
    wheelForceAtPeakTorqueN: wheelTorqueAtPeakTorque / vehicle.wheels.rollingRadiusM,
    speedAtIdleMps: idleSpeed,
    speedAtIdleKph: idleSpeed * KMH_PER_MPS,
    speedAtRedlineMps: redlineSpeed,
    speedAtRedlineKph: redlineSpeed * KMH_PER_MPS,
    engineRpmAt100Kph:
      pointAt100 && !pointAt100.belowIdle && !pointAt100.atOrAboveRedline
        ? pointAt100.engineRpm
        : null,
    postShiftEngineRpm,
  };
}

export function analyzeGearbox(
  vehicle: NormalizedVehicle,
  context: SimulationContext,
  options: GearboxAnalysisOptions = {},
): EngineResult<GearboxAnalysis, SimulationInvocation<GearboxAnalysisOptions>> {
  const diagnostics: Diagnostic[] = [
    ...validateNormalizedVehicle(vehicle),
  ];

  if (options.strategy !== undefined && options.strategy !== "PERFORMANCE" && options.strategy !== "ECONOMY") {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.INVALID_SIMULATION_CONFIG,
        `Unknown gearbox strategy "${String(options.strategy)}".`,
        { field: "options.strategy", suggestion: "Use PERFORMANCE or ECONOMY." },
      ),
    );
  }

  const invocation: SimulationInvocation<GearboxAnalysisOptions> = { vehicle, options };
  const assumptionList = assumptions(
    vehicle.engine.curveSource === "DERIVED" ? "DERIVED_TORQUE_CURVE" : "USER_TORQUE_CURVE",
    "CONSTANT_TRANSMISSION_EFFICIENCY",
    "RIGID_TIRE_SPEED_RELATION",
    "STEADY_STATE_TORQUE",
    "REV_LIMITER_HARD_CUT",
  );

  if (hasErrors(diagnostics)) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "GEARBOX",
      inputs: invocation,
      assumptions: assumptionList,
      diagnostics: dedupeDiagnostics(diagnostics),
      units: GEARBOX_UNITS,
    });
    return engineFailure(meta);
  }

  const gears: GearSummary[] = [];
  for (let gear = 1; gear <= gearCount(vehicle); gear += 1) {
    const summary = buildGearSummary(vehicle, gear);
    if (!summary) {
      diagnostics.push(
        errorDiagnostic(
          DiagnosticCodes.GEAR_INFEASIBLE,
          `Gear ${gear} could not be resolved from the normalized ratios.`,
          { field: `transmission.ratios[${gear - 1}]` },
        ),
      );
      continue;
    }
    gears.push(summary);
  }

  if (hasErrors(diagnostics) || gears.length === 0) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "GEARBOX",
      inputs: invocation,
      assumptions: assumptionList,
      diagnostics: dedupeDiagnostics(diagnostics),
      units: GEARBOX_UNITS,
    });
    return engineFailure(meta);
  }

  const top = gears[gears.length - 1];
  if (!top) {
    const meta = buildMeta({
      simulationId: context.simulationId,
      model: "GEARBOX",
      inputs: invocation,
      assumptions: assumptionList,
      diagnostics: dedupeDiagnostics([
        ...diagnostics,
        errorDiagnostic(DiagnosticCodes.GEAR_INFEASIBLE, "No gear summary could be produced."),
      ]),
      units: GEARBOX_UNITS,
    });
    return engineFailure(meta);
  }

  const result: GearboxAnalysis = {
    gears,
    gearCount: gears.length,
    topGear: top.gear,
    topSpeedAtRedlineMps: top.speedAtRedlineMps,
    topSpeedAtRedlineKph: top.speedAtRedlineKph,
    wheelTorqueAtPeakTorqueTopGearNm: top.wheelTorqueAtPeakTorqueNm,
  };

  const meta = buildMeta({
    simulationId: context.simulationId,
    model: "GEARBOX",
    inputs: invocation,
    assumptions: assumptionList,
    diagnostics: dedupeDiagnostics(diagnostics),
    units: GEARBOX_UNITS,
  });

  return engineSuccess(result, meta);
}
