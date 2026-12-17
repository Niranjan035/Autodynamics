import {
  validateVehicleConfig,
  type Drivetrain,
  type EngineConfigInput,
  type VehicleConfig,
} from "../../engine";
import { WorkspaceStorageError } from "./localWorkspaceRepository";
import {
  isRecord,
  newId,
  readDate,
  readDocument,
  resolveStorage,
  writeDocument,
  type StorageLike,
  type WorkspaceDocument,
} from "./localDocument";
import type {
  PageResult,
  VehicleInput,
  VehicleListQuery,
  VehicleRecord,
  VehicleRepository,
  VehicleSummary,
} from "./types";

const VALID_DRIVETRAINS: readonly Drivetrain[] = ["FWD", "RWD", "AWD"];

function isDrivetrain(value: unknown): value is Drivetrain {
  return typeof value === "string" && VALID_DRIVETRAINS.includes(value as Drivetrain);
}

function cloneInput(input: VehicleInput): VehicleInput {
  const engine: EngineConfigInput = {
    ...input.engine,
    ...(input.engine.torqueCurve && input.engine.torqueCurve.length > 0
      ? { torqueCurve: input.engine.torqueCurve.map((point) => ({ ...point })) }
      : {}),
  };
  if (engine.torqueCurve && engine.torqueCurve.length === 0) {
    const { torqueCurve: _ignored, ...rest } = engine;
    return {
      ...input,
      engine: rest,
      transmission: { ...input.transmission, gearRatios: [...input.transmission.gearRatios] },
      wheels: { ...input.wheels },
      aero: { ...input.aero },
      tires: { ...input.tires },
      fuel: { ...input.fuel },
      dynamics: { ...input.dynamics },
    };
  }
  return {
    ...input,
    engine,
    transmission: { ...input.transmission, gearRatios: [...input.transmission.gearRatios] },
    wheels: { ...input.wheels },
    aero: { ...input.aero },
    tires: { ...input.tires },
    fuel: { ...input.fuel },
    dynamics: { ...input.dynamics },
  };
}

function readVehicleRecord(value: unknown): VehicleRecord | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || value.id.length === 0) return null;
  if (typeof value.name !== "string" || value.name.trim().length === 0) return null;
  if (typeof value.manufacturer !== "string" || typeof value.model !== "string") return null;
  if (!isDrivetrain(value.drivetrain)) return null;
  if (typeof value.massKg !== "number" || !Number.isFinite(value.massKg)) return null;
  if (
    !isRecord(value.engine) ||
    !isRecord(value.transmission) ||
    !Array.isArray(value.transmission.gearRatios) ||
    !isRecord(value.wheels) ||
    !isRecord(value.aero) ||
    !isRecord(value.tires) ||
    !isRecord(value.fuel) ||
    !isRecord(value.dynamics)
  ) {
    return null;
  }

  const config = value as unknown as VehicleConfig;
  try {
    if (!validateVehicleConfig(config).valid) return null;
  } catch {
    return null;
  }

  const version =
    typeof value.version === "number" && Number.isInteger(value.version) && value.version >= 0
      ? value.version
      : 0;
  const createdAt = readDate(value.createdAt) ?? readDate(value.updatedAt);
  const updatedAt = readDate(value.updatedAt) ?? createdAt;
  if (!createdAt || !updatedAt) return null;

  return { ...config, version, createdAt, updatedAt };
}

function toSummary(record: VehicleRecord): VehicleSummary {
  return {
    id: record.id,
    name: record.name,
    manufacturer: record.manufacturer,
    model: record.model,
    drivetrain: record.drivetrain,
    massKg: record.massKg,
    peakPowerKw: record.engine.peakPowerKw,
    peakTorqueNm: record.engine.peakTorqueNm,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function rawVehicles(document: WorkspaceDocument | null): unknown[] {
  return Array.isArray(document?.vehicles) ? document.vehicles : [];
}

function rawRuns(document: WorkspaceDocument | null): unknown[] {
  return Array.isArray(document?.runs) ? document.runs : [];
}

function sameId(value: unknown, id: string): boolean {
  return isRecord(value) && value.id === id;
}

function documentFor(storage: StorageLike | null): { document: WorkspaceDocument } {
  const result = readDocument(storage);
  if (result.corrupt) {
    throw new WorkspaceStorageError(
      "The stored workspace could not be read. No data was overwritten.",
    );
  }
  return {
    document: result.document ?? { schemaVersion: 1, vehicles: [], runs: [], activeVehicleId: null },
  };
}

function sortValue(record: VehicleRecord, field: VehicleListQuery["sort"]): string | number {
  switch (field) {
    case "name":
      return record.name.toLowerCase();
    case "manufacturer":
      return record.manufacturer.toLowerCase();
    case "model":
      return record.model.toLowerCase();
    case "createdAt":
      return Date.parse(record.createdAt);
    case "updatedAt":
    default:
      return Date.parse(record.updatedAt);
  }
}

/**
 * Local-first vehicle adapter. It persists complete vehicle records in the
 * same versioned workspace document used by the Phase 02 shell, so an HTTP
 * adapter can replace it without changing callers.
 */
export class LocalVehicleRepository implements VehicleRepository {
  private readonly storage: StorageLike | null;

  constructor(storage?: StorageLike) {
    this.storage = storage ?? resolveStorage();
  }

  async list(query: VehicleListQuery = {}): Promise<PageResult<VehicleSummary>> {
    const { document } = documentFor(this.storage);
    const term = query.q?.trim().toLowerCase() ?? "";
    const records = rawVehicles(document)
      .map(readVehicleRecord)
      .filter((record): record is VehicleRecord => record !== null)
      .filter((record) => {
        if (!term) return true;
        return (
          record.name.toLowerCase().includes(term) ||
          record.manufacturer.toLowerCase().includes(term) ||
          record.model.toLowerCase().includes(term)
        );
      });

    const sort = query.sort ?? "updatedAt";
    const direction = query.direction ?? "desc";
    records.sort((left, right) => {
      const a = sortValue(left, sort);
      const b = sortValue(right, sort);
      const comparison = typeof a === "number" && typeof b === "number"
        ? a - b
        : String(a).localeCompare(String(b));
      return direction === "asc" ? comparison : -comparison;
    });

    const page = Math.max(0, query.page ?? 0);
    const size = Math.min(100, Math.max(1, query.size ?? 20));
    const start = page * size;
    const items = records.slice(start, start + size).map(toSummary);
    return {
      items,
      page,
      size,
      totalElements: records.length,
      totalPages: Math.ceil(records.length / size),
    };
  }

  async get(id: string): Promise<VehicleRecord | null> {
    const { document } = documentFor(this.storage);
    for (const value of rawVehicles(document)) {
      if (!sameId(value, id)) continue;
      return readVehicleRecord(value);
    }
    return null;
  }

  async create(input: VehicleInput): Promise<VehicleRecord> {
    const normalized = cloneInput(input);
    const now = new Date().toISOString();
    const record: VehicleRecord = {
      ...normalized,
      id: newId(),
      version: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.assertValid(record);

    const { document } = documentFor(this.storage);
    writeDocument(this.storage, { ...document, vehicles: [...rawVehicles(document), record] });
    return record;
  }

  async update(id: string, input: VehicleInput, version: number): Promise<VehicleRecord> {
    const { document } = documentFor(this.storage);
    const current = await this.get(id);
    if (!current) {
      throw new WorkspaceStorageError(`No vehicle exists with id ${id}.`);
    }
    if (current.version !== version) {
      throw new WorkspaceStorageError(
        "This vehicle was updated elsewhere. Reload the latest version and retry.",
      );
    }

    const record: VehicleRecord = {
      ...cloneInput(input),
      id: current.id,
      version: current.version + 1,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this.assertValid(record);

    writeDocument(this.storage, {
      ...document,
      vehicles: rawVehicles(document).map((value) => (sameId(value, id) ? record : value)),
    });
    return record;
  }

  async remove(id: string): Promise<void> {
    const { document } = documentFor(this.storage);
    const exists = rawVehicles(document).some((value) => sameId(value, id));
    if (!exists) {
      throw new WorkspaceStorageError(`No vehicle exists with id ${id}.`);
    }
    writeDocument(this.storage, {
      ...document,
      vehicles: rawVehicles(document).filter((value) => !sameId(value, id)),
      runs: rawRuns(document).filter((run) => !isRecord(run) || run.vehicleId !== id),
    });
  }

  async clone(id: string, name?: string): Promise<VehicleRecord> {
    const source = await this.get(id);
    if (!source) {
      throw new WorkspaceStorageError(`No vehicle exists with id ${id}.`);
    }
    const now = new Date().toISOString();
    const base: VehicleInput = {
      name: name?.trim() || `${source.name} copy`,
      manufacturer: source.manufacturer,
      model: source.model,
      drivetrain: source.drivetrain,
      massKg: source.massKg,
      engine: source.engine,
      transmission: source.transmission,
      wheels: source.wheels,
      aero: source.aero,
      tires: source.tires,
      fuel: source.fuel,
      dynamics: source.dynamics,
    };
    const record: VehicleRecord = {
      ...cloneInput(base),
      id: newId(),
      version: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.assertValid(record);

    const { document } = documentFor(this.storage);
    writeDocument(this.storage, { ...document, vehicles: [...rawVehicles(document), record] });
    return record;
  }

  private assertValid(record: VehicleRecord): void {
    const report = validateVehicleConfig(record);
    if (!report.valid) {
      const first = report.errors[0];
      throw new WorkspaceStorageError(first ? first.message : "The vehicle configuration is invalid.");
    }
  }
}

export const localVehicleRepository = new LocalVehicleRepository();
