/**
 * Module parameter schemas, defaults, parsing, and engine invocation.
 *
 * Parameters stay as strings/booleans in the UI. Parsing happens once, before
 * the canonical engine is called, so malformed input never reaches a solver.
 */

import {
  analyzeGearbox,
  normalizeVehicle,
  runAcceleration,
  runBraking,
  runEngineCurve,
  runFuel,
  runRoad,
  type AccelerationOptions,
  type BrakingOptions,
  type Diagnostic,
  type EngineResult,
  type FuelOptions,
  type GearboxAnalysisOptions,
  type NormalizedVehicle,
  type RoadOptions,
  type VehicleConfig,
} from "../engine";
import type { ModuleKey } from "../content/modules";

export type ParamValue = string | boolean;
export type ModuleParams = Record<string, ParamValue>;

export interface ParamSpec {
  key: string;
  label: string;
  unit?: string;
  hint: string;
  kind: "number" | "text" | "select" | "checkbox";
  placeholder?: string;
  options?: readonly { value: string; label: string }[];
}

export const MODULE_PARAMS: Record<ModuleKey, readonly ParamSpec[]> = {
  engine: [
    {
      key: "sampleCount",
      label: "Curve samples",
      unit: "points",
      hint: "Samples between idle and redline, inclusive. More points smooth the chart but do not add information.",
      kind: "number",
    },
  ],
  gearbox: [
    {
      key: "strategy",
      label: "Gear-selection strategy",
      hint: "Used when a downstream module asks the gearbox to pick a gear.",
      kind: "select",
      options: [
        { value: "PERFORMANCE", label: "Performance (highest wheel force)" },
        { value: "ECONOMY", label: "Economy (lowest usable engine speed)" },
      ],
    },
  ],
  acceleration: [
    {
      key: "gradePct",
      label: "Road grade",
      unit: "%",
      hint: "Uphill positive. The hard engine envelope is ±60 %.",
      kind: "number",
    },
    {
      key: "surfaceMu",
      label: "Surface grip",
      unit: "μ",
      hint: "Leave blank to use the vehicle's configured longitudinal grip.",
      kind: "number",
    },
    {
      key: "launchRpm",
      label: "Launch speed",
      unit: "rpm",
      hint: "Leave blank to use the vehicle's configured launch speed.",
      kind: "number",
      placeholder: "Vehicle default",
    },
    {
      key: "shiftTimeS",
      label: "Shift time",
      unit: "s",
      hint: "Leave blank to use the vehicle's configured shift time.",
      kind: "number",
      placeholder: "Vehicle default",
    },
    {
      key: "quality",
      label: "Integration quality",
      hint: "Precise uses a smaller RK4 step and takes longer to compute.",
      kind: "select",
      options: [
        { value: "standard", label: "Standard" },
        { value: "precise", label: "Precise" },
      ],
    },
    {
      key: "targetSpeedsKph",
      label: "Extra target speeds",
      unit: "km/h",
      hint: "Comma-separated. Standard 0–60 km/h, 0–100 km/h, 0–60 mph, 0–200 km/h, and 400 m are always reported.",
      kind: "text",
      placeholder: "160, 220",
    },
    {
      key: "includeSeries",
      label: "Record the time trace",
      hint: "Required for the speed and acceleration charts.",
      kind: "checkbox",
    },
  ],
  braking: [
    {
      key: "initialSpeedKph",
      label: "Initial speed",
      unit: "km/h",
      hint: "The stop begins from this speed after the reaction delay.",
      kind: "number",
    },
    {
      key: "gradePct",
      label: "Road grade",
      unit: "%",
      hint: "Uphill positive. Uphill shortens the stop; downhill lengthens it.",
      kind: "number",
    },
    {
      key: "surfaceMu",
      label: "Surface grip",
      unit: "μ",
      hint: "Leave blank to use the vehicle's configured longitudinal grip.",
      kind: "number",
      placeholder: "Vehicle default",
    },
    {
      key: "reactionTimeS",
      label: "Driver reaction time",
      unit: "s",
      hint: "Distance covered before the brakes apply.",
      kind: "number",
    },
    {
      key: "brakeDecelCapMps2",
      label: "Brake-system cap",
      unit: "m/s²",
      hint: "Optional. Leave blank when tire grip is the only limit.",
      kind: "number",
      placeholder: "Grip only",
    },
    {
      key: "speedSweepKph",
      label: "Comparison speeds",
      unit: "km/h",
      hint: "Comma-separated. Leave blank for the engine's default comparison set.",
      kind: "text",
      placeholder: "Default set",
    },
    {
      key: "traceIntervalS",
      label: "Trace interval",
      unit: "s",
      hint: "Sampling interval for the deceleration trace.",
      kind: "number",
    },
  ],
  fuel: [
    {
      key: "speedKph",
      label: "Cruise speed",
      unit: "km/h",
      hint: "Steady speed evaluated against road load.",
      kind: "number",
    },
    {
      key: "gear",
      label: "Gear",
      hint: "AUTO selects a feasible gear; otherwise enter a 1-based gear number.",
      kind: "text",
      placeholder: "AUTO",
    },
    {
      key: "gradePct",
      label: "Road grade",
      unit: "%",
      hint: "Uphill positive.",
      kind: "number",
    },
    {
      key: "accessoryLoadKw",
      label: "Accessory load",
      unit: "kW",
      hint: "Constant electrical or mechanical load.",
      kind: "number",
    },
    {
      key: "fuelPricePerL",
      label: "Fuel price",
      unit: "per litre",
      hint: "Optional. Leave blank to omit cost figures.",
      kind: "number",
      placeholder: "Omit cost",
    },
    {
      key: "journeyDistanceKm",
      label: "Reference journey",
      unit: "km",
      hint: "Used for the journey fuel and cost block. Leave blank to omit it.",
      kind: "number",
      placeholder: "100",
    },
    {
      key: "speedSweepKph",
      label: "Speed sweep",
      unit: "km/h",
      hint: "Comma-separated speeds for the economy curve. Leave blank for the default sweep.",
      kind: "text",
      placeholder: "Default sweep",
    },
    {
      key: "overrunFuelCut",
      label: "Fuel cut on overrun",
      hint: "Enables a simple cut when wheel-power demand is negative.",
      kind: "checkbox",
    },
  ],
  road: [
    {
      key: "speedKph",
      label: "Evaluation speed",
      unit: "km/h",
      hint: "Point where resistance and available force are compared.",
      kind: "number",
    },
    {
      key: "gradePct",
      label: "Road grade",
      unit: "%",
      hint: "Uphill positive. The hard engine envelope is ±60 %.",
      kind: "number",
    },
    {
      key: "gear",
      label: "Gear",
      hint: "Optional 1-based gear. Leave blank for top gear.",
      kind: "text",
      placeholder: "Top gear",
    },
    {
      key: "surfaceMu",
      label: "Surface grip",
      unit: "μ",
      hint: "Leave blank to use the vehicle's configured longitudinal grip.",
      kind: "number",
      placeholder: "Vehicle default",
    },
    {
      key: "gradeSweepPct",
      label: "Grade sweep",
      unit: "%",
      hint: "Comma-separated grades for the resistance chart. Leave blank for the default sweep.",
      kind: "text",
      placeholder: "Default sweep",
    },
    {
      key: "speedSweepKph",
      label: "Speed sweep",
      unit: "km/h",
      hint: "Comma-separated speeds for the attainable-speed chart.",
      kind: "text",
      placeholder: "Default sweep",
    },
    {
      key: "gradeabilitySpeedKph",
      label: "Gradeability speed",
      unit: "km/h",
      hint: "Optional. Leave blank to reuse the evaluation speed.",
      kind: "number",
      placeholder: "Evaluation speed",
    },
    {
      key: "gradeabilityGear",
      label: "Gradeability gear",
      hint: "Optional 1-based gear. Leave blank to reuse the evaluation gear.",
      kind: "text",
      placeholder: "Evaluation gear",
    },
  ],
};

export const MODULE_DEFAULTS: Record<ModuleKey, ModuleParams> = {
  engine: { sampleCount: "41" },
  gearbox: { strategy: "PERFORMANCE" },
  acceleration: {
    gradePct: "0",
    surfaceMu: "",
    launchRpm: "",
    shiftTimeS: "",
    quality: "standard",
    targetSpeedsKph: "",
    includeSeries: true,
  },
  braking: {
    initialSpeedKph: "100",
    gradePct: "0",
    surfaceMu: "",
    reactionTimeS: "1",
    brakeDecelCapMps2: "",
    speedSweepKph: "",
    traceIntervalS: "0.1",
  },
  fuel: {
    speedKph: "100",
    gear: "AUTO",
    gradePct: "0",
    accessoryLoadKw: "0",
    fuelPricePerL: "",
    journeyDistanceKm: "100",
    speedSweepKph: "",
    overrunFuelCut: true,
  },
  road: {
    speedKph: "100",
    gradePct: "0",
    gear: "",
    surfaceMu: "",
    gradeSweepPct: "",
    speedSweepKph: "",
    gradeabilitySpeedKph: "",
    gradeabilityGear: "",
  },
};

interface ParseContext {
  values: ModuleParams;
  errors: Record<string, string>;
}

function rawText(context: ParseContext, key: string): string {
  const value = context.values[key];
  return typeof value === "string" ? value.trim() : "";
}

function requiredNumber(context: ParseContext, key: string, label: string): number | undefined {
  const raw = rawText(context, key);
  if (raw === "") {
    context.errors[key] = `${label} is required.`;
    return undefined;
  }
  const value = Number(raw.replace(",", "."));
  if (!Number.isFinite(value)) {
    context.errors[key] = `${label} must be a number.`;
    return undefined;
  }
  return value;
}

function optionalNumber(context: ParseContext, key: string, label: string): number | undefined {
  const raw = rawText(context, key);
  if (raw === "") return undefined;
  const value = Number(raw.replace(",", "."));
  if (!Number.isFinite(value)) {
    context.errors[key] = `${label} must be a number or left blank.`;
    return undefined;
  }
  return value;
}

function optionalList(context: ParseContext, key: string, label: string): number[] | undefined {
  const raw = rawText(context, key);
  if (raw === "") return undefined;
  const parts = raw.split(",").map((part) => part.trim()).filter(Boolean);
  const values: number[] = [];
  for (const part of parts) {
    const value = Number(part);
    if (!Number.isFinite(value)) {
      context.errors[key] = `${label} must be comma-separated numbers.`;
      return undefined;
    }
    values.push(value);
  }
  return values.length > 0 ? values : undefined;
}

function optionalGear(context: ParseContext, key: string): number | undefined {
  const raw = rawText(context, key);
  if (raw === "") return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    context.errors[key] = "Gear must be a whole number of 1 or more.";
    return undefined;
  }
  return value;
}

export interface ModuleInvocation {
  options: unknown;
  errors: Record<string, string>;
}

export function parseModuleParams(moduleKey: ModuleKey, params: ModuleParams): ModuleInvocation {
  const context: ParseContext = { values: params, errors: {} };

  switch (moduleKey) {
    case "engine": {
      const sampleCount = requiredNumber(context, "sampleCount", "Curve samples");
      return { options: { sampleCount: sampleCount ?? 41 }, errors: context.errors };
    }

    case "gearbox": {
      const strategy = rawText(context, "strategy") || "PERFORMANCE";
      return {
        options: {
          strategy: strategy === "ECONOMY" ? "ECONOMY" : "PERFORMANCE",
        } satisfies GearboxAnalysisOptions,
        errors: context.errors,
      };
    }

    case "acceleration": {
      const options: AccelerationOptions = {
        gradePct: requiredNumber(context, "gradePct", "Road grade"),
        quality: rawText(context, "quality") === "precise" ? "precise" : "standard",
        includeSeries: params.includeSeries !== false,
      };
      const surfaceMu = optionalNumber(context, "surfaceMu", "Surface grip");
      const launchRpm = optionalNumber(context, "launchRpm", "Launch speed");
      const shiftTimeS = optionalNumber(context, "shiftTimeS", "Shift time");
      const targets = optionalList(context, "targetSpeedsKph", "Extra target speeds");
      return {
        options: {
          ...options,
          ...(surfaceMu !== undefined ? { surfaceMu } : {}),
          ...(launchRpm !== undefined ? { launchRpm } : {}),
          ...(shiftTimeS !== undefined ? { shiftTimeS } : {}),
          ...(targets !== undefined ? { targetSpeedsKph: targets } : {}),
        } satisfies AccelerationOptions,
        errors: context.errors,
      };
    }

    case "braking": {
      const options: BrakingOptions = {
        initialSpeedKph: requiredNumber(context, "initialSpeedKph", "Initial speed"),
        gradePct: requiredNumber(context, "gradePct", "Road grade"),
        reactionTimeS: requiredNumber(context, "reactionTimeS", "Reaction time"),
        traceIntervalS: requiredNumber(context, "traceIntervalS", "Trace interval"),
      };
      const surfaceMu = optionalNumber(context, "surfaceMu", "Surface grip");
      const brakeCap = optionalNumber(context, "brakeDecelCapMps2", "Brake-system cap");
      const sweep = optionalList(context, "speedSweepKph", "Comparison speeds");
      return {
        options: {
          ...options,
          ...(surfaceMu !== undefined ? { surfaceMu } : {}),
          ...(brakeCap !== undefined ? { brakeDecelCapMps2: brakeCap } : {}),
          ...(sweep !== undefined ? { speedSweepKph: sweep } : {}),
        } satisfies BrakingOptions,
        errors: context.errors,
      };
    }

    case "fuel": {
      const options: FuelOptions = {
        speedKph: requiredNumber(context, "speedKph", "Cruise speed"),
        gear: rawText(context, "gear").toUpperCase() === "AUTO" || rawText(context, "gear") === ""
          ? "AUTO"
          : optionalGear(context, "gear") ?? "AUTO",
        gradePct: requiredNumber(context, "gradePct", "Road grade"),
        accessoryLoadKw: requiredNumber(context, "accessoryLoadKw", "Accessory load"),
        overrunFuelCut: params.overrunFuelCut !== false,
      };
      const price = optionalNumber(context, "fuelPricePerL", "Fuel price");
      const journey = optionalNumber(context, "journeyDistanceKm", "Reference journey");
      const sweep = optionalList(context, "speedSweepKph", "Speed sweep");
      return {
        options: {
          ...options,
          fuelPricePerL: price ?? null,
          journeyDistanceKm: journey ?? null,
          ...(sweep !== undefined ? { speedSweepKph: sweep } : {}),
        } satisfies FuelOptions,
        errors: context.errors,
      };
    }

    case "road": {
      const options: RoadOptions = {
        speedKph: requiredNumber(context, "speedKph", "Evaluation speed"),
        gradePct: requiredNumber(context, "gradePct", "Road grade"),
      };
      const gear = optionalGear(context, "gear");
      const surfaceMu = optionalNumber(context, "surfaceMu", "Surface grip");
      const gradeSweep = optionalList(context, "gradeSweepPct", "Grade sweep");
      const speedSweep = optionalList(context, "speedSweepKph", "Speed sweep");
      const gradeabilitySpeed = optionalNumber(context, "gradeabilitySpeedKph", "Gradeability speed");
      const gradeabilityGear = optionalGear(context, "gradeabilityGear");
      return {
        options: {
          ...options,
          ...(gear !== undefined ? { gear } : {}),
          ...(surfaceMu !== undefined ? { surfaceMu } : {}),
          ...(gradeSweep !== undefined ? { gradeSweepPct: gradeSweep } : {}),
          ...(speedSweep !== undefined ? { speedSweepKph: speedSweep } : {}),
          ...(gradeabilitySpeed !== undefined ? { gradeabilitySpeedKph: gradeabilitySpeed } : {}),
          ...(gradeabilityGear !== undefined ? { gradeabilityGear } : {}),
        } satisfies RoadOptions,
        errors: context.errors,
      };
    }

    default: {
      const exhaustive: never = moduleKey;
      return { options: null, errors: { form: `Unsupported module ${String(exhaustive)}.` } };
    }
  }
}

export interface SimulationExecution {
  simulationId: string;
  normalization: EngineResult<NormalizedVehicle> | null;
  envelope: EngineResult<unknown> | null;
  paramErrors: Record<string, string>;
}

export function executeSimulation(
  moduleKey: ModuleKey,
  config: VehicleConfig,
  params: ModuleParams,
  context: { simulationId: string },
): SimulationExecution {
  const simulationId = context.simulationId;
  const invocation = parseModuleParams(moduleKey, params);
  const normalization = normalizeVehicle(config, context);

  if (!normalization.ok || Object.keys(invocation.errors).length > 0) {
    return {
      simulationId,
      normalization,
      envelope: null,
      paramErrors: invocation.errors,
    };
  }

  const vehicle = normalization.result;
  const options = invocation.options as never;

  switch (moduleKey) {
    case "engine":
      return {
        simulationId,
        normalization,
        envelope: runEngineCurve(vehicle, context, options),
        paramErrors: {},
      };
    case "gearbox":
      return {
        simulationId,
        normalization,
        envelope: analyzeGearbox(vehicle, context, options),
        paramErrors: {},
      };
    case "acceleration":
      return {
        simulationId,
        normalization,
        envelope: runAcceleration(vehicle, context, options),
        paramErrors: {},
      };
    case "braking":
      return {
        simulationId,
        normalization,
        envelope: runBraking(vehicle, context, options),
        paramErrors: {},
      };
    case "fuel":
      return {
        simulationId,
        normalization,
        envelope: runFuel(vehicle, context, options),
        paramErrors: {},
      };
    case "road":
      return {
        simulationId,
        normalization,
        envelope: runRoad(vehicle, context, options),
        paramErrors: {},
      };
    default: {
      const exhaustive: never = moduleKey;
      return {
        simulationId,
        normalization,
        envelope: null,
        paramErrors: { form: `Unsupported module ${String(exhaustive)}.` },
      };
    }
  }
}

/** Map engine option diagnostics back to parameter controls. */
export function mapParamDiagnostics(diagnostics: readonly Diagnostic[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity !== "error") continue;
    if (!diagnostic.field) continue;
    if (!diagnostic.field.startsWith("options.")) continue;
    const key = diagnostic.field
      .slice("options.".length)
      .replace(/\[[^\]]*\]/g, "")
      .split(".")[0];
    if (key && !errors[key]) errors[key] = diagnostic.message;
  }
  return errors;
}

/* ------------------------------------------------------------------ */
/* Snapshot re-entry                                                   */
/* ------------------------------------------------------------------ */

function optionsFromInputs(inputs: unknown): Record<string, unknown> | null {
  if (typeof inputs !== "object" || inputs === null) return null;
  const options = (inputs as { options?: unknown }).options;
  if (typeof options !== "object" || options === null || Array.isArray(options)) return null;
  return options as Record<string, unknown>;
}

function textValue(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" ? value : "";
}

function listValue(value: unknown): string {
  return Array.isArray(value) ? value.map((item) => textValue(item)).join(", ") : "";
}

/**
 * Rebuild the UI parameter set from a saved envelope's exact inputs so a
 * snapshot can be reopened in the simulator with the same starting values.
 * Unresolved or unknown keys fall back to the module defaults.
 */
export function paramsFromRun(moduleKey: ModuleKey, inputs: unknown): ModuleParams {
  const options = optionsFromInputs(inputs);
  const defaults = { ...MODULE_DEFAULTS[moduleKey] };
  if (!options) return defaults;

  switch (moduleKey) {
    case "engine":
      return { ...defaults, sampleCount: textValue(options.sampleCount) || "41" };

    case "gearbox":
      return {
        ...defaults,
        strategy: textValue(options.strategy) === "ECONOMY" ? "ECONOMY" : "PERFORMANCE",
      };

    case "acceleration":
      return {
        ...defaults,
        gradePct: textValue(options.gradePct),
        surfaceMu: textValue(options.surfaceMu),
        launchRpm: textValue(options.launchRpm),
        shiftTimeS: textValue(options.shiftTimeS),
        quality: textValue(options.quality) === "precise" ? "precise" : "standard",
        targetSpeedsKph: listValue(options.targetSpeedsKph),
        includeSeries: options.includeSeries !== false,
      };

    case "braking":
      return {
        ...defaults,
        initialSpeedKph: textValue(options.initialSpeedKph),
        gradePct: textValue(options.gradePct),
        surfaceMu: textValue(options.surfaceMu),
        reactionTimeS: textValue(options.reactionTimeS),
        brakeDecelCapMps2:
          options.brakeDecelCapMps2 === null ? "" : textValue(options.brakeDecelCapMps2),
        speedSweepKph: listValue(options.speedSweepKph),
        traceIntervalS: textValue(options.traceIntervalS),
      };

    case "fuel":
      return {
        ...defaults,
        speedKph: textValue(options.speedKph),
        gear: textValue(options.gear) || "AUTO",
        gradePct: textValue(options.gradePct),
        accessoryLoadKw: textValue(options.accessoryLoadKw),
        fuelPricePerL:
          options.fuelPricePerL === null ? "" : textValue(options.fuelPricePerL),
        journeyDistanceKm:
          options.journeyDistanceKm === null ? "" : textValue(options.journeyDistanceKm),
        speedSweepKph: listValue(options.speedSweepKph),
        overrunFuelCut: options.overrunFuelCut !== false,
      };

    case "road":
      return {
        ...defaults,
        speedKph: textValue(options.speedKph),
        gradePct: textValue(options.gradePct),
        gear: textValue(options.gear),
        surfaceMu: textValue(options.surfaceMu),
        gradeSweepPct: listValue(options.gradeSweepPct),
        speedSweepKph: listValue(options.speedSweepKph),
        gradeabilitySpeedKph: textValue(options.gradeabilitySpeedKph),
        gradeabilityGear: textValue(options.gradeabilityGear),
      };

    default:
      return defaults;
  }
}
