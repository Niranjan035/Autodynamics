import { API_MODE } from "../api/config";
import { httpSimulationRunRepository } from "./httpSimulationRepository";
import { httpVehicleRepository } from "./httpVehicleRepository";
import { httpWorkspaceRepository } from "./httpWorkspaceRepository";
import { localSimulationRepository } from "./localSimulationRepository";
import { localVehicleRepository } from "./localVehicleRepository";
import { localWorkspaceRepository } from "./localWorkspaceRepository";
import type { RepositoryBundle } from "./types";

/**
 * Local-first bundle: everything persists in the versioned workspace document.
 * This is the default and keeps the Phase 02 shell fully offline.
 */
export function createLocalRepositoryBundle(): RepositoryBundle {
  return {
    workspace: localWorkspaceRepository,
    vehicles: localVehicleRepository,
    simulations: localSimulationRepository,
  };
}

/**
 * API bundle: vehicles and snapshots use the Spring backend while preferences
 * and the active-vehicle pointer remain in local storage.
 */
export function createHttpRepositoryBundle(): RepositoryBundle {
  return {
    workspace: httpWorkspaceRepository,
    vehicles: httpVehicleRepository,
    simulations: httpSimulationRunRepository,
  };
}

export const repositoryBundle: RepositoryBundle = API_MODE
  ? createHttpRepositoryBundle()
  : createLocalRepositoryBundle();
