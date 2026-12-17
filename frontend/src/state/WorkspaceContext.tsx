import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { useRepository } from "./RepositoryContext";
import {
  emptySummary,
  type WorkspaceSummary,
} from "../services/repositories/types";

type WorkspaceStatus = "loading" | "ready" | "error";

interface WorkspaceContextValue {
  summary: WorkspaceSummary;
  status: WorkspaceStatus;
  error: string | null;
  refresh: () => Promise<void>;
  setActiveVehicle: (vehicleId: string | null) => Promise<void>;
  clearWorkspace: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function message(error: unknown): string {
  return error instanceof Error ? error.message : "The local workspace could not be read.";
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const repository = useRepository();
  const [summary, setSummary] = useState<WorkspaceSummary>(emptySummary);
  const [status, setStatus] = useState<WorkspaceStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await repository.getSummary();
      setSummary(next);
      setError(null);
      setStatus("ready");
    } catch (cause: unknown) {
      setError(message(cause));
      setStatus("error");
    }
  }, [repository]);

  useEffect(() => {
    // Initial read of the local workspace document. State updates happen in
    // the awaited repository callback, not in the effect body.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  const setActiveVehicle = useCallback(
    async (vehicleId: string | null) => {
      await repository.setActiveVehicle(vehicleId);
      await refresh();
    },
    [repository, refresh],
  );

  const clearWorkspace = useCallback(async () => {
    await repository.clearAll();
    await refresh();
  }, [repository, refresh]);

  return (
    <WorkspaceContext.Provider
      value={{ summary, status, error, refresh, setActiveVehicle, clearWorkspace }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  return value;
}
