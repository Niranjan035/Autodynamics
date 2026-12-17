import { MODULE_BY_KEY, type ModuleKey } from "../content/modules";
import type { SimulationModule } from "../engine";

/**
 * Snapshots store the engine's model name; the UI routes by the module key.
 * Keep the mapping in one place so a snapshot can never be opened under the
 * wrong module.
 */
export const MODULE_KEY_BY_SIMULATION: Record<SimulationModule, ModuleKey> = {
  ENGINE_CURVE: "engine",
  GEARBOX: "gearbox",
  ACCELERATION: "acceleration",
  BRAKING: "braking",
  FUEL: "fuel",
  ROAD: "road",
};

export function moduleKeyForSimulation(model: SimulationModule): ModuleKey {
  return MODULE_KEY_BY_SIMULATION[model];
}

export function simulationLabel(model: SimulationModule): string {
  return MODULE_BY_KEY[MODULE_KEY_BY_SIMULATION[model]].name;
}

export function simulationShortLabel(model: SimulationModule): string {
  return MODULE_BY_KEY[MODULE_KEY_BY_SIMULATION[model]].shortName;
}
