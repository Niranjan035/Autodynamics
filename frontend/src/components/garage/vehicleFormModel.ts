/**
 * Vehicle form state, unit conversion, parsing, and validation mapping.
 *
 * The form stores values as display-unit strings so users can type decimals
 * naturally. It converts to SI only when building the canonical `VehicleInput`
 * and validates with the engine's own `validateVehicleConfig`.
 */

import {
  createVehicleConfig,
  validateVehicleConfig,
  type Diagnostic,
  type Drivetrain,
  type FuelType,
  type VehicleConfig,
  type VehicleValidationReport,
} from "../../engine";
import type { UnitSystem, VehicleInput } from "../../services/repositories/types";

/* ------------------------------------------------------------------ */
/* Conversions                                                         */
/* ------------------------------------------------------------------ */

const LB_PER_KG = 2.2046226218;
const HP_PER_KW = 1.3410220896;
const LBF_FT_PER_NM = 0.7375621493;
const FT_PER_M = 3.280839895;
const FT2_PER_M2 = 10.763910417;
const GAL_PER_L = 0.2641720524;
const LB_FT2_PER_KG_M2 = 23.730360404;

function factor(unitSystem: UnitSystem, metricToImperial: number): number {
  return unitSystem === "imperial" ? metricToImperial : 1;
}

function formatNumber(value: number, maximumDecimals = 6): string {
  if (!Number.isFinite(value)) return "";
  const rounded = Number(value.toFixed(maximumDecimals));
  return String(rounded);
}

function parseNumber(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === "") return Number.NaN;
  return Number(trimmed.replace(",", "."));
}

/* ------------------------------------------------------------------ */
/* Form value shape                                                    */
/* ------------------------------------------------------------------ */

let rowSequence = 0;
function rowKey(): string {
  rowSequence += 1;
  return `row-${rowSequence}`;
}

export interface GearRatioRow {
  key: string;
  value: string;
}

export interface TorqueCurveRow {
  key: string;
  rpm: string;
  torqueNm: string;
}

export interface VehicleFormValues {
  name: string;
  manufacturer: string;
  model: string;
  drivetrain: Drivetrain;
  massKg: string;
  engine: {
    idleRpm: string;
    redlineRpm: string;
    peakPowerKw: string;
    peakPowerRpm: string;
    peakTorqueNm: string;
    peakTorqueRpm: string;
  };
  transmission: {
    gearRatios: GearRatioRow[];
    finalDrive: string;
    efficiency: string;
    shiftTimeMs: string;
  };
  wheels: {
    rollingRadiusM: string;
    wheelInertiaKgm2: string;
  };
  aero: {
    dragCoefficient: string;
    frontalAreaM2: string;
    airDensityKgM3: string;
  };
  tires: {
    rollingResistanceCoefficient: string;
    longitudinalMu: string;
  };
  fuel: {
    type: FuelType;
    densityKgPerL: string;
    tankCapacityL: string;
    bsfcMinGPerKwh: string;
    idleFuelLph: string;
    co2KgPerL: string;
  };
  dynamics: {
    wheelbaseM: string;
    cgHeightM: string;
    driveAxleShare: string;
    engineInertiaKgm2: string;
    launchRpm: string;
    clutchCapacityNm: string;
  };
  torqueCurveEnabled: boolean;
  torqueCurve: TorqueCurveRow[];
}

export interface FieldUnit {
  label: string;
  unit: string;
  hint: string;
}

export function fieldUnit(
  unitSystem: UnitSystem,
  metric: { label: string; unit: string; hint: string },
  imperial: { unit: string; hint: string },
): FieldUnit {
  return {
    label: metric.label,
    hint: unitSystem === "imperial" ? imperial.hint : metric.hint,
    unit: unitSystem === "imperial" ? imperial.unit : metric.unit,
  };
}

/* ------------------------------------------------------------------ */
/* Draft creation                                                      */
/* ------------------------------------------------------------------ */

/** A coherent engineering draft; not a claim about any real vehicle. */
export function blankVehicleDraft(): VehicleConfig {
  return createVehicleConfig({
    id: "draft",
    name: "",
    manufacturer: "",
    model: "",
    drivetrain: "RWD",
    massKg: 1_400,
    engine: {
      idleRpm: 800,
      redlineRpm: 6_500,
      peakPowerKw: 150,
      peakPowerRpm: 6_000,
      peakTorqueNm: 300,
      peakTorqueRpm: 3_000,
    },
    transmission: {
      gearRatios: [3.3, 2.05, 1.45, 1.1, 0.88, 0.72],
      finalDrive: 3.7,
      efficiency: 0.92,
      shiftTimeMs: 250,
    },
    wheels: { rollingRadiusM: 0.33, wheelInertiaKgm2: 3.4 },
    aero: { dragCoefficient: 0.31, frontalAreaM2: 2.1 },
    tires: { rollingResistanceCoefficient: 0.011, longitudinalMu: 0.95 },
    fuel: { type: "petrol", tankCapacityL: 55 },
    dynamics: {
      wheelbaseM: 2.7,
      cgHeightM: 0.55,
      driveAxleShare: 0.52,
      engineInertiaKgm2: 0.2,
      launchRpm: 2_800,
      clutchCapacityNm: 390,
    },
  });
}

/* ------------------------------------------------------------------ */
/* Vehicle ↔ form                                                      */
/* ------------------------------------------------------------------ */

export function valuesFromVehicle(
  vehicle: VehicleConfig | VehicleInput,
  unitSystem: UnitSystem,
): VehicleFormValues {
  const mass = factor(unitSystem, LB_PER_KG);
  const power = factor(unitSystem, HP_PER_KW);
  const torque = factor(unitSystem, LBF_FT_PER_NM);
  const length = factor(unitSystem, FT_PER_M);
  const area = factor(unitSystem, FT2_PER_M2);
  const volume = factor(unitSystem, GAL_PER_L);
  const inertia = factor(unitSystem, LB_FT2_PER_KG_M2);

  const ratios = vehicle.transmission.gearRatios.map((ratio) => ({
    key: rowKey(),
    value: formatNumber(ratio),
  }));
  const torqueCurve = (vehicle.engine.torqueCurve ?? []).map((point) => ({
    key: rowKey(),
    rpm: formatNumber(point.rpm),
    torqueNm: formatNumber(point.torqueNm * torque),
  }));

  return {
    name: vehicle.name,
    manufacturer: vehicle.manufacturer,
    model: vehicle.model,
    drivetrain: vehicle.drivetrain,
    massKg: formatNumber(vehicle.massKg * mass),
    engine: {
      idleRpm: formatNumber(vehicle.engine.idleRpm),
      redlineRpm: formatNumber(vehicle.engine.redlineRpm),
      peakPowerKw: formatNumber(vehicle.engine.peakPowerKw * power),
      peakPowerRpm: formatNumber(vehicle.engine.peakPowerRpm),
      peakTorqueNm: formatNumber(vehicle.engine.peakTorqueNm * torque),
      peakTorqueRpm: formatNumber(vehicle.engine.peakTorqueRpm),
    },
    transmission: {
      gearRatios: ratios.length > 0 ? ratios : [{ key: rowKey(), value: "" }],
      finalDrive: formatNumber(vehicle.transmission.finalDrive),
      efficiency: formatNumber(vehicle.transmission.efficiency),
      shiftTimeMs: formatNumber(vehicle.transmission.shiftTimeMs),
    },
    wheels: {
      rollingRadiusM: formatNumber(vehicle.wheels.rollingRadiusM * length),
      wheelInertiaKgm2: formatNumber(vehicle.wheels.wheelInertiaKgm2 * inertia),
    },
    aero: {
      dragCoefficient: formatNumber(vehicle.aero.dragCoefficient),
      frontalAreaM2: formatNumber(vehicle.aero.frontalAreaM2 * area),
      airDensityKgM3: formatNumber(vehicle.aero.airDensityKgM3),
    },
    tires: {
      rollingResistanceCoefficient: formatNumber(vehicle.tires.rollingResistanceCoefficient),
      longitudinalMu: formatNumber(vehicle.tires.longitudinalMu),
    },
    fuel: {
      type: vehicle.fuel.type,
      densityKgPerL: formatNumber(vehicle.fuel.densityKgPerL),
      tankCapacityL: formatNumber(vehicle.fuel.tankCapacityL * volume),
      bsfcMinGPerKwh: formatNumber(vehicle.fuel.bsfcMinGPerKwh),
      idleFuelLph: formatNumber(vehicle.fuel.idleFuelLph),
      co2KgPerL: formatNumber(vehicle.fuel.co2KgPerL),
    },
    dynamics: {
      wheelbaseM: formatNumber(vehicle.dynamics.wheelbaseM * length),
      cgHeightM: formatNumber(vehicle.dynamics.cgHeightM * length),
      driveAxleShare: formatNumber(vehicle.dynamics.driveAxleShare),
      engineInertiaKgm2: formatNumber(vehicle.dynamics.engineInertiaKgm2 * inertia),
      launchRpm: formatNumber(vehicle.dynamics.launchRpm),
      clutchCapacityNm: formatNumber(vehicle.dynamics.clutchCapacityNm * torque),
    },
    torqueCurveEnabled: torqueCurve.length > 0,
    torqueCurve,
  };
}

/* ------------------------------------------------------------------ */
/* Parsing and validation                                              */
/* ------------------------------------------------------------------ */

export interface ParsedVehicle {
  input: VehicleInput | null;
  parseErrors: Record<string, string>;
  report: VehicleValidationReport | null;
}

interface ParseContext {
  unitSystem: UnitSystem;
  errors: Record<string, string>;
}

function numberField(
  raw: string,
  path: string,
  context: ParseContext,
  metricToImperial = 1,
): number {
  const value = parseNumber(raw);
  if (Number.isNaN(value)) {
    context.errors[path] = raw.trim() === "" ? "Enter a value." : "Enter a valid number.";
    return Number.NaN;
  }
  return context.unitSystem === "imperial" ? value / metricToImperial : value;
}

export function parseVehicleForm(values: VehicleFormValues, unitSystem: UnitSystem): ParsedVehicle {
  const context: ParseContext = { unitSystem, errors: {} };
  const mass = factor(unitSystem, LB_PER_KG);
  const power = factor(unitSystem, HP_PER_KW);
  const torque = factor(unitSystem, LBF_FT_PER_NM);
  const length = factor(unitSystem, FT_PER_M);
  const area = factor(unitSystem, FT2_PER_M2);
  const volume = factor(unitSystem, GAL_PER_L);
  const inertia = factor(unitSystem, LB_FT2_PER_KG_M2);

  const gearRatios = values.transmission.gearRatios.map((row, index) =>
    numberField(row.value, `transmission.gearRatios.${index}`, context),
  );

  const torqueCurve = values.torqueCurveEnabled
    ? values.torqueCurve.map((row, index) => ({
        rpm: numberField(row.rpm, `engine.torqueCurve.${index}.rpm`, context),
        torqueNm: numberField(row.torqueNm, `engine.torqueCurve.${index}.torqueNm`, context, torque),
      }))
    : [];

  const input: VehicleInput = {
    name: values.name.trim(),
    manufacturer: values.manufacturer.trim(),
    model: values.model.trim(),
    drivetrain: values.drivetrain,
    massKg: numberField(values.massKg, "massKg", context, mass),
    engine: {
      idleRpm: numberField(values.engine.idleRpm, "engine.idleRpm", context),
      redlineRpm: numberField(values.engine.redlineRpm, "engine.redlineRpm", context),
      peakPowerKw: numberField(values.engine.peakPowerKw, "engine.peakPowerKw", context, power),
      peakPowerRpm: numberField(values.engine.peakPowerRpm, "engine.peakPowerRpm", context),
      peakTorqueNm: numberField(values.engine.peakTorqueNm, "engine.peakTorqueNm", context, torque),
      peakTorqueRpm: numberField(values.engine.peakTorqueRpm, "engine.peakTorqueRpm", context),
      ...(torqueCurve.length > 0 ? { torqueCurve } : {}),
    },
    transmission: {
      gearRatios,
      finalDrive: numberField(values.transmission.finalDrive, "transmission.finalDrive", context),
      efficiency: numberField(values.transmission.efficiency, "transmission.efficiency", context),
      shiftTimeMs: numberField(values.transmission.shiftTimeMs, "transmission.shiftTimeMs", context),
    },
    wheels: {
      rollingRadiusM: numberField(
        values.wheels.rollingRadiusM,
        "wheels.rollingRadiusM",
        context,
        length,
      ),
      wheelInertiaKgm2: numberField(
        values.wheels.wheelInertiaKgm2,
        "wheels.wheelInertiaKgm2",
        context,
        inertia,
      ),
    },
    aero: {
      dragCoefficient: numberField(values.aero.dragCoefficient, "aero.dragCoefficient", context),
      frontalAreaM2: numberField(values.aero.frontalAreaM2, "aero.frontalAreaM2", context, area),
      airDensityKgM3: numberField(
        values.aero.airDensityKgM3,
        "aero.airDensityKgM3",
        context,
      ),
    },
    tires: {
      rollingResistanceCoefficient: numberField(
        values.tires.rollingResistanceCoefficient,
        "tires.rollingResistanceCoefficient",
        context,
      ),
      longitudinalMu: numberField(values.tires.longitudinalMu, "tires.longitudinalMu", context),
    },
    fuel: {
      type: values.fuel.type,
      densityKgPerL: numberField(values.fuel.densityKgPerL, "fuel.densityKgPerL", context),
      tankCapacityL: numberField(
        values.fuel.tankCapacityL,
        "fuel.tankCapacityL",
        context,
        volume,
      ),
      bsfcMinGPerKwh: numberField(values.fuel.bsfcMinGPerKwh, "fuel.bsfcMinGPerKwh", context),
      idleFuelLph: numberField(values.fuel.idleFuelLph, "fuel.idleFuelLph", context),
      co2KgPerL: numberField(values.fuel.co2KgPerL, "fuel.co2KgPerL", context),
    },
    dynamics: {
      wheelbaseM: numberField(values.dynamics.wheelbaseM, "dynamics.wheelbaseM", context, length),
      cgHeightM: numberField(values.dynamics.cgHeightM, "dynamics.cgHeightM", context, length),
      driveAxleShare: numberField(
        values.dynamics.driveAxleShare,
        "dynamics.driveAxleShare",
        context,
      ),
      engineInertiaKgm2: numberField(
        values.dynamics.engineInertiaKgm2,
        "dynamics.engineInertiaKgm2",
        context,
        inertia,
      ),
      launchRpm: numberField(values.dynamics.launchRpm, "dynamics.launchRpm", context),
      clutchCapacityNm: numberField(
        values.dynamics.clutchCapacityNm,
        "dynamics.clutchCapacityNm",
        context,
        torque,
      ),
    },
  };

  if (Object.keys(context.errors).length > 0) {
    return { input: null, parseErrors: context.errors, report: null };
  }

  const report = validateVehicleConfig({ ...input, id: "draft" });
  return { input, parseErrors: {}, report };
}

export function mapDiagnostics(
  diagnostics: readonly Diagnostic[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity !== "error") continue;
    const path = normalizeField(diagnostic.field);
    if (!errors[path]) errors[path] = diagnostic.message;
  }
  return errors;
}

/** Collapse curve/array paths to the form controls that own them. */
export function normalizeField(field: string | undefined): string {
  if (!field) return "form";
  if (
    field === "engine.curve" ||
    field.startsWith("engine.curve[") ||
    field === "engine.torqueCurve"
  ) {
    return "engine.torqueCurve";
  }
  if (field === "transmission.ratios") return "transmission.gearRatios";
  if (field.startsWith("transmission.ratios[")) return "transmission.gearRatios";
  return field;
}

/* ------------------------------------------------------------------ */
/* Field metadata                                                      */
/* ------------------------------------------------------------------ */

export interface FieldMeta {
  path: string;
  label: string;
  unit?: string;
  hint?: string;
}

const METRIC_ONLY = (label: string, unit: string, hint: string): FieldUnit => ({
  label,
  unit,
  hint,
});

export function fieldMeta(unitSystem: UnitSystem): Record<string, FieldMeta> {
  const u = (
    metric: { label: string; unit: string; hint: string },
    imperial: { unit: string; hint: string },
  ) => fieldUnit(unitSystem, metric, imperial);

  return {
    name: { path: "name", label: "Vehicle name", hint: "Shown throughout the workspace." },
    manufacturer: { path: "manufacturer", label: "Manufacturer" },
    model: { path: "model", label: "Model" },
    drivetrain: {
      path: "drivetrain",
      label: "Drivetrain",
      hint: "Sets which axle carries drive force and the default drive-axle load share.",
    },
    massKg: {
      path: "massKg",
      ...u(
        { label: "Test mass", unit: "kg", hint: "Mass used by every longitudinal solver." },
        { unit: "lb", hint: "Converted to kilograms for the engine." },
      ),
    },
    "engine.idleRpm": {
      path: "engine.idleRpm",
      ...METRIC_ONLY("Idle speed", "rpm", "Lower bound of the usable engine speed range."),
    },
    "engine.redlineRpm": {
      path: "engine.redlineRpm",
      ...METRIC_ONLY("Redline", "rpm", "Upper bound; the solver treats it as a hard cut."),
    },
    "engine.peakPowerKw": {
      path: "engine.peakPowerKw",
      ...u(
        { label: "Peak power", unit: "kW", hint: "Nameplate power at its stated engine speed." },
        { unit: "hp", hint: "Converted to kilowatts for the engine." },
      ),
    },
    "engine.peakPowerRpm": {
      path: "engine.peakPowerRpm",
      ...METRIC_ONLY("Peak-power speed", "rpm", "Must sit strictly between idle and redline."),
    },
    "engine.peakTorqueNm": {
      path: "engine.peakTorqueNm",
      ...u(
        { label: "Peak torque", unit: "N·m", hint: "Nameplate crank torque at its stated speed." },
        { unit: "lbf·ft", hint: "Converted to newton-metres for the engine." },
      ),
    },
    "engine.peakTorqueRpm": {
      path: "engine.peakTorqueRpm",
      ...METRIC_ONLY("Peak-torque speed", "rpm", "Must sit strictly between idle and redline."),
    },
    "transmission.gearRatios": {
      path: "transmission.gearRatios",
      ...METRIC_ONLY("Gear ratios", "—", "First gear first; each ratio must descend."),
    },
    "transmission.finalDrive": {
      path: "transmission.finalDrive",
      ...METRIC_ONLY("Final drive", "—", "Multiplies every gear ratio."),
    },
    "transmission.efficiency": {
      path: "transmission.efficiency",
      ...METRIC_ONLY("Efficiency", "0–1", "Lumped crank-to-wheel efficiency."),
    },
    "transmission.shiftTimeMs": {
      path: "transmission.shiftTimeMs",
      ...METRIC_ONLY("Shift time", "ms", "Fixed interruption during an upshift."),
    },
    "wheels.rollingRadiusM": {
      path: "wheels.rollingRadiusM",
      ...u(
        { label: "Rolling radius", unit: "m", hint: "Loaded tire radius, not the wheel rim." },
        { unit: "ft", hint: "Converted to metres for the engine." },
      ),
    },
    "wheels.wheelInertiaKgm2": {
      path: "wheels.wheelInertiaKgm2",
      ...u(
        { label: "Wheel inertia", unit: "kg·m²", hint: "Per wheel; multiplied by the wheel count." },
        { unit: "lb·ft²", hint: "Converted to SI for the engine." },
      ),
    },
    "aero.dragCoefficient": {
      path: "aero.dragCoefficient",
      ...METRIC_ONLY("Drag coefficient", "Cd", "Dimensionless; no units."),
    },
    "aero.frontalAreaM2": {
      path: "aero.frontalAreaM2",
      ...u(
        { label: "Frontal area", unit: "m²", hint: "Reference area for aerodynamic drag." },
        { unit: "ft²", hint: "Converted to square metres for the engine." },
      ),
    },
    "aero.airDensityKgM3": {
      path: "aero.airDensityKgM3",
      ...METRIC_ONLY("Air density", "kg/m³", "1.225 is the standard sea-level value."),
    },
    "tires.rollingResistanceCoefficient": {
      path: "tires.rollingResistanceCoefficient",
      ...METRIC_ONLY("Rolling resistance", "Crr", "Constant with speed in this model."),
    },
    "tires.longitudinalMu": {
      path: "tires.longitudinalMu",
      ...METRIC_ONLY("Longitudinal grip", "μ", "Peak friction used for traction and braking."),
    },
    "fuel.type": {
      path: "fuel.type",
      ...METRIC_ONLY("Fuel type", "—", "Selects default density, BSFC, idle flow, and CO₂."),
    },
    "fuel.densityKgPerL": {
      path: "fuel.densityKgPerL",
      ...METRIC_ONLY("Density", "kg/L", "Used to convert mass flow to volume flow."),
    },
    "fuel.tankCapacityL": {
      path: "fuel.tankCapacityL",
      ...u(
        { label: "Tank capacity", unit: "L", hint: "Used for the estimated range." },
        { unit: "US gal", hint: "Converted to litres for the engine." },
      ),
    },
    "fuel.bsfcMinGPerKwh": {
      path: "fuel.bsfcMinGPerKwh",
      ...METRIC_ONLY("Minimum BSFC", "g/kWh", "Best brake-specific fuel consumption."),
    },
    "fuel.idleFuelLph": {
      path: "fuel.idleFuelLph",
      ...METRIC_ONLY("Idle fuel flow", "L/h", "Flow while stationary at idle."),
    },
    "fuel.co2KgPerL": {
      path: "fuel.co2KgPerL",
      ...METRIC_ONLY("CO₂ factor", "kg/L", "Mass of CO₂ per litre burned."),
    },
    "dynamics.wheelbaseM": {
      path: "dynamics.wheelbaseM",
      ...u(
        { label: "Wheelbase", unit: "m", hint: "Used for load transfer." },
        { unit: "ft", hint: "Converted to metres for the engine." },
      ),
    },
    "dynamics.cgHeightM": {
      path: "dynamics.cgHeightM",
      ...u(
        { label: "Centre-of-gravity height", unit: "m", hint: "Drives longitudinal load transfer." },
        { unit: "ft", hint: "Converted to metres for the engine." },
      ),
    },
    "dynamics.driveAxleShare": {
      path: "dynamics.driveAxleShare",
      ...METRIC_ONLY("Static drive-axle share", "0–1", "Share of weight on the driven axle at rest."),
    },
    "dynamics.engineInertiaKgm2": {
      path: "dynamics.engineInertiaKgm2",
      ...u(
        { label: "Engine inertia", unit: "kg·m²", hint: "Rotational inertia reflected through the driveline." },
        { unit: "lb·ft²", hint: "Converted to SI for the engine." },
      ),
    },
    "dynamics.launchRpm": {
      path: "dynamics.launchRpm",
      ...METRIC_ONLY("Launch speed", "rpm", "Engine speed held during the clutch-slip launch."),
    },
    "dynamics.clutchCapacityNm": {
      path: "dynamics.clutchCapacityNm",
      ...u(
        { label: "Clutch capacity", unit: "N·m", hint: "Caps torque during launch slip." },
        { unit: "lbf·ft", hint: "Converted to newton-metres for the engine." },
      ),
    },
  };
}
