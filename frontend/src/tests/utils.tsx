import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router-dom";

import { App } from "../app/App";
import { AppProviders } from "../app/providers";
// Preload the deferred route chunks so lazy Suspense boundaries resolve
// deterministically in jsdom instead of waiting on a cold dynamic import.
import "../pages/RunDetailPage";
import "../pages/SimulationPage";
import { LocalSimulationRepository } from "../services/repositories/localSimulationRepository";
import { LocalVehicleRepository } from "../services/repositories/localVehicleRepository";
import { LocalWorkspaceRepository, WORKSPACE_STORAGE_KEY } from "../services/repositories/localWorkspaceRepository";

export class FakeStorage {
  private readonly values = new Map<string, string>();

  constructor(initial: Record<string, string> = {}) {
    for (const [key, value] of Object.entries(initial)) {
      this.values.set(key, value);
    }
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

export function seedWorkspace(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    schemaVersion: 1,
    savedAt: "2026-05-01T10:00:00.000Z",
    vehicles: [],
    runs: [],
    preferences: {
      unitSystem: "metric",
      motion: "system",
      sidebarCollapsed: false,
    },
    activeVehicleId: null,
    ...overrides,
  });
}

export function renderRoute(
  route = "/",
  options: { document?: string; initial?: Record<string, string> } = {},
) {
  const storage = new FakeStorage({
    ...(options.document ? { [WORKSPACE_STORAGE_KEY]: options.document } : {}),
    ...options.initial,
  });
  const repository = new LocalWorkspaceRepository(storage);
  const bundle = {
    workspace: repository,
    vehicles: new LocalVehicleRepository(storage),
    simulations: new LocalSimulationRepository(storage),
  };

  const ui: ReactElement = (
    <AppProviders bundle={bundle}>
      <MemoryRouter initialEntries={[route]}>
        <App />
      </MemoryRouter>
    </AppProviders>
  );

  return {
    ...render(ui),
    storage,
    repository,
  };
}
