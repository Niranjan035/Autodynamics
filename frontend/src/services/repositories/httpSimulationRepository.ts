import { buildQuery, get, post, remove } from "../api/client";
import { isNotFoundError } from "../api/errors";
import {
  pageResultFrom,
  simulationRequestBody,
  simulationRunFrom,
  simulationSummaryFrom,
} from "./httpMappers";
import type {
  NewSimulationRun,
  PageResult,
  SimulationListQuery,
  SimulationRun,
  SimulationRunRepository,
  SimulationRunSummary,
} from "./types";

const MAX_VEHICLE_PAGES = 50;

function simulationPath(id: string): string {
  return `/simulations/${encodeURIComponent(id)}`;
}

/**
 * HTTP adapter for immutable simulation snapshots. Results are persisted
 * verbatim; nothing is recalculated on either side of the boundary.
 */
export class HttpSimulationRunRepository implements SimulationRunRepository {
  async list(query: SimulationListQuery = {}): Promise<PageResult<SimulationRunSummary>> {
    const response = await get<unknown>(
      `/simulations${buildQuery({
        vehicleId: query.vehicleId,
        type: query.type,
        page: query.page,
        size: query.size,
        sort: query.sort,
        direction: query.direction,
      })}`,
    );
    return pageResultFrom(response, simulationSummaryFrom);
  }

  async listByVehicle(vehicleId: string): Promise<SimulationRunSummary[]> {
    const items: SimulationRunSummary[] = [];
    let page = 0;
    let totalPages = 1;

    while (page < totalPages && page < MAX_VEHICLE_PAGES) {
      const response = await get<unknown>(
        `/vehicles/${encodeURIComponent(vehicleId)}/simulations${buildQuery({
          page,
          size: 100,
          sort: "createdAt",
          direction: "desc",
        })}`,
      );
      const result = pageResultFrom(response, simulationSummaryFrom);
      items.push(...result.items);
      totalPages = result.totalPages;
      page += 1;
    }

    return items;
  }

  async get(id: string): Promise<SimulationRun | null> {
    try {
      return simulationRunFrom(await get<unknown>(simulationPath(id)));
    } catch (error: unknown) {
      if (isNotFoundError(error)) return null;
      throw error;
    }
  }

  async save(run: NewSimulationRun): Promise<SimulationRun> {
    const response = await post<unknown>("/simulations", simulationRequestBody(run));
    return simulationRunFrom(response);
  }

  async remove(id: string): Promise<void> {
    await remove(simulationPath(id));
  }
}

export const httpSimulationRunRepository = new HttpSimulationRunRepository();
