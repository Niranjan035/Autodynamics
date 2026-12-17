/**
 * Field-range and cross-field validation primitives.
 *
 * Hard limits block a result. Typical limits warn and leave the configuration
 * inspectable. No function here clamps, defaults, or repairs a value.
 */

import type { Diagnostic } from "./diagnostics";
import { DiagnosticCodes, errorDiagnostic, warningDiagnostic } from "./diagnostics";
import { isFiniteNumber } from "./numerics";

export interface FieldLimit {
  readonly label: string;
  readonly unit: string;
  readonly min: number;
  readonly max: number;
  readonly typicalMin?: number;
  readonly typicalMax?: number;
}

/** Initial engineering limits from docs/engineering/vehicle-models.md §11. */
export const VEHICLE_LIMITS = {
  massKg: {
    label: "Test mass",
    unit: "kg",
    min: 50,
    max: 10_000,
    typicalMin: 300,
    typicalMax: 4_000,
  },
  peakPowerKw: {
    label: "Peak power",
    unit: "kW",
    min: 1,
    max: 2_000,
    typicalMin: 20,
    typicalMax: 1_500,
  },
  peakTorqueNm: {
    label: "Peak torque",
    unit: "N·m",
    min: 10,
    max: 3_000,
    typicalMin: 50,
    typicalMax: 1_500,
  },
  idleRpm: {
    label: "Idle speed",
    unit: "rpm",
    min: 400,
    max: 2_000,
    typicalMin: 600,
    typicalMax: 1_200,
  },
  redlineRpm: {
    label: "Redline",
    unit: "rpm",
    min: 2_000,
    max: 20_000,
    typicalMin: 4_000,
    typicalMax: 9_000,
  },
  gearRatio: {
    label: "Gear ratio",
    unit: "—",
    min: 0.2,
    max: 8,
    typicalMin: 0.5,
    typicalMax: 5,
  },
  finalDrive: {
    label: "Final drive ratio",
    unit: "—",
    min: 0.5,
    max: 8,
    typicalMin: 2,
    typicalMax: 4.5,
  },
  transmissionEfficiency: {
    label: "Transmission efficiency",
    unit: "—",
    min: 0.3,
    max: 1,
    typicalMin: 0.75,
    typicalMax: 0.98,
  },
  shiftTimeMs: {
    label: "Shift time",
    unit: "ms",
    min: 0,
    max: 2_000,
    typicalMin: 50,
    typicalMax: 500,
  },
  rollingRadiusM: {
    label: "Rolling radius",
    unit: "m",
    min: 0.15,
    max: 0.65,
    typicalMin: 0.25,
    typicalMax: 0.45,
  },
  wheelInertiaKgm2: {
    label: "Wheel/axle inertia",
    unit: "kg·m²",
    min: 0,
    max: 20,
    typicalMin: 1,
    typicalMax: 8,
  },
  dragCoefficient: {
    label: "Drag coefficient",
    unit: "—",
    min: 0.05,
    max: 2,
    typicalMin: 0.15,
    typicalMax: 1.2,
  },
  frontalAreaM2: {
    label: "Frontal area",
    unit: "m²",
    min: 0.3,
    max: 10,
    typicalMin: 0.8,
    typicalMax: 5,
  },
  airDensityKgM3: {
    label: "Air density",
    unit: "kg/m³",
    min: 0.5,
    max: 1.6,
    typicalMin: 1,
    typicalMax: 1.3,
  },
  rollingResistanceCoefficient: {
    label: "Rolling-resistance coefficient",
    unit: "—",
    min: 0.002,
    max: 0.1,
    typicalMin: 0.005,
    typicalMax: 0.03,
  },
  longitudinalMu: {
    label: "Longitudinal friction coefficient",
    unit: "—",
    min: 0.05,
    max: 1.5,
    typicalMin: 0.1,
    typicalMax: 1.2,
  },
  tankCapacityL: {
    label: "Fuel tank capacity",
    unit: "L",
    min: 5,
    max: 200,
    typicalMin: 20,
    typicalMax: 120,
  },
  fuelDensityKgPerL: {
    label: "Fuel density",
    unit: "kg/L",
    min: 0.65,
    max: 0.9,
    typicalMin: 0.7,
    typicalMax: 0.85,
  },
  bsfcMinGPerKwh: {
    label: "Minimum BSFC",
    unit: "g/kWh",
    min: 150,
    max: 600,
    typicalMin: 200,
    typicalMax: 400,
  },
  idleFuelLph: {
    label: "Idle fuel flow",
    unit: "L/h",
    min: 0,
    max: 5,
    typicalMin: 0.3,
    typicalMax: 1.5,
  },
  co2KgPerL: {
    label: "CO₂ factor",
    unit: "kg/L",
    min: 0,
    max: 5,
    typicalMin: 1,
    typicalMax: 3,
  },
  wheelbaseM: {
    label: "Wheelbase",
    unit: "m",
    min: 1.5,
    max: 5,
    typicalMin: 2.2,
    typicalMax: 3.4,
  },
  cgHeightM: {
    label: "Centre-of-gravity height",
    unit: "m",
    min: 0.2,
    max: 1.2,
    typicalMin: 0.35,
    typicalMax: 0.75,
  },
  driveAxleShare: {
    label: "Driven-axle static load share",
    unit: "—",
    min: 0,
    max: 1,
    typicalMin: 0.4,
    typicalMax: 0.7,
  },
  engineInertiaKgm2: {
    label: "Engine rotating inertia",
    unit: "kg·m²",
    min: 0,
    max: 2,
    typicalMin: 0.1,
    typicalMax: 0.4,
  },
  clutchCapacityNm: {
    label: "Clutch capacity",
    unit: "N·m",
    min: 10,
    max: 5_000,
    typicalMin: 100,
    typicalMax: 2_000,
  },
  gradePct: {
    label: "Grade",
    unit: "%",
    min: -60,
    max: 60,
    typicalMin: -20,
    typicalMax: 20,
  },
  reactionTimeS: {
    label: "Reaction time",
    unit: "s",
    min: 0,
    max: 3,
    typicalMin: 0.3,
    typicalMax: 2,
  },
  brakeDecelCapMps2: {
    label: "Brake-system deceleration cap",
    unit: "m/s²",
    min: 0,
    max: 20,
    typicalMin: 4,
    typicalMax: 12,
  },
  integrationStepS: {
    label: "Integration step",
    unit: "s",
    min: 0.001,
    max: 0.05,
    typicalMin: 0.005,
    typicalMax: 0.01,
  },
  maxTimeS: {
    label: "Maximum run time",
    unit: "s",
    min: 1,
    max: 600,
    typicalMin: 20,
    typicalMax: 180,
  },
  maxDistanceM: {
    label: "Maximum run distance",
    unit: "m",
    min: 10,
    max: 100_000,
    typicalMin: 1_000,
    typicalMax: 40_000,
  },
  accessoryLoadKw: {
    label: "Accessory load",
    unit: "kW",
    min: 0,
    max: 30,
    typicalMin: 0,
    typicalMax: 8,
  },
  fuelPricePerL: {
    label: "Fuel price",
    unit: "currency/L",
    min: 0,
    max: 100,
    typicalMin: 0.5,
    typicalMax: 5,
  },
  journeyDistanceKm: {
    label: "Journey distance",
    unit: "km",
    min: 0.001,
    max: 100_000,
    typicalMin: 1,
    typicalMax: 2_000,
  },
  gradeabilitySpeedKph: {
    label: "Evaluation speed",
    unit: "km/h",
    min: 1,
    max: 400,
    typicalMin: 10,
    typicalMax: 250,
  },
} as const satisfies Record<string, FieldLimit>;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate a numeric field. Returns true only when the value is finite and
 * inside the hard range. Typical-range violations append warnings.
 */
export function checkNumber(
  diagnostics: Diagnostic[],
  field: string,
  limit: FieldLimit,
  value: unknown,
): boolean {
  if (!isFiniteNumber(value)) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.NON_FINITE_VALUE,
        `${limit.label} must be a finite number.`,
        {
          field,
          suggestion: `Enter a numeric value between ${limit.min} and ${limit.max} ${limit.unit}.`,
        },
      ),
    );
    return false;
  }

  if (value < limit.min || value > limit.max) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.OUT_OF_RANGE,
        `${limit.label} must be between ${limit.min} and ${limit.max} ${limit.unit}; received ${value}.`,
        {
          field,
          suggestion: `Enter a value inside the supported range ${limit.min}–${limit.max} ${limit.unit}.`,
        },
      ),
    );
    return false;
  }

  if (
    (limit.typicalMin !== undefined && value < limit.typicalMin) ||
    (limit.typicalMax !== undefined && value > limit.typicalMax)
  ) {
    const typical = `typical range ${limit.typicalMin ?? "—"}–${limit.typicalMax ?? "—"} ${limit.unit}`;
    diagnostics.push(
      warningDiagnostic(
        DiagnosticCodes.OUT_OF_RANGE,
        `${limit.label} (${value} ${limit.unit}) is outside the ${typical}.`,
        {
          field,
          suggestion: "Confirm the value is intentional; the model remains valid inside the hard range.",
        },
      ),
    );
  }

  return true;
}

export function checkRequiredString(
  diagnostics: Diagnostic[],
  field: string,
  label: string,
  value: unknown,
): boolean {
  if (typeof value !== "string" || value.trim().length === 0) {
    diagnostics.push(
      errorDiagnostic(DiagnosticCodes.REQUIRED_VALUE, `${label} is required.`, {
        field,
        suggestion: `Provide a non-empty ${label.toLowerCase()}.`,
      }),
    );
    return false;
  }
  return true;
}

export function checkArrayLength(
  diagnostics: Diagnostic[],
  field: string,
  label: string,
  value: unknown,
  minimum: number,
  maximum: number,
): value is readonly unknown[] {
  if (!Array.isArray(value)) {
    diagnostics.push(
      errorDiagnostic(DiagnosticCodes.REQUIRED_VALUE, `${label} must be an array.`, {
        field,
      }),
    );
    return false;
  }
  if (value.length < minimum || value.length > maximum) {
    diagnostics.push(
      errorDiagnostic(
        DiagnosticCodes.OUT_OF_RANGE,
        `${label} must contain between ${minimum} and ${maximum} entries; received ${value.length}.`,
        {
          field,
          suggestion: `Provide ${minimum}–${maximum} ${label.toLowerCase()}.`,
        },
      ),
    );
    return false;
  }
  return true;
}
