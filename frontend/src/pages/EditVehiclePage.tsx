import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { LoadingRegion } from "../components/feedback/LoadingState";
import { Notice } from "../components/feedback/Notice";
import { VehicleNotFound } from "../components/feedback/VehicleNotFound";
import { VehicleForm } from "../components/garage/VehicleForm";
import { ButtonLink } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import type { VehicleInput } from "../services/repositories/types";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useVehicleRecord } from "../hooks/useVehicleRecord";
import { useRepositories } from "../state/RepositoryBundleContext";
import { useWorkspace } from "../state/WorkspaceContext";
import styles from "./VehiclePages.module.css";

export function EditVehiclePage() {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const { vehicles } = useRepositories();
  const { refresh } = useWorkspace();
  const navigate = useNavigate();
  const { status, record, error, reload } = useVehicleRecord(vehicleId);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useDocumentTitle(record ? `Edit ${record.name}` : "Edit vehicle");

  if (status === "loading") {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow="Garage · Edit"
          title="Loading vehicle"
          description="Resolving the record through the configured repository."
        />
        <LoadingRegion label="Reading the vehicle record" lines={5} />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow="Garage · Edit"
          title="Vehicle could not be read"
          description="The repository returned an error. No substitute record was created."
        />
        <Notice tone="danger" title="Repository error" live>
          {error}
        </Notice>
        <div>
          <ButtonLink to="/garage" variant="secondary">
            Back to garage
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (status === "missing" || !record || !vehicleId) {
    return <VehicleNotFound vehicleId={vehicleId ?? "unknown"} />;
  }

  const handleSubmit = async (input: VehicleInput) => {
    setSubmitting(true);
    setSaveError(null);
    try {
      await vehicles.update(vehicleId, input, record.version);
      await refresh();
      navigate(`/vehicles/${vehicleId}`);
    } catch (cause: unknown) {
      setSaveError(
        cause instanceof Error ? cause.message : "The vehicle could not be saved.",
      );
      await reload();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Garage · Edit"
        title={record.name}
        description="Changes create a new record version. Saved simulation snapshots keep the vehicle copy they were run against."
        actions={
          <>
            <ButtonLink to={`/vehicles/${vehicleId}`} variant="primary">
              View vehicle
            </ButtonLink>
            <ButtonLink to="/garage" variant="secondary">
              Back to garage
            </ButtonLink>
          </>
        }
        meta={
          <>
            <span>Version {record.version}</span>
            <span className={styles.dot} aria-hidden="true" />
            <span>Updated {new Date(record.updatedAt).toLocaleString()}</span>
          </>
        }
      />

      {saveError && (
        <Notice tone="danger" title="The vehicle was not saved" live>
          {saveError}
        </Notice>
      )}

      <VehicleForm
        initial={record}
        submitLabel={submitting ? "Saving changes" : "Save changes"}
        submitting={submitting}
        serverError={saveError}
        onSubmit={handleSubmit}
        onCancel={() => navigate(`/vehicles/${vehicleId}`)}
        cancelLabel="Discard and view"
        secondaryActions={
          <ButtonLink to={`/vehicles/${vehicleId}`} variant="ghost">
            Open vehicle
          </ButtonLink>
        }
      />
    </div>
  );
}
