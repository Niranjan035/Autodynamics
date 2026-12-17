import { MODULE_BY_KEY, isModuleKey } from "../../content/modules";
import {
  DEFAULT_PREFERENCES,
  emptySummary,
  type MotionPreference,
  type UiPreferences,
  type UnitSystem,
  type VehicleRef,
  type WorkspaceActivity,
  type WorkspaceRepository,
  type WorkspaceSummary,
} from "./types";

export const WORKSPACE_STORAGE_KEY = "mottrix.workspace.v1";
const SCHEMA_VERSION = 1;

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface ReadResult {
  raw: string | null;
  document: Record<string, unknown> | null;
  corrupt: boolean;
}

export class WorkspaceStorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkspaceStorageError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readIsoDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : value;
}

function readVehicle(value: unknown): VehicleRef | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || value.id.length === 0) return null;

  const name =
    typeof value.name === "string" && value.name.trim().length > 0 ? value.name.trim() : "Untitled vehicle";

  return {
    id: value.id,
    name,
    updatedAt: readIsoDate(value.updatedAt) ?? readIsoDate(value.createdAt),
  };
}

function readPreferences(value: unknown): UiPreferences {
  if (!isRecord(value)) return { ...DEFAULT_PREFERENCES };

  const unitSystem: UnitSystem = value.unitSystem === "imperial" ? "imperial" : "metric";
  const motion: MotionPreference = value.motion === "reduce" ? "reduce" : "system";
  const sidebarCollapsed = value.sidebarCollapsed === true;

  return { unitSystem, motion, sidebarCollapsed };
}

function newestActivity(vehicles: VehicleRef[], runs: Record<string, unknown>[]): WorkspaceActivity | null {
  const candidates: WorkspaceActivity[] = [];

  for (const run of runs) {
    const at = readIsoDate(run.createdAt) ?? readIsoDate(run.savedAt);
    if (!at) continue;

    const moduleKey = typeof run.module === "string" ? run.module : undefined;
    const moduleName = isModuleKey(moduleKey) ? MODULE_BY_KEY[moduleKey].name : null;
    candidates.push({
      at,
      label: moduleName ? `${moduleName} run saved` : "Simulation run saved",
    });
  }

  for (const vehicle of vehicles) {
    if (!vehicle.updatedAt) continue;
    candidates.push({ at: vehicle.updatedAt, label: `Vehicle updated — ${vehicle.name}` });
  }

  if (candidates.length === 0) return null;

  return candidates.reduce((latest, candidate) =>
    Date.parse(candidate.at) > Date.parse(latest.at) ? candidate : latest,
  );
}

function newestVehicle(vehicles: VehicleRef[]): VehicleRef | null {
  const dated = vehicles.filter((vehicle) => vehicle.updatedAt !== null);
  if (dated.length === 0) return null;

  return dated.reduce((latest, vehicle) => {
    const latestTime = latest.updatedAt ? Date.parse(latest.updatedAt) : 0;
    const vehicleTime = vehicle.updatedAt ? Date.parse(vehicle.updatedAt) : 0;
    return vehicleTime > latestTime ? vehicle : latest;
  });
}

function byteLength(value: string): number {
  return new Blob([value]).size;
}

/**
 * Phase 02 storage adapter. Reads the versioned local workspace document and
 * writes shell preferences into it without defining or mutating vehicle data.
 * Phase 03 adds the concrete VehicleRepository / SimulationRunRepository
 * implementations on top of this document.
 */
export class LocalWorkspaceRepository implements WorkspaceRepository {
  private readonly storage: StorageLike | null;

  constructor(storage?: StorageLike) {
    if (storage) {
      this.storage = storage;
      return;
    }

    try {
      this.storage = typeof window === "undefined" ? null : window.localStorage;
    } catch {
      this.storage = null;
    }
  }

  private read(): ReadResult {
    if (!this.storage) return { raw: null, document: null, corrupt: false };

    let raw: string | null;
    try {
      raw = this.storage.getItem(WORKSPACE_STORAGE_KEY);
    } catch {
      return { raw: null, document: null, corrupt: true };
    }

    if (raw === null) return { raw: null, document: null, corrupt: false };

    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) return { raw, document: null, corrupt: true };
      return { raw, document: parsed, corrupt: false };
    } catch {
      return { raw, document: null, corrupt: true };
    }
  }

  private write(document: Record<string, unknown>): void {
    if (!this.storage) {
      throw new WorkspaceStorageError("Browser storage is unavailable; changes were not saved.");
    }

    const next = {
      ...document,
      schemaVersion:
        typeof document.schemaVersion === "number" ? document.schemaVersion : SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
    };

    try {
      this.storage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      throw new WorkspaceStorageError(
        "Browser storage rejected the write. Export or free space, then try again.",
      );
    }
  }

  async getSummary(): Promise<WorkspaceSummary> {
    const { raw, document, corrupt } = this.read();

    if (corrupt) {
      return {
        ...emptySummary(),
        isCorrupt: true,
        hasStoredDocument: true,
        storageBytes: raw ? byteLength(raw) : 0,
      };
    }

    if (!document) {
      return emptySummary();
    }

    const vehicles = Array.isArray(document.vehicles)
      ? document.vehicles.map(readVehicle).filter((vehicle): vehicle is VehicleRef => vehicle !== null)
      : [];

    const runs = Array.isArray(document.runs)
      ? document.runs.filter((run): run is Record<string, unknown> => isRecord(run))
      : [];

    const activeId = typeof document.activeVehicleId === "string" ? document.activeVehicleId : null;
    const activeVehicle = vehicles.find((vehicle) => vehicle.id === activeId) ?? null;
    const lastUsedVehicle = newestVehicle(vehicles) ?? activeVehicle;

    return {
      vehicleCount: vehicles.length,
      runCount: runs.length,
      activeVehicle,
      lastUsedVehicle,
      vehicles,
      recentActivity: newestActivity(vehicles, runs),
      storageBytes: raw ? byteLength(raw) : 0,
      isCorrupt: false,
      hasStoredDocument: true,
    };
  }

  async getPreferences(): Promise<UiPreferences> {
    const { document } = this.read();
    return readPreferences(document?.preferences);
  }

  async savePreferences(preferences: UiPreferences): Promise<void> {
    const { document, corrupt } = this.read();

    if (corrupt) {
      throw new WorkspaceStorageError(
        "The stored workspace could not be read, so preferences were not saved. No data was overwritten.",
      );
    }

    this.write({
      ...(document ?? {
        schemaVersion: SCHEMA_VERSION,
        vehicles: [],
        runs: [],
        activeVehicleId: null,
      }),
      preferences,
    });
  }

  async setActiveVehicle(vehicleId: string | null): Promise<void> {
    const { raw, document, corrupt } = this.read();

    if (corrupt) {
      throw new WorkspaceStorageError(
        "The stored workspace could not be read, so the active vehicle was not changed.",
      );
    }

    if (!raw || !document) {
      throw new WorkspaceStorageError("No vehicle records exist in this workspace yet.");
    }

    this.write({ ...document, activeVehicleId: vehicleId });
  }

  async clearAll(): Promise<void> {
    if (!this.storage) return;
    try {
      this.storage.removeItem(WORKSPACE_STORAGE_KEY);
    } catch {
      throw new WorkspaceStorageError("Browser storage could not be cleared.");
    }
  }
}

export const localWorkspaceRepository = new LocalWorkspaceRepository();
