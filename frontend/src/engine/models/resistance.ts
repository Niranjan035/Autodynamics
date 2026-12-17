/**
 * Road-load resistance model.
 *
 * Equations (docs/engineering/vehicle-models.md §3):
 *   F_drag  = 0.5 · ρ · Cd · A · v²
 *   F_roll  = Crr · m · g · cosθ
 *   F_grade = m · g · sinθ
 *   F_total = F_drag + F_roll + F_grade
 *
 * Grade is positive uphill. Rolling resistance is a magnitude and is applied
 * only while the vehicle is moving; at rest the contact patch is not rolling.
 */

import { STANDARD_GRAVITY_MPS2 } from "../core/constants";
import type { NormalizedVehicle } from "./vehicle";

export interface ResistanceBreakdown {
  readonly speedMps: number;
  readonly gradeRad: number;
  readonly dragN: number;
  readonly rollingN: number;
  readonly gradeN: number;
  readonly totalN: number;
  /** Signed mechanical power demanded by the resistances at this speed (W). */
  readonly powerRequiredW: number;
}

export function aeroDragForceN(
  speedMps: number,
  airDensityKgM3: number,
  dragCoefficient: number,
  frontalAreaM2: number,
): number {
  return 0.5 * airDensityKgM3 * dragCoefficient * frontalAreaM2 * speedMps * speedMps;
}

export function rollingResistanceForceN(
  massKg: number,
  rollingResistanceCoefficient: number,
  gradeRad: number,
): number {
  return (
    rollingResistanceCoefficient * massKg * STANDARD_GRAVITY_MPS2 * Math.cos(gradeRad)
  );
}

export function gradeResistanceForceN(massKg: number, gradeRad: number): number {
  return massKg * STANDARD_GRAVITY_MPS2 * Math.sin(gradeRad);
}

/**
 * Full resistance breakdown for a normalized vehicle. The returned total is the
 * force the powertrain must overcome to hold the speed; it can be negative on a
 * steep downhill.
 */
export function resistanceBreakdown(
  vehicle: NormalizedVehicle,
  speedMps: number,
  gradeRad: number,
): ResistanceBreakdown {
  const dragN = aeroDragForceN(
    speedMps,
    vehicle.aero.airDensityKgM3,
    vehicle.aero.dragCoefficient,
    vehicle.aero.frontalAreaM2,
  );
  const rollingN =
    speedMps > 0
      ? rollingResistanceForceN(
          vehicle.massKg,
          vehicle.tires.rollingResistanceCoefficient,
          gradeRad,
        )
      : 0;
  const gradeN = gradeResistanceForceN(vehicle.massKg, gradeRad);
  const totalN = dragN + rollingN + gradeN;
  return {
    speedMps,
    gradeRad,
    dragN,
    rollingN,
    gradeN,
    totalN,
    powerRequiredW: totalN * speedMps,
  };
}

export function totalResistanceN(
  vehicle: NormalizedVehicle,
  speedMps: number,
  gradeRad: number,
): number {
  return resistanceBreakdown(vehicle, speedMps, gradeRad).totalN;
}

/** Steady-state wheel power required to hold a speed on a grade (W). */
export function wheelPowerRequiredW(
  vehicle: NormalizedVehicle,
  speedMps: number,
  gradeRad: number,
): number {
  return resistanceBreakdown(vehicle, speedMps, gradeRad).powerRequiredW;
}

/**
 * Available static normal load on the driven axle before longitudinal load
 * transfer. AWD is treated as the total vehicle normal load.
 */
export function staticDrivenAxleLoadN(
  vehicle: NormalizedVehicle,
  gradeRad: number,
): number {
  const normalLoad = vehicle.massKg * STANDARD_GRAVITY_MPS2 * Math.cos(gradeRad);
  return vehicle.drivetrain === "AWD" ? normalLoad : normalLoad * vehicle.dynamics.driveAxleShare;
}

/** Surface friction cap at the driven axle for a given normal load (N). */
export function tractionForceCapN(surfaceMu: number, normalLoadN: number): number {
  return surfaceMu * Math.max(normalLoadN, 0);
}
