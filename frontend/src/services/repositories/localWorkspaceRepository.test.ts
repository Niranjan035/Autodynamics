import { describe, expect, it } from "vitest";

import {
  LocalWorkspaceRepository,
  WORKSPACE_STORAGE_KEY,
  WorkspaceStorageError,
} from "./localWorkspaceRepository";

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

  read(key: string): string | null {
    return this.getItem(key);
  }
}

function documentWith(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    schemaVersion: 1,
    savedAt: "2026-05-01T10:00:00.000Z",
    vehicles: [],
    runs: [],
    preferences: { unitSystem: "metric", motion: "system", sidebarCollapsed: false },
    activeVehicleId: null,
    ...overrides,
  });
}

describe("LocalWorkspaceRepository", () => {
  it("reports an empty workspace when no document exists", async () => {
    const repository = new LocalWorkspaceRepository(new MemoryStorage());
    const summary = await repository.getSummary();

    expect(summary.vehicleCount).toBe(0);
    expect(summary.runCount).toBe(0);
    expect(summary.hasStoredDocument).toBe(false);
    expect(summary.isCorrupt).toBe(false);
    expect(summary.activeVehicle).toBeNull();
    expect(summary.recentActivity).toBeNull();
  });

  it("reads vehicles, runs, active context, and the newest activity", async () => {
    const repository = new LocalWorkspaceRepository(
      new MemoryStorage({
        [WORKSPACE_STORAGE_KEY]: documentWith({
          vehicles: [
            {
              id: "v1",
              name: "Reference Sports Coupe",
              createdAt: "2026-04-01T10:00:00.000Z",
              updatedAt: "2026-04-20T10:00:00.000Z",
            },
            {
              id: "v2",
              name: "Hot Hatch",
              createdAt: "2026-04-02T10:00:00.000Z",
              updatedAt: "2026-04-25T10:00:00.000Z",
            },
          ],
          runs: [
            { id: "r1", module: "engine", createdAt: "2026-04-21T10:00:00.000Z" },
            { id: "r2", module: "acceleration", createdAt: "2026-04-28T10:00:00.000Z" },
          ],
          activeVehicleId: "v1",
        }),
      }),
    );

    const summary = await repository.getSummary();

    expect(summary.vehicleCount).toBe(2);
    expect(summary.runCount).toBe(2);
    expect(summary.activeVehicle?.name).toBe("Reference Sports Coupe");
    expect(summary.lastUsedVehicle?.name).toBe("Hot Hatch");
    expect(summary.recentActivity?.label).toBe("Acceleration run saved");
    expect(summary.recentActivity?.at).toBe("2026-04-28T10:00:00.000Z");
    expect(summary.storageBytes).toBeGreaterThan(0);
  });

  it("withholds records when the stored document is not valid JSON", async () => {
    const storage = new MemoryStorage({ [WORKSPACE_STORAGE_KEY]: "{not json" });
    const repository = new LocalWorkspaceRepository(storage);
    const summary = await repository.getSummary();

    expect(summary.isCorrupt).toBe(true);
    expect(summary.hasStoredDocument).toBe(true);
    expect(summary.vehicleCount).toBe(0);
    expect(summary.storageBytes).toBeGreaterThan(0);
  });

  it("falls back to defaults for unknown preference values", async () => {
    const repository = new LocalWorkspaceRepository(
      new MemoryStorage({
        [WORKSPACE_STORAGE_KEY]: documentWith({
          preferences: { unitSystem: "furlongs", motion: "fast", sidebarCollapsed: true },
        }),
      }),
    );

    await expect(repository.getPreferences()).resolves.toEqual({
      unitSystem: "metric",
      motion: "system",
      sidebarCollapsed: true,
    });
  });

  it("persists preferences without discarding existing records", async () => {
    const storage = new MemoryStorage({
      [WORKSPACE_STORAGE_KEY]: documentWith({
        vehicles: [{ id: "v1", name: "Reference Sports Coupe" }],
      }),
    });
    const repository = new LocalWorkspaceRepository(storage);

    await repository.savePreferences({
      unitSystem: "imperial",
      motion: "reduce",
      sidebarCollapsed: true,
    });

    const stored = JSON.parse(storage.read(WORKSPACE_STORAGE_KEY) ?? "{}") as {
      vehicles: unknown[];
      preferences: { unitSystem: string; motion: string; sidebarCollapsed: boolean };
      schemaVersion: number;
      savedAt: string;
    };

    expect(stored.preferences).toEqual({
      unitSystem: "imperial",
      motion: "reduce",
      sidebarCollapsed: true,
    });
    expect(stored.vehicles).toHaveLength(1);
    expect(stored.schemaVersion).toBe(1);
    expect(Number.isNaN(Date.parse(stored.savedAt))).toBe(false);
  });

  it("refuses to write preferences over a corrupt document", async () => {
    const repository = new LocalWorkspaceRepository(
      new MemoryStorage({ [WORKSPACE_STORAGE_KEY]: "[]" }),
    );

    await expect(
      repository.savePreferences({ unitSystem: "metric", motion: "system", sidebarCollapsed: false }),
    ).rejects.toBeInstanceOf(WorkspaceStorageError);
  });

  it("changes the active vehicle and refuses when no document exists", async () => {
    const storage = new MemoryStorage({
      [WORKSPACE_STORAGE_KEY]: documentWith({
        vehicles: [{ id: "v1", name: "Reference Sports Coupe" }],
      }),
    });
    const repository = new LocalWorkspaceRepository(storage);

    await repository.setActiveVehicle("v1");
    const summary = await repository.getSummary();
    expect(summary.activeVehicle?.id).toBe("v1");

    const emptyRepository = new LocalWorkspaceRepository(new MemoryStorage());
    await expect(emptyRepository.setActiveVehicle("v1")).rejects.toBeInstanceOf(
      WorkspaceStorageError,
    );
  });

  it("clears the entire document", async () => {
    const storage = new MemoryStorage({
      [WORKSPACE_STORAGE_KEY]: documentWith({
        vehicles: [{ id: "v1", name: "Reference Sports Coupe" }],
      }),
    });
    const repository = new LocalWorkspaceRepository(storage);

    await repository.clearAll();

    expect(storage.read(WORKSPACE_STORAGE_KEY)).toBeNull();
    await expect(repository.getSummary()).resolves.toMatchObject({
      vehicleCount: 0,
      hasStoredDocument: false,
    });
  });
});
