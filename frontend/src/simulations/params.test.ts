import { describe, expect, it } from "vitest";

import { MODULE_BY_KEY, type ModuleKey } from "../content/modules";
import { ENGINE_VERSION, MODEL_VERSIONS, REFERENCE_COMPACT, type SimulationModule } from "../engine";
import { MODULE_KEY_BY_SIMULATION } from "./moduleKeys";
import { MODULE_DEFAULTS, executeSimulation, paramsFromRun } from "./params";

// Every module key must have a registered module card and defaults.
const allModuleKeys = Object.keys(MODULE_BY_KEY) as ModuleKey[];

const moduleCases = Object.entries(MODULE_KEY_BY_SIMULATION) as Array<
  [SimulationModule, ModuleKey]
>;

function resultOf(execution: ReturnType<typeof executeSimulation>) {
  const envelope = execution.envelope;
  if (!envelope) throw new Error("The engine did not produce an envelope.");
  if (!envelope.ok) throw new Error("The engine rejected the invocation.");
  return envelope;
}

describe("simulation module integration", () => {
  it("has defaults for every routed module", () => {
    expect(new Set(moduleCases.map(([, key]) => key))).toEqual(new Set(allModuleKeys));
    for (const key of allModuleKeys) {
      expect(MODULE_DEFAULTS[key]).toBeDefined();
    }
  });

  it.each(moduleCases)("%s runs the canonical engine with its default parameters", (model, key) => {
    const simulationId = `test-${model.toLowerCase()}`;

    const execution = executeSimulation(key, REFERENCE_COMPACT, MODULE_DEFAULTS[key], {
      simulationId,
    });
    const envelope = resultOf(execution);

    expect(execution.paramErrors).toEqual({});
    expect(execution.normalization?.ok).toBe(true);
    expect(envelope.meta.simulationId).toBe(simulationId);
    expect(envelope.meta.model).toBe(model);
    expect(envelope.meta.engineVersion).toBe(ENGINE_VERSION);
    expect(envelope.meta.modelVersion).toBe(MODEL_VERSIONS[model]);
    expect(envelope.meta.assumptions.length).toBeGreaterThan(0);
    expect(Array.isArray(envelope.meta.diagnostics)).toBe(true);
    expect(Array.isArray(envelope.meta.warnings)).toBe(true);
    expect(envelope.meta.units.length).toBeGreaterThan(0);
    expect(envelope.result).toBeTypeOf("object");

    const numericOutputs = Object.values(envelope.result as Record<string, unknown>).filter(
      (value) => typeof value === "number" && Number.isFinite(value),
    );
    expect(numericOutputs.length).toBeGreaterThan(0);
  });

  it("reports parameter errors without fabricating a result", () => {
    const execution = executeSimulation(
      "engine",
      REFERENCE_COMPACT,
      { sampleCount: "not-a-number" },
      { simulationId: "invalid-engine" },
    );

    expect(execution.envelope).toBeNull();
    expect(execution.paramErrors.sampleCount).toBeTruthy();
  });

  it("reproduces a result from the inputs stored in an envelope", () => {
    const original = executeSimulation("braking", REFERENCE_COMPACT, MODULE_DEFAULTS.braking, {
      simulationId: "reproduce-source",
    });
    const originalResult = resultOf(original);

    const restored = paramsFromRun("braking", originalResult.meta.inputs);
    const replay = executeSimulation("braking", REFERENCE_COMPACT, restored, {
      simulationId: "reproduce-replay",
    });
    const replayResult = resultOf(replay);

    expect(replay.paramErrors).toEqual({});
    expect(replayResult.result).toEqual(originalResult.result);
    expect(replayResult.meta.inputs).toEqual(originalResult.meta.inputs);
  });
});
