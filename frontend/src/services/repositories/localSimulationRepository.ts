import {
  canonicalStringify,
  validateVehicleConfig,
  type EngineResult,
  type SimulationModule,
  type VehicleConfig,
} from "../../engine";
import { WorkspaceStorageError } from "./localWorkspaceRepository";
import {
  isRecord,
  newId,
  readDate,
  readDocument,
  resolveStorage,
  stableHash,
  writeDocument,
  type StorageLike,
  type WorkspaceDocument,
} from "./localDocument";
import type {
  NewSimulationRun,
  PageResult,
  SimulationListQuery,
  SimulationRun,
  SimulationRunRepository,
  SimulationRunSummary,
} from "./types";

const SIMULATION_MODULES: readonly SimulationModule[] = [
  "ENGINE_CURVE",
  "GEARBOX",
  "ACCELERATION",
  "BRAKING",
  "FUEL",
  "ROAD",
];

function isSimulationModule(value: unknown): value is SimulationModule {
  return (
    typeof value === "string" &&
    SIMULATION_MODULES.includes(value as SimulationModule)
  );
}

function rawRuns(document: WorkspaceDocument | null): unknown[] {
  return Array.isArray(document?.runs) ? document.runs : [];
}

function rawVehicles(document: WorkspaceDocument | null): unknown[] {
  return Array.isArray(document?.vehicles) ? document.vehicles : [];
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

function readSummary(value: unknown): SimulationRunSummary | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || value.id.length === 0) return null;
  if (typeof value.simulationId !== "string" || value.simulationId.length === 0) return null;
  if (typeof value.vehicleId !== "string" || value.vehicleId.length === 0) return null;
  if (typeof value.vehicleName !== "string" || value.vehicleName.length === 0) return null;
  if (!isSimulationModule(value.simulationType)) return null;
  if (typeof value.engineVersion !== "string" || typeof value.modelVersion !== "string") return null;
  if (typeof value.ok !== "boolean") return null;
  const createdAt = readDate(value.createdAt);
  if (!createdAt) return null;

  return {
    id: value.id,
    simulationId: value.simulationId,
    vehicleId: value.vehicleId,
    vehicleName: value.vehicleName,
    simulationType: value.simulationType,
    engineVersion: value.engineVersion,
    modelVersion: value.modelVersion,
    ok: value.ok,
    createdAt,
  };
}

function readSnapshot(value: unknown): VehicleConfig | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || typeof value.name !== "string") return null;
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
  return config;
}

function readEnvelope(value: unknown): EngineResult<unknown> | null {
  if (!isRecord(value)) return null;
  if (typeof value.ok !== "boolean") return null;
  if (!isRecord(value.meta)) return null;

  const meta = value.meta;
  if (typeof meta.simulationId !== "string" || meta.simulationId.length === 0) return null;
  if (!isSimulationModule(meta.model)) return null;
  if (typeof meta.engineVersion !== "string" || typeof meta.modelVersion !== "string") return null;
  if (!isRecord(meta.inputs)) return null;

  return value as unknown as EngineResult<unknown>;
}

function readRun(value: unknown): SimulationRun | null {
  const summary = readSummary(value);
  if (!summary || !isRecord(value)) return null;

  const envelope = readEnvelope(value.envelope);
  const snapshot = readSnapshot(value.vehicleSnapshot);
  if (!envelope || !snapshot) return null;

  return {
    ...summary,
    inputHash: typeof value.inputHash === "string" ? value.inputHash : "",
    schemaVersion:
      typeof value.schemaVersion === "number" && Number.isInteger(value.schemaVersion)
        ? value.schemaVersion
        : 1,
    vehicleSnapshot: snapshot,
    envelope,
  };
}

function hashInputs(inputs: unknown): string {
  try {
    return stableHash(canonicalStringify(inputs));
  } catch {
    return stableHash(JSON.stringify(inputs) ?? "");
  }
}

function sortValue(run: SimulationRunSummary, field: SimulationListQuery["sort"]): string | number {
  switch (field) {
    case "vehicleName":
      return run.vehicleName.toLowerCase();
    case "simulationType":
      return run.simulationType;
    case "engineVersion":
      return run.engineVersion;
    case "createdAt":
    default:
      return Date.parse(run.createdAt);
  }
}

/**
 * Local-first snapshot adapter. Runs live in the same versioned workspace
 * document as vehicles so the Phase 02 shell keeps working offline. The stored
 * record mirrors the server's immutable snapshot shape exactly.
 */
export class LocalSimulationRepository implements SimulationRunRepository {
  private readonly storage: StorageLike | null;

  constructor(storage?: StorageLike) {
    this.storage = storage ?? resolveStorage();
  }

  async list(query: SimulationListQuery = {}): Promise<PageResult<SimulationRunSummary>> {
    const { document } = documentFor(this.storage);
    const summaries = rawRuns(document)
      .map(readSummary)
      .filter((run): run is SimulationRunSummary => run !== null)
      .filter((run) => (query.vehicleId ? run.vehicleId === query.vehicleId : true))
      .filter((run) => (query.type ? run.simulationType === query.type : true));

    const sort = query.sort ?? "createdAt";
    const direction = query.direction ?? "desc";
    summaries.sort((left, right) => {
      const a = sortValue(left, sort);
      const b = sortValue(right, sort);
      const comparison =
        typeof a === "number" && typeof b === "number"
          ? a - b
          : String(a).localeCompare(String(b));
      return direction === "asc" ? comparison : -comparison;
    });

    const page = Math.max(0, query.page ?? 0);
    const size = Math.min(100, Math.max(1, query.size ?? 20));
    const start = page * size;

    return {
      items: summaries.slice(start, start + size),
      page,
      size,
      totalElements: summaries.length,
      totalPages: Math.ceil(summaries.length / size),
    };
  }

  async listByVehicle(vehicleId: string): Promise<SimulationRunSummary[]> {
    const { document } = documentFor(this.storage);
    return rawRuns(document)
      .map(readSummary)
      .filter((run): run is SimulationRunSummary => run !== null && run.vehicleId === vehicleId)
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
  }

  async get(id: string): Promise<SimulationRun | null> {
    const { document } = documentFor(this.storage);
    for (const value of rawRuns(document)) {
      if (!sameId(value, id)) continue;
      return readRun(value);
    }
    return null;
  }

  async save(run: NewSimulationRun): Promise<SimulationRun> {
    const envelope = readEnvelope(run.envelope);
    if (!envelope) {
      throw new WorkspaceStorageError(
        "The simulation result is missing required metadata and was not saved.",
      );
    }
    const snapshot = readSnapshot(run.vehicleSnapshot);
    if (!snapshot) {
      throw new WorkspaceStorageError("The vehicle snapshot is not a valid vehicle configuration.");
    }

    const { document } = documentFor(this.storage);
    const vehicleExists = rawVehicles(document).some((vehicle) => sameId(vehicle, run.vehicleId));
    if (!vehicleExists) {
      throw new WorkspaceStorageError(`No vehicle exists with id ${run.vehicleId}.`);
    }

    const duplicate = rawRuns(document).some(
      (value) => isRecord(value) && value.simulationId === envelope.meta.simulationId,
    );
    if (duplicate) {
      throw new WorkspaceStorageError(
        `A snapshot with simulation id ${envelope.meta.simulationId} already exists.`,
      );
    }

    const record: SimulationRun = {
      id: newId(),
      simulationId: envelope.meta.simulationId,
      vehicleId: run.vehicleId,
      vehicleName: snapshot.name,
      simulationType: envelope.meta.model as SimulationModule,
      engineVersion: envelope.meta.engineVersion,
      modelVersion: envelope.meta.modelVersion,
      ok: envelope.ok,
      createdAt: new Date().toISOString(),
      inputHash: hashInputs(envelope.meta.inputs),
      schemaVersion:
        typeof run.schemaVersion === "number" && Number.isInteger(run.schemaVersion)
          ? run.schemaVersion
          : 1,
      vehicleSnapshot: snapshot,
      envelope,
    };

    writeDocument(this.storage, { ...document, runs: [...rawRuns(document), record] });
    return record;
  }

  async remove(id: string): Promise<void> {
    const { document } = documentFor(this.storage);
    const exists = rawRuns(document).some((value) => sameId(value, id));
    if (!exists) {
      throw new WorkspaceStorageError(`No simulation snapshot exists with id ${id}.`);
    }
    writeDocument(this.storage, {
      ...document,
      runs: rawRuns(document).filter((value) => !sameId(value, id)),
    });
  }
}

export const localSimulationRepository = new LocalSimulationRepository();
