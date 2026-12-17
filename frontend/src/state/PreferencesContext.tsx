import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useRepository } from "./RepositoryContext";
import {
  DEFAULT_PREFERENCES,
  type MotionPreference,
  type UiPreferences,
  type UnitSystem,
} from "../services/repositories/types";

type LoadStatus = "loading" | "ready" | "error";
type SaveStatus = "idle" | "saving" | "saved" | "error";

interface PreferencesContextValue {
  preferences: UiPreferences;
  status: LoadStatus;
  loadError: string | null;
  saveStatus: SaveStatus;
  saveError: string | null;
  lastSavedAt: string | null;
  reload: () => Promise<void>;
  setUnitSystem: (unitSystem: UnitSystem) => void;
  setMotion: (motion: MotionPreference) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Preferences could not be saved.";
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const repository = useRepository();
  const [preferences, setPreferences] = useState<UiPreferences>(DEFAULT_PREFERENCES);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const preferencesRef = useRef(preferences);

  const reload = useCallback(async () => {
    setStatus("loading");

    try {
      const stored = await repository.getPreferences();
      preferencesRef.current = stored;
      setPreferences(stored);
      setLoadError(null);
      setStatus("ready");
      setSaveStatus("idle");
      setSaveError(null);
      setLastSavedAt(null);
    } catch (error: unknown) {
      setLoadError(errorMessage(error));
      setStatus("error");
    }
  }, [repository]);

  useEffect(() => {
    // Initial read of a stored preference document. The update lands in the
    // promise callback; this subscribes to the repository, it does not cascade
    // a render from derived state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  useEffect(() => {
    if (preferences.motion === "reduce") {
      document.documentElement.dataset.motion = "reduce";
    } else {
      delete document.documentElement.dataset.motion;
    }
  }, [preferences.motion]);

  const update = useCallback(
    (patch: Partial<UiPreferences>) => {
      const next = { ...preferencesRef.current, ...patch };
      preferencesRef.current = next;
      setPreferences(next);
      setSaveStatus("saving");
      setSaveError(null);

      repository
        .savePreferences(next)
        .then(() => {
          setSaveStatus("saved");
          setLastSavedAt(new Date().toISOString());
        })
        .catch((error: unknown) => {
          setSaveStatus("error");
          setSaveError(errorMessage(error));
        });
    },
    [repository],
  );

  const setUnitSystem = useCallback((unitSystem: UnitSystem) => update({ unitSystem }), [update]);
  const setMotion = useCallback((motion: MotionPreference) => update({ motion }), [update]);
  const setSidebarCollapsed = useCallback(
    (sidebarCollapsed: boolean) => update({ sidebarCollapsed }),
    [update],
  );

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        status,
        loadError,
        saveStatus,
        saveError,
        lastSavedAt,
        reload,
        setUnitSystem,
        setMotion,
        setSidebarCollapsed,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("usePreferences must be used inside PreferencesProvider.");
  return value;
}
