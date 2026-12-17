import type { SimulationModule } from "../../engine";
import { resolveStorage, type StorageLike } from "./localDocument";
import {
  WorkspaceStorageError,
  localWorkspaceRepository,
} from "./localWorkspaceRepository";
import { httpSimulationRunRepository } from "./httpSimulationRepository";
import { httpVehicleRepository } from "./httpVehicleRepository";
import type {
  SimulationRunRepository,
  UiPreferences,
  VehicleRef,
  VehicleRepository,
  WorkspaceActivity,
  WorkspaceRepository,
  WorkspaceSummary,
} from "./types";

const ACTIVE_VEHICLE_KEY = "mottrix.api.activeVehicle.v1";

const MODULE_NAME: Record<SimulationModule, string> = {
  ENGINE_CURVE: "Engine",
  GEARBOX: "Gearbox",
  ACCELERATION: "Acceleration",
  BRAKING: "Braking",
  FUEL: "Fuel",
  ROAD: "Road",
};

function newest(vehicles: VehicleRef[]): VehicleRef | null {
  if (vehicles.length === 0) return null;
  return vehicles.reduce((latest, vehicle) => {
    const latestTime = latest.updatedAt ? Date.parse(latest.updatedAt) : 0;
    const vehicleTime = vehicle.updatedAt ? Date.parse(vehicle.updatedAt) : 0;
    return vehicleTime > latestTime ? vehicle : latest;
  });
}

/**
 * API-backed workspace summary. Server data supplies counts and recent
 * activity; preferences and the active-vehicle pointer stay local-first so the
 * Phase 02 shell keeps its instant, offline-tolerant settings behaviour.
 */
export class HttpWorkspaceRepository implements WorkspaceRepository {
  private readonly vehicles: VehicleRepository;
  private readonly simulations: SimulationRunRepository;
  private readonly preferences: WorkspaceRepository;
  private readonly storage: StorageLike | null;

  constructor(
    vehicles: VehicleRepository = httpVehicleRepository,
    simulations: SimulationRunRepository = httpSimulationRunRepository,
    preferences: WorkspaceRepository = localWorkspaceRepository,
    storage: StorageLike | null = resolveStorage(),
  ) {
    this.vehicles = vehicles;
    this.simulations = simulations;
    this.preferences = preferences;
    this.storage = storage;
  }

  private readActiveId(): string | null {
    if (!this.storage) return null;
    try {
      return this.storage.getItem(ACTIVE_VEHICLE_KEY);
    } catch {
      return null;
    }
  }

  async getSummary(): Promise<WorkspaceSummary> {
    const [vehiclePage, runPage] = await Promise.all([
      this.vehicles.list({ page: 0, size: 100, sort: "updatedAt", direction: "desc" }),
      this.simulations.list({ page: 0, size: 1, sort: "createdAt", direction: "desc" }),
    ]);

    const vehicles: VehicleRef[] = vehiclePage.items.map((vehicle) => ({
      id: vehicle.id,
      name: vehicle.name,
      updatedAt: vehicle.updatedAt,
    }));
    const activeId = this.readActiveId();
    const activeVehicle = vehicles.find((vehicle) => vehicle.id === activeId) ?? null;
    const lastUsedVehicle = newest(vehicles) ?? activeVehicle;

    const latestRun = runPage.items[0];
    const recentActivity: WorkspaceActivity | null = latestRun
      ? {
          at: latestRun.createdAt,
          label: `${MODULE_NAME[latestRun.simulationType]} run saved`,
        }
      : lastUsedVehicle?.updatedAt
        ? { at: lastUsedVehicle.updatedAt, label: `Vehicle updated — ${lastUsedVehicle.name}` }
        : null;

    return {
      vehicleCount: vehiclePage.totalElements,
      runCount: runPage.totalElements,
      activeVehicle,
      lastUsedVehicle,
      vehicles,
      recentActivity,
      storageBytes: 0,
      isCorrupt: false,
      hasStoredDocument: true,
    };
  }

  getPreferences(): Promise<UiPreferences> {
    return this.preferences.getPreferences();
  }

  savePreferences(preferences: UiPreferences): Promise<void> {
    return this.preferences.savePreferences(preferences);
  }

  async setActiveVehicle(vehicleId: string | null): Promise<void> {
    if (!this.storage) {
      throw new WorkspaceStorageError("Browser storage is unavailable; the active vehicle was not saved.");
    }
    try {
      if (vehicleId === null) {
        this.storage.removeItem(ACTIVE_VEHICLE_KEY);
      } else {
        this.storage.setItem(ACTIVE_VEHICLE_KEY, vehicleId);
      }
    } catch {
      throw new WorkspaceStorageError("Browser storage rejected the active-vehicle change.");
    }
  }

  async clearAll(): Promise<void> {
    if (this.storage) {
      try {
        this.storage.removeItem(ACTIVE_VEHICLE_KEY);
      } catch {
        throw new WorkspaceStorageError("Browser storage could not be cleared.");
      }
    }
    await this.preferences.clearAll();
  }
}

export const httpWorkspaceRepository = new HttpWorkspaceRepository();
