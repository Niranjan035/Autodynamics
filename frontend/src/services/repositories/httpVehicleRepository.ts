import { buildQuery, get, post, put, remove } from "../api/client";
import { isNotFoundError } from "../api/errors";
import {
  pageResultFrom,
  vehicleRecordFrom,
  vehicleRequestBody,
  vehicleSummaryFrom,
} from "./httpMappers";
import type {
  PageResult,
  VehicleInput,
  VehicleListQuery,
  VehicleRecord,
  VehicleRepository,
  VehicleSummary,
} from "./types";

function vehiclePath(id: string): string {
  return `/vehicles/${encodeURIComponent(id)}`;
}

/**
 * HTTP adapter for the vehicle resource. It performs transport and contract
 * mapping only; React components keep depending on the VehicleRepository port.
 */
export class HttpVehicleRepository implements VehicleRepository {
  async list(query: VehicleListQuery = {}): Promise<PageResult<VehicleSummary>> {
    const response = await get<unknown>(
      `/vehicles${buildQuery({
        q: query.q,
        page: query.page,
        size: query.size,
        sort: query.sort,
        direction: query.direction,
      })}`,
    );
    return pageResultFrom(response, vehicleSummaryFrom);
  }

  async get(id: string): Promise<VehicleRecord | null> {
    try {
      return vehicleRecordFrom(await get<unknown>(vehiclePath(id)));
    } catch (error: unknown) {
      if (isNotFoundError(error)) return null;
      throw error;
    }
  }

  async create(input: VehicleInput): Promise<VehicleRecord> {
    const response = await post<unknown>("/vehicles", vehicleRequestBody(input));
    return vehicleRecordFrom(response);
  }

  async update(id: string, input: VehicleInput, version: number): Promise<VehicleRecord> {
    const response = await put<unknown>(vehiclePath(id), vehicleRequestBody(input, version));
    return vehicleRecordFrom(response);
  }

  async remove(id: string): Promise<void> {
    await remove(vehiclePath(id));
  }

  async clone(id: string, name?: string): Promise<VehicleRecord> {
    const trimmed = name?.trim();
    const response = await post<unknown>(
      `${vehiclePath(id)}/clone`,
      trimmed ? { name: trimmed } : {},
    );
    return vehicleRecordFrom(response);
  }
}

export const httpVehicleRepository = new HttpVehicleRepository();
