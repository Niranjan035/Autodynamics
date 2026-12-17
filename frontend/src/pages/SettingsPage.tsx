import { useState } from "react";

import { Notice } from "../components/feedback/Notice";
import { Button } from "../components/ui/Button";
import { ConfirmationDialog } from "../components/ui/ConfirmationDialog";
import { Select } from "../components/ui/Field";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { StatusPill } from "../components/ui/Badge";
import { cx } from "../lib/cx";
import { formatBytes, formatCount, formatTime, pluralize } from "../lib/format";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { usePreferences } from "../state/PreferencesContext";
import { useWorkspace } from "../state/WorkspaceContext";
import styles from "./SettingsPage.module.css";

export function SettingsPage() {
  useDocumentTitle("Settings");
  const {
    preferences,
    status: preferenceStatus,
    loadError,
    saveStatus,
    saveError,
    lastSavedAt,
    reload,
    setUnitSystem,
    setMotion,
    setSidebarCollapsed,
  } = usePreferences();
  const { summary, clearWorkspace } = useWorkspace();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  const saveLabel =
    preferenceStatus === "loading"
      ? "Reading preferences"
      : saveStatus === "saving"
        ? "Saving…"
        : saveStatus === "error"
          ? "Not saved"
          : lastSavedAt
            ? `Saved ${formatTime(lastSavedAt)}`
            : "Stored locally";

  const handleClear = async () => {
    setClearing(true);
    setClearError(null);

    try {
      await clearWorkspace();
      await reload();
      setCleared(true);
      setConfirmOpen(false);
    } catch (cause: unknown) {
      setClearError(
        cause instanceof Error ? cause.message : "The local workspace could not be cleared.",
      );
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Workspace · Settings"
        title="Settings"
        description="Units, motion, and the local data contract. Changes save immediately to this browser; there is no server to sync."
        meta={
          <>
            <StatusPill tone="local">Local only</StatusPill>
            <span
              className={styles.saveState}
              data-state={saveStatus === "error" ? "error" : saveStatus === "saving" ? "busy" : "idle"}
              role="status"
            >
              {saveLabel}
            </span>
          </>
        }
      />

      {(loadError || saveError) && (
        <Notice tone="danger" title="Preferences could not be persisted" live>
          {saveError ?? loadError}
        </Notice>
      )}

      {cleared && (
        <Notice tone="success" title="Local workspace cleared" live>
          Every vehicle, saved run, and stored preference was removed from this browser. The shell
          now starts from an empty workspace.
        </Notice>
      )}

      <div className={styles.grid}>
        <Panel
          eyebrow="Preferences"
          title="Units and motion"
          description="Stored with the workspace so a return visit behaves the same way."
        >
          <div className={styles.fields}>
            <Select
              label="Unit system"
              value={preferences.unitSystem}
              disabled={preferenceStatus !== "ready"}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "metric" || value === "imperial") setUnitSystem(value);
              }}
              hint="Metric stores SI internally. Imperial converts at the input and display boundary."
            >
              <option value="metric">Metric — kW, N·m, km/h</option>
              <option value="imperial">Imperial — hp, lb·ft, mph</option>
            </Select>

            <Select
              label="Motion"
              value={preferences.motion}
              disabled={preferenceStatus !== "ready"}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "system" || value === "reduce") setMotion(value);
              }}
              hint="Reduce removes transitions and entrance animation even when the operating system allows them."
            >
              <option value="system">Follow system setting</option>
              <option value="reduce">Reduce motion</option>
            </Select>

            <Select
              label="Sidebar"
              value={preferences.sidebarCollapsed ? "collapsed" : "expanded"}
              disabled={preferenceStatus !== "ready"}
              onChange={(event) => setSidebarCollapsed(event.target.value === "collapsed")}
              hint="Below 1280 px the sidebar uses the compact icon rail regardless of this preference."
            >
              <option value="expanded">Expanded labels</option>
              <option value="collapsed">Collapsed icon rail</option>
            </Select>
          </div>

          <p className={styles.fieldNote}>
            Light mode is defined in the token layer but not exposed until every surface and state
            passes contrast review in Phase 11.
          </p>
        </Panel>

        <Panel
          eyebrow="Data"
          title="Local workspace"
          description="One versioned document in this browser. Reads are validated; writes are atomic."
        >
          <dl className={styles.details}>
            <div className={styles.detailRow}>
              <dt>Vehicles</dt>
              <dd className={styles.numeric}>
                {formatCount(summary.vehicleCount)}{" "}
                <span className={styles.muted}>{pluralize(summary.vehicleCount, "record")}</span>
              </dd>
            </div>
            <div className={styles.detailRow}>
              <dt>Saved runs</dt>
              <dd className={styles.numeric}>
                {formatCount(summary.runCount)}{" "}
                <span className={styles.muted}>{pluralize(summary.runCount, "snapshot")}</span>
              </dd>
            </div>
            <div className={styles.detailRow}>
              <dt>Storage used</dt>
              <dd className={styles.numeric}>{formatBytes(summary.storageBytes)}</dd>
            </div>
            <div className={styles.detailRow}>
              <dt>Document</dt>
              <dd>
                <StatusPill tone={summary.isCorrupt ? "error" : summary.hasStoredDocument ? "saved" : "planned"}>
                  {summary.isCorrupt
                    ? "Needs recovery"
                    : summary.hasStoredDocument
                      ? "Readable"
                      : "Empty"}
                </StatusPill>
              </dd>
            </div>
          </dl>

          <div className={styles.dangerZone}>
            <div>
              <h3 className={styles.dangerTitle}>Clear local data</h3>
              <p className={styles.dangerBody}>
                Removes vehicles, saved runs, and preferences from this browser. Export and import
                arrive with the vehicle schema in Phase 03.
              </p>
            </div>
            <Button
              variant="danger"
              onClick={() => {
                setClearError(null);
                setCleared(false);
                setConfirmOpen(true);
              }}
              isLoading={clearing}
            >
              Clear local data
            </Button>
          </div>
        </Panel>
      </div>

      <Panel eyebrow="About" title="Build and model status">
        <div className={styles.about}>
          <dl className={styles.details}>
            <div className={styles.detailRow}>
              <dt>Application</dt>
              <dd className={styles.numeric}>MOTTRIX v{__APP_VERSION__}</dd>
            </div>
            <div className={styles.detailRow}>
              <dt>Shell phase</dt>
              <dd>Phase 02 — application shell</dd>
            </div>
            <div className={styles.detailRow}>
              <dt>Engine</dt>
              <dd>Not implemented — Phase 05</dd>
            </div>
            <div className={styles.detailRow}>
              <dt>Persistence</dt>
              <dd>Browser localStorage behind repository ports</dd>
            </div>
          </dl>

          <div className={styles.disclaimer}>
            <p className={styles.disclaimerTitle}>Engineering disclaimer</p>
            <p className={styles.disclaimerBody}>
              MOTTRIX produces estimates for learning and comparison. It is not a substitute for
              manufacturer figures, homologated testing, or professional vehicle engineering. Where
              a value is derived rather than measured, the interface must say so.
            </p>
            <p className={cx(styles.disclaimerBody, styles.disclaimerMeta)}>
              Stack: React 19 · TypeScript 7 · Vite 8 · React Router 7
            </p>
          </div>
        </div>
      </Panel>

      <ConfirmationDialog
        open={confirmOpen}
        title="Clear the local workspace?"
        description="This removes every vehicle, saved run, and preference stored in this browser. It cannot be undone from inside MOTTRIX."
        confirmLabel="Clear everything"
        cancelLabel="Keep my data"
        tone="danger"
        error={clearError}
        onConfirm={handleClear}
        onCancel={() => {
          setConfirmOpen(false);
          setClearError(null);
        }}
      />
    </div>
  );
}
