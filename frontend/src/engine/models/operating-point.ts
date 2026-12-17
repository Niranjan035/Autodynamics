/**
 * Shared engine operating-point evaluation.
 *
 * Every solver that needs "engine speed, torque and wheel state at this road
 * speed and gear" uses this module so gearbox, fuel, road and acceleration
 * cannot drift apart.
 */

import { RAD_S_TO_RPM } from "../core/constants";
import { isFiniteNumber } from "../core/numerics";
import type { TorqueCurve, TorqueCurveEvaluator } from "./engine-curve";
import { createCurveEvaluator } from "./engine-curve";
import type { NormalizedVehicle } from "./vehicle";

const REDLINE_EPSILON_RAD_S = 1e-9;

export interface EngineOperatingPoint {
  /** 1-based gear number. */
  readonly gear: number;
  /** 0-based ratio index. */
  readonly gearIndex: number;
  readonly ratio: number;
  readonly overallRatio: number;
  readonly speedMps: number;
  readonly engineRadS: number;
  readonly engineRpm: number;
  /** Interpolated curve torque before the rev limiter. */
  readonly rawTorqueNm: number;
  /** Torque actually available to the driveline; zero at/above redline. */
  readonly availableTorqueNm: number;
  /** Raw curve power at this engine speed (W). */
  readonly rawPowerW: number;
  readonly atOrAboveRedline: boolean;
  readonly belowIdle: boolean;
}

export function createVehicleCurveEvaluator(vehicle: NormalizedVehicle): TorqueCurveEvaluator {
  const curve: TorqueCurve = {
    anchors: vehicle.engine.curve,
    source: vehicle.engine.curveSource,
  };
  return createCurveEvaluator(curve);
}

export function engineTorqueAt(vehicle: NormalizedVehicle, engineRadS: number): number | null {
  return createVehicleCurveEvaluator(vehicle).torqueAt(engineRadS);
}

export function gearOverallRatio(vehicle: NormalizedVehicle, gear: number): number | null {
  if (!Number.isInteger(gear) || gear < 1 || gear > vehicle.transmission.ratios.length) {
    return null;
  }
  const ratio = vehicle.transmission.ratios[gear - 1];
  if (!isFiniteNumber(ratio) || ratio <= 0) return null;
  return ratio * vehicle.transmission.finalDrive;
}

/** Engine speed for a road speed in a given 1-based gear. */
export function engineSpeedAtVehicleSpeed(
  vehicle: NormalizedVehicle,
  gear: number,
  speedMps: number,
): number | null {
  const overallRatio = gearOverallRatio(vehicle, gear);
  if (overallRatio === null || !isFiniteNumber(speedMps) || speedMps < 0) return null;
  return (speedMps / vehicle.wheels.rollingRadiusM) * overallRatio;
}

/** Road speed for an engine speed in a given 1-based gear. */
export function vehicleSpeedAtEngineSpeed(
  vehicle: NormalizedVehicle,
  gear: number,
  engineRadS: number,
): number | null {
  const overallRatio = gearOverallRatio(vehicle, gear);
  if (overallRatio === null || !isFiniteNumber(engineRadS) || engineRadS < 0) return null;
  return (engineRadS * vehicle.wheels.rollingRadiusM) / overallRatio;
}

/**
 * Resolve the complete operating point at a road speed. Returns null when the
 * speed is outside the gear's curve domain or the gear does not exist.
 * Use `availableTorqueNm` — not `rawTorqueNm` — for a propulsive demand.
 */
export function engineOperatingPointAt(
  vehicle: NormalizedVehicle,
  gear: number,
  speedMps: number,
): EngineOperatingPoint | null {
  const overallRatio = gearOverallRatio(vehicle, gear);
  if (overallRatio === null) return null;
  if (!isFiniteNumber(speedMps) || speedMps < 0) return null;

  const engineRadS = (speedMps / vehicle.wheels.rollingRadiusM) * overallRatio;
  const rawTorqueNm = engineTorqueAt(vehicle, engineRadS);
  if (rawTorqueNm === null) return null;

  const atOrAboveRedline = engineRadS >= vehicle.engine.redlineRadS - REDLINE_EPSILON_RAD_S;
  const availableTorqueNm = atOrAboveRedline ? 0 : rawTorqueNm;

  return {
    gear,
    gearIndex: gear - 1,
    ratio: vehicle.transmission.ratios[gear - 1] ?? 0,
    overallRatio,
    speedMps,
    engineRadS,
    engineRpm: engineRadS * RAD_S_TO_RPM,
    rawTorqueNm,
    availableTorqueNm,
    rawPowerW: rawTorqueNm * engineRadS,
    atOrAboveRedline,
    belowIdle: engineRadS < vehicle.engine.idleRadS,
  };
}

/** Engine-limited tractive force for an operating point (N). */
export function engineForceN(
  vehicle: NormalizedVehicle,
  point: EngineOperatingPoint,
  torqueNm: number,
): number {
  return (
    (torqueNm * point.overallRatio * vehicle.transmission.efficiency) /
    vehicle.wheels.rollingRadiusM
  );
}

/** Engine speed in rpm for a road speed and gear, or null when infeasible. */
export function engineRpmAtVehicleSpeed(
  vehicle: NormalizedVehicle,
  gear: number,
  speedMps: number,
): number | null {
  const engineRadS = engineSpeedAtVehicleSpeed(vehicle, gear, speedMps);
  return engineRadS === null ? null : engineRadS * RAD_S_TO_RPM;
}
