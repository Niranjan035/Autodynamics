import type {
  AeroConfigInput,
  Drivetrain,
  DynamicsConfigInput,
  EngineConfigInput,
  EngineResult,
  FuelConfigInput,
  SimulationModule,
  TireConfigInput,
  TransmissionConfigInput,
  VehicleConfig,
  WheelConfigInput,
} from "../../engine";

export type UnitSystem = "metric" | "imperial";
export type MotionPreference = "system" | "reduce";

export interface UiPreferences {
  unitSystem: UnitSystem;
  motion: MotionPreference;
  sidebarCollapsed: boolean;
}

export const DEFAULT_PREFERENCES: UiPreferences = {
  unitSystem: "metric",
  motion: "system",
  sidebarCollapsed: false,
};

export interface VehicleRef {
  id: string;
  name: string;
  updatedAt: string | null;
}

export interface WorkspaceActivity {
  at: string;
  label: string;
}

export interface WorkspaceSummary {
  vehicleCount: number;
  runCount: number;
  activeVehicle: VehicleRef | null;
  lastUsedVehicle: VehicleRef | null;
  vehicles: VehicleRef[];
  recentActivity: WorkspaceActivity | null;
  storageBytes: number;
  isCorrupt: boolean;
  hasStoredDocument: boolean;
}

export interface WorkspaceRepository {
  getSummary(): Promise<WorkspaceSummary>;
  getPreferences(): Promise<UiPreferences>;
  savePreferences(preferences: UiPreferences): Promise<void>;
  setActiveVehicle(vehicleId: string | null): Promise<void>;
  clearAll(): Promise<void>;
}

export interface PageResult<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export type SortDirection = "asc" | "desc";

export interface VehicleSummary {
  id: string;
  name: string;
  manufacturer: string;
  model: string;
  drivetrain: Drivetrain;
  massKg: number;
  peakPowerKw: number;
  peakTorqueNm: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleRecord extends VehicleConfig {
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type VehicleInput = Omit<VehicleRecord, "id" | "version" | "createdAt" | "updatedAt">;

export type VehicleSortField = "name" | "manufacturer" | "model" | "createdAt" | "updatedAt";

export interface VehicleListQuery {
  q?: string;
  page?: number;
  size?: number;
  sort?: VehicleSortField;
  direction?: SortDirection;
}

export interface VehicleRepository {
  list(query?: VehicleListQuery): Promise<PageResult<VehicleSummary>>;
  get(id: string): Promise<VehicleRecord | null>;
  create(input: VehicleInput): Promise<VehicleRecord>;
  update(id: string, input: VehicleInput, version: number): Promise<VehicleRecord>;
  remove(id: string): Promise<void>;
  clone(id: string, name?: string): Promise<VehicleRecord>;
}

export interface SimulationRunSummary {
  id: string;
  simulationId: string;
  vehicleId: string;
  vehicleName: string;
  simulationType: SimulationModule;
  engineVersion: string;
  modelVersion: string;
  ok: boolean;
  createdAt: string;
}

export interface SimulationRun extends SimulationRunSummary {
  inputHash: string;
  schemaVersion: number;
  vehicleSnapshot: VehicleConfig;
  envelope: EngineResult<unknown>;
}

export interface NewSimulationRun {
  vehicleId: string;
  vehicleSnapshot: VehicleConfig;
  envelope: EngineResult<unknown>;
  schemaVersion?: number;
}

export type SimulationSortField = "createdAt" | "vehicleName" | "simulationType" | "engineVersion";

export interface SimulationListQuery {
  vehicleId?: string;
  type?: SimulationModule;
  page?: number;
  size?: number;
  sort?: SimulationSortField;
  direction?: SortDirection;
}

export interface SimulationRunRepository {
  list(query?: SimulationListQuery): Promise<PageResult<SimulationRunSummary>>;
  listByVehicle(vehicleId: string): Promise<SimulationRunSummary[]>;
  get(id: string): Promise<SimulationRun | null>;
  save(run: NewSimulationRun): Promise<SimulationRun>;
  remove(id: string): Promise<void>;
}

export interface RepositoryBundle {
  workspace: WorkspaceRepository;
  vehicles: VehicleRepository;
  simulations: SimulationRunRepository;
}

export function emptySummary(): WorkspaceSummary {
  return {
    vehicleCount: 0,
    runCount: 0,
    activeVehicle: null,
    lastUsedVehicle: null,
    vehicles: [],
    recentActivity: null,
    storageBytes: 0,
    isCorrupt: false,
    hasStoredDocument: false,
  };
}

export function emptyPage<T>(size = 20): PageResult<T> {
  return { items: [], page: 0, size, totalElements: 0, totalPages: 0 };
}

export type { AeroConfigInput, Drivetrain, DynamicsConfigInput, EngineConfigInput, FuelConfigInput, TireConfigInput, TransmissionConfigInput, WheelConfigInput };
