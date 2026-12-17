import { describe, expect, it } from "vitest";

import { REFERENCE_COMPACT } from "../../engine";
import { MODULE_DEFAULTS, executeSimulation } from "../../simulations/params";
import { LocalSimulationRepository } from "./localSimulationRepository";
import { WORKSPACE_STORAGE_KEY, WorkspaceStorageError } from "./localWorkspaceRepository";

class MemoryStorage {
  private readonly values = new Map<string, string>();

  constructor(initial: Record<string, string> = {}) {
    for (const [key, value] of Object.entries(initial)) this.values.set(key, value);
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

const vehicle = {
  ...REFERENCE_COMPACT,
  id: "v1",
  name: "Reference Sports Coupe",
  version: 1,
  createdAt: "2026-04-01T10:00:00.000Z",
  updatedAt: "2026-04-20T10:00:00.000Z",
};

function seededStorage(): MemoryStorage {
  return new MemoryStorage({
    [WORKSPACE_STORAGE_KEY]: JSON.stringify({
      schemaVersion: 1,
      savedAt: "2026-05-01T10:00:00.000Z",
      vehicles: [vehicle],
      runs: [],
      preferences: { unitSystem: "metric", motion: "system", sidebarCollapsed: false },
      activeVehicleId: "v1",
    }),
  });
}

function engineEnvelope(simulationId: string) {
  const execution = executeSimulation("engine", REFERENCE_COMPACT, MODULE_DEFAULTS.engine, {
    simulationId,
  });
  if (!execution.envelope) throw new Error("The engine did not produce an envelope.");
  return execution.envelope;
}

describe("LocalSimulationRepository", () => {
  it("persists an immutable snapshot and reads it back with its envelope", async () => {
    const storage = seededStorage();
    const repository = new LocalSimulationRepository(storage);
    const envelope = engineEnvelope("sim-roundtrip");

    const saved = await repository.save({
      vehicleId: "v1",
      vehicleSnapshot: vehicle,
      envelope,
      schemaVersion: 1,
    });

    expect(saved.id).toBeTruthy();
    expect(saved.simulationId).toBe("sim-roundtrip");
    expect(saved.simulationType).toBe("ENGINE_CURVE");
    expect(saved.vehicleName).toBe("Reference Sports Coupe");
    expect(saved.inputHash).not.toBe("");
    expect(saved.envelope).toEqual(envelope);
    expect(saved.vehicleSnapshot).toEqual(vehicle);

    const loaded = await repository.get(saved.id);
    expect(loaded).toEqual(saved);

    const listed = await repository.list();
    expect(listed.totalElements).toBe(1);
    expect(listed.items[0]?.id).toBe(saved.id);

    const byVehicle = await repository.listByVehicle("v1");
    expect(byVehicle.map((run) => run.id)).toEqual([saved.id]);
  });

  it("rejects duplicate simulation ids", async () => {
    const repository = new LocalSimulationRepository(seededStorage());
    const envelope = engineEnvelope("sim-duplicate");

    await repository.save({ vehicleId: "v1", vehicleSnapshot: vehicle, envelope });
    await expect(
      repository.save({ vehicleId: "v1", vehicleSnapshot: vehicle, envelope }),
    ).rejects.toBeInstanceOf(WorkspaceStorageError);
  });

  it("rejects snapshots for unknown vehicles", async () => {
    const repository = new LocalSimulationRepository(seededStorage());

    await expect(
      repository.save({
        vehicleId: "missing",
        vehicleSnapshot: vehicle,
        envelope: engineEnvelope("sim-missing-vehicle"),
      }),
    ).rejects.toBeInstanceOf(WorkspaceStorageError);
  });

  it("removes a snapshot and reports missing ids", async () => {
    const repository = new LocalSimulationRepository(seededStorage());
    const saved = await repository.save({
      vehicleId: "v1",
      vehicleSnapshot: vehicle,
      envelope: engineEnvelope("sim-remove"),
    });

    await repository.remove(saved.id);
    expect(await repository.get(saved.id)).toBeNull();
    await expect(repository.remove(saved.id)).rejects.toBeInstanceOf(WorkspaceStorageError);
  });
});
