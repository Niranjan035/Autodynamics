import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { VehicleForm } from "../components/garage/VehicleForm";
import { ButtonLink } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { Notice } from "../components/feedback/Notice";
import { Badge } from "../components/ui/Badge";
import { REFERENCE_PRESETS, REFERENCE_PRESET_DISCLAIMER } from "../engine";
import type { VehicleInput } from "../services/repositories/types";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { isModuleKey } from "../content/modules";
import { useRepositories } from "../state/RepositoryBundleContext";
import { useWorkspace } from "../state/WorkspaceContext";
import { blankVehicleDraft } from "../components/garage/vehicleFormModel";
import styles from "./VehiclePages.module.css";

const BLANK_KEY = "blank";

export function NewVehiclePage() {
  useDocumentTitle("New vehicle");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { vehicles } = useRepositories();
  const { setActiveVehicle, refresh } = useWorkspace();
  const [presetKey, setPresetKey] = useState<string>(BLANK_KEY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextParam = params.get("next") ?? undefined;
  const nextModule = isModuleKey(nextParam) ? nextParam : null;
  const preset = REFERENCE_PRESETS.find((entry) => entry.id === presetKey) ?? null;
  const initial = preset ?? blankVehicleDraft();

  const handleSubmit = async (input: VehicleInput) => {
    setSubmitting(true);
    setError(null);
    try {
      const created = await vehicles.create(input);
      await setActiveVehicle(created.id);
      await refresh();
      navigate(`/vehicles/${created.id}${nextModule ? `/${nextModule}` : ""}`);
    } catch (cause: unknown) {
      setError(
        cause instanceof Error ? cause.message : "The vehicle could not be created.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Garage · New"
        title="Create a vehicle"
        description="Start from a fictional reference baseline or a blank engineering draft, then adjust every parameter the engine consumes."
        actions={
          <ButtonLink to="/garage" variant="secondary">
            Back to garage
          </ButtonLink>
        }
        meta={
          <>
            <span>Validated by the canonical engine</span>
            <span className={styles.dot} aria-hidden="true" />
            <span>Saved through the configured repository</span>
          </>
        }
      />

      <Panel
        eyebrow="Starting point"
        title="Reference baseline"
        description="Reference presets are fictional engineering configurations, not manufacturer or measured data."
      >
        <div className={styles.presetGrid}>
          <button
            type="button"
            className={styles.preset}
            data-selected={presetKey === BLANK_KEY || undefined}
            onClick={() => setPresetKey(BLANK_KEY)}
          >
            <span className={styles.presetHead}>
              <span className={styles.presetName}>Blank engineering draft</span>
              {presetKey === BLANK_KEY && <Badge tone="accent">Selected</Badge>}
            </span>
            <span className={styles.presetMeta}>
              A coherent generic configuration with every field populated. Replace the values with
              your own.
            </span>
          </button>

          {REFERENCE_PRESETS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={styles.preset}
              data-selected={presetKey === entry.id || undefined}
              onClick={() => setPresetKey(entry.id)}
            >
              <span className={styles.presetHead}>
                <span className={styles.presetName}>{entry.name}</span>
                {presetKey === entry.id && <Badge tone="accent">Selected</Badge>}
              </span>
              <span className={styles.presetMeta}>
                {entry.manufacturer} · {entry.model}
              </span>
              <span className={styles.presetSpecs}>
                <span>{entry.drivetrain}</span>
                <span>{entry.engine.peakPowerKw} kW</span>
                <span>{entry.engine.peakTorqueNm} N·m</span>
                <span>{entry.massKg} kg</span>
              </span>
            </button>
          ))}
        </div>

        <Notice tone="info" title="Preset provenance">
          {REFERENCE_PRESET_DISCLAIMER}
        </Notice>

        {presetKey !== BLANK_KEY && (
          <p className={styles.presetHint}>
            Selecting a different baseline replaces the form contents. Save the current draft first
            if you have already made edits.
          </p>
        )}
      </Panel>

      {error && (
        <Notice tone="danger" title="The vehicle was not created" live>
          {error}
        </Notice>
      )}

      <VehicleForm
        key={presetKey}
        initial={initial}
        submitLabel={submitting ? "Creating vehicle" : "Save vehicle"}
        submitting={submitting}
        serverError={error}
        onSubmit={handleSubmit}
        onCancel={() => navigate("/garage")}
        cancelLabel="Cancel"
      />

      {preset && (
        <p className={styles.footnote}>
          {preset.name} is a fictional baseline. Its values are internally consistent, not
          homologated or measured.
        </p>
      )}
    </div>
  );
}
