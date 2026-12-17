import { useCallback, useEffect, useState } from "react";

import { useRepositories } from "../state/RepositoryBundleContext";
import type { VehicleRecord } from "../services/repositories/types";

export type VehicleLoadStatus = "loading" | "ready" | "missing" | "error";

export interface VehicleLoadResult {
  status: VehicleLoadStatus;
  record: VehicleRecord | null;
  error: string | null;
  reload: () => Promise<void>;
}

/**
 * Resolve a vehicle by id through the configured repository port. Missing
 * records and transport failures stay distinct so pages can be honest about
 * what happened.
 */
export function useVehicleRecord(vehicleId: string | undefined): VehicleLoadResult {
  const { vehicles } = useRepositories();
  const [status, setStatus] = useState<VehicleLoadStatus>("loading");
  const [record, setRecord] = useState<VehicleRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!vehicleId) {
      setRecord(null);
      setStatus("missing");
      return;
    }
    setStatus("loading");
    try {
      const found = await vehicles.get(vehicleId);
      setRecord(found);
      setError(null);
      setStatus(found ? "ready" : "missing");
    } catch (cause: unknown) {
      setRecord(null);
      setError(cause instanceof Error ? cause.message : "The vehicle could not be read.");
      setStatus("error");
    }
  }, [vehicleId, vehicles]);

  useEffect(() => {
    // Fetch happens in the awaited callback; the effect only schedules it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  return { status, record, error, reload };
}
