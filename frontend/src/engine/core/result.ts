/**
 * Result envelope and model transparency contract (ADR-007).
 *
 * Every public module result preserves:
 * - the caller-supplied simulation ID,
 * - engine and model versions,
 * - the normalized inputs used,
 * - assumptions, diagnostics, and warnings,
 * - the unit of every reported quantity.
 *
 * The engine does not generate IDs, timestamps, or hashes. Those belong to the
 * application layer so that the engine stays deterministic and pure.
 */

import { ENGINE_VERSION, MODEL_VERSIONS } from "./constants";
import type { Assumption, Diagnostic } from "./diagnostics";
import { filterBySeverity } from "./diagnostics";

export type SimulationModule =
  | "ENGINE_CURVE"
  | "GEARBOX"
  | "ACCELERATION"
  | "BRAKING"
  | "FUEL"
  | "ROAD";

/**
 * Engine models include the six simulation modules plus vehicle normalization.
 * Normalization is not a simulation module, but it follows the same envelope.
 */
export type EngineModel = SimulationModule | "VEHICLE";

export interface SimulationContext {
  /**
   * Stable identifier assigned by the application layer for this invocation.
   * Preserved verbatim in every result so snapshots can be traced.
   */
  readonly simulationId: string;
}

export interface UnitDescriptor {
  /** Dot path of the quantity, e.g. "summary.zeroTo100KphS". */
  readonly quantity: string;
  /** SI or explicitly named display unit, e.g. "s", "km/h", "N·m". */
  readonly unit: string;
  /** Optional clarification, e.g. "positive magnitude". */
  readonly note?: string;
}

export interface EngineMeta<I> {
  readonly simulationId: string;
  readonly model: EngineModel;
  readonly engineVersion: string;
  readonly modelVersion: string;
  /** Exact normalized inputs used for this invocation. */
  readonly inputs: I;
  readonly assumptions: readonly Assumption[];
  /** All diagnostics, including info entries. */
  readonly diagnostics: readonly Diagnostic[];
  /** Convenience subset: diagnostics with severity "warning". */
  readonly warnings: readonly Diagnostic[];
  /** Unit of every reported output quantity. */
  readonly units: readonly UnitDescriptor[];
}

export interface EngineSuccess<T, I = unknown> {
  readonly ok: true;
  readonly result: T;
  readonly meta: EngineMeta<I>;
}

export interface EngineFailure<I = unknown> {
  readonly ok: false;
  readonly diagnostics: readonly Diagnostic[];
  readonly meta: EngineMeta<I>;
}

export type EngineResult<T, I = unknown> = EngineSuccess<T, I> | EngineFailure<I>;

export interface MetaInput<I> {
  readonly simulationId: string;
  readonly model: EngineModel;
  readonly inputs: I;
  readonly assumptions: readonly Assumption[];
  readonly diagnostics: readonly Diagnostic[];
  readonly units: readonly UnitDescriptor[];
}

export function modelVersionFor(model: EngineModel): string {
  return MODEL_VERSIONS[model];
}

export function buildMeta<I>(input: MetaInput<I>): EngineMeta<I> {
  return {
    simulationId: input.simulationId,
    model: input.model,
    engineVersion: ENGINE_VERSION,
    modelVersion: modelVersionFor(input.model),
    inputs: input.inputs,
    assumptions: input.assumptions,
    diagnostics: input.diagnostics,
    warnings: filterBySeverity(input.diagnostics, "warning"),
    units: input.units,
  };
}

export function engineSuccess<T, I>(result: T, meta: EngineMeta<I>): EngineSuccess<T, I> {
  return { ok: true, result, meta };
}

export function engineFailure<I>(meta: EngineMeta<I>): EngineFailure<I> {
  return {
    ok: false,
    diagnostics: meta.diagnostics,
    meta,
  };
}

export const SI_UNITS: readonly UnitDescriptor[] = [
  { quantity: "speed", unit: "m/s" },
  { quantity: "distance", unit: "m" },
  { quantity: "time", unit: "s" },
  { quantity: "acceleration", unit: "m/s²" },
  { quantity: "force", unit: "N" },
  { quantity: "torque", unit: "N·m" },
  { quantity: "power", unit: "W" },
  { quantity: "engineSpeed", unit: "rad/s" },
  { quantity: "mass", unit: "kg" },
];
