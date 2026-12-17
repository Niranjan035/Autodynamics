import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { EmptyState } from "../components/feedback/EmptyState";
import { LoadingRegion } from "../components/feedback/LoadingState";
import { Notice } from "../components/feedback/Notice";
import { Badge, StatusPill } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { ConfirmationDialog } from "../components/ui/ConfirmationDialog";
import { MetricStrip, type MetricItem } from "../components/ui/MetricStrip";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { formatDateTime, formatRelative } from "../lib/format";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useRepositories } from "../state/RepositoryBundleContext";
import { useWorkspace } from "../state/WorkspaceContext";
import { DataTable, type DataColumn, type DataRow } from "../simulations/DataTable";
import { num } from "../simulations/format";
import {
  moduleKeyForSimulation,
  simulationLabel,
  simulationShortLabel,
} from "../simulations/moduleKeys";
import { SimulationResults } from "../simulations/SimulationResults";
import type { SimulationRun } from "../services/repositories/types";
import styles from "./RunDetailPage.module.css";

type LoadStatus = "loading" | "ready" | "missing" | "error";

export function RunDetailPage() {
  const { runId } = useParams<{ runId: string }>();
  const navigate = useNavigate();
  const { simulations } = useRepositories();
  const { refresh } = useWorkspace();

  const [status, setStatus] = useState<LoadStatus>("loading");
  const [run, setRun] = useState<SimulationRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useDocumentTitle(
    run ? `${simulationLabel(run.simulationType)} snapshot` : "Saved run",
  );

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!runId) {
        setStatus("missing");
        return;
      }
      setStatus("loading");
      try {
        const found = await simulations.get(runId);
        if (cancelled) return;
        setRun(found);
        setError(null);
        setStatus(found ? "ready" : "missing");
      } catch (cause: unknown) {
        if (cancelled) return;
        setRun(null);
        setError(
          cause instanceof Error ? cause.message : "The snapshot could not be read.",
        );
        setStatus("error");
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [runId, simulations]);

  const handleDelete = async () => {
    if (!run) return;
    try {
      await simulations.remove(run.id);
      await refresh();
      navigate("/runs", { replace: true });
    } catch (cause: unknown) {
      setDeleteError(
        cause instanceof Error ? cause.message : "The snapshot could not be deleted.",
      );
    }
  };

  if (status === "loading") {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow="Workspace · Snapshot"
          title="Saved run"
          description="Reading the immutable envelope from the configured repository."
        />
        <LoadingRegion label="Reading the saved simulation snapshot" lines={6} />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow="Workspace · Snapshot"
          title="Saved run"
          description="The snapshot could not be read."
        />
        <Notice tone="danger" title="Repository error" live>
          {error}
        </Notice>
        <div>
          <ButtonLink to="/runs" variant="secondary">
            Back to saved runs
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (status === "missing" || !run) {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow="Workspace · Snapshot"
          title="Snapshot not found"
          description="No saved run exists with this identifier in the configured repository."
        />
        <Panel flush>
          <EmptyState
            plain
            icon="runs"
            title="This snapshot is not available"
            description="The run may have been deleted, or it lives in a different workspace. Nothing was reconstructed or guessed."
            actions={
              <>
                <ButtonLink to="/runs" variant="secondary">
                  Browse saved runs
                </ButtonLink>
                <ButtonLink to="/simulations" variant="ghost">
                  Open a module
                </ButtonLink>
              </>
            }
          />
        </Panel>
      </div>
    );
  }

  const moduleKey = moduleKeyForSimulation(run.simulationType);
  const simulation = simulationLabel(run.simulationType);

  const metrics: MetricItem[] = [
    {
      id: "module",
      label: "Module",
      value: simulationShortLabel(run.simulationType),
      size: "text",
      context: `Model ${run.envelope.meta.model}`,
    },
    {
      id: "vehicle",
      label: "Vehicle",
      value: run.vehicleName,
      size: "text",
      context: "Snapshot copy, not the live record",
    },
    {
      id: "saved",
      label: "Saved",
      value: formatRelative(run.createdAt),
      size: "text",
      context: formatDateTime(run.createdAt),
    },
    {
      id: "versions",
      label: "Engine",
      value: run.engineVersion,
      size: "text",
      context: `Model version ${run.modelVersion}`,
    },
  ];

  const identityColumns: readonly DataColumn[] = [
    { key: "quantity", label: "Field" },
    { key: "value", label: "Value" },
  ];
  const identityRows: DataRow[] = [
    { key: "runId", cells: { quantity: "Run id", value: run.id } },
    { key: "simulationId", cells: { quantity: "Simulation id", value: run.simulationId } },
    {
      key: "model",
      cells: {
        quantity: "Model",
        value: `${run.envelope.meta.model} · v${run.modelVersion}`,
      },
    },
    { key: "engine", cells: { quantity: "Engine version", value: run.engineVersion } },
    {
      key: "schema",
      cells: { quantity: "Snapshot schema", value: `v${run.schemaVersion}` },
    },
    { key: "hash", cells: { quantity: "Input hash", value: run.inputHash || "—" } },
    {
      key: "createdAt",
      cells: { quantity: "Created", value: formatDateTime(run.createdAt) },
    },
  ];

  const snapshot = run.vehicleSnapshot;
  const vehicleColumns: readonly DataColumn[] = [
    { key: "quantity", label: "Field" },
    { key: "value", label: "Value", numeric: true },
    { key: "unit", label: "Unit" },
  ];
  const vehicleRows: DataRow[] = [
    { key: "name", cells: { quantity: "Name", value: snapshot.name, unit: "" } },
    {
      key: "vehicleId",
      cells: { quantity: "Vehicle id", value: run.vehicleId, unit: "" },
    },
    {
      key: "mass",
      cells: { quantity: "Mass", value: num(snapshot.massKg, 0), unit: "kg" },
    },
    {
      key: "drivetrain",
      cells: { quantity: "Drivetrain", value: snapshot.drivetrain, unit: "" },
    },
    {
      key: "power",
      cells: {
        quantity: "Peak power",
        value: num(snapshot.engine.peakPowerKw, 1),
        unit: "kW",
      },
    },
    {
      key: "torque",
      cells: {
        quantity: "Peak torque",
        value: num(snapshot.engine.peakTorqueNm, 1),
        unit: "N·m",
      },
    },
    {
      key: "gears",
      cells: {
        quantity: "Gears",
        value: String(snapshot.transmission.gearRatios.length),
        unit: "",
      },
    },
    {
      key: "finalDrive",
      cells: {
        quantity: "Final drive",
        value: num(snapshot.transmission.finalDrive, 2),
        unit: ":1",
      },
    },
    {
      key: "grip",
      cells: {
        quantity: "Longitudinal grip",
        value: num(snapshot.tires.longitudinalMu, 2),
        unit: "μ",
      },
    },
    {
      key: "drag",
      cells: {
        quantity: "Drag coefficient",
        value: num(snapshot.aero.dragCoefficient, 2),
        unit: "Cd",
      },
    },
    {
      key: "area",
      cells: {
        quantity: "Frontal area",
        value: num(snapshot.aero.frontalAreaM2, 2),
        unit: "m²",
      },
    },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Workspace · Snapshot"
        title={`${simulation} snapshot`}
        description="An immutable record of one engine invocation: the result, the exact normalized inputs, the versions, and a copy of the vehicle that produced it."
        meta={
          <>
            <StatusPill tone={run.ok ? "saved" : "error"}>
              {run.ok ? "Successful run" : "Engine rejected run"}
            </StatusPill>
            <Badge tone="neutral">{simulation}</Badge>
            <span>Saved {formatDateTime(run.createdAt)}</span>
          </>
        }
        actions={
          <>
            <ButtonLink
              to={`/vehicles/${run.vehicleId}/${moduleKey}?run=${run.id}`}
              variant="primary"
            >
              Reproduce in simulator
            </ButtonLink>
            <ButtonLink to={`/vehicles/${run.vehicleId}`} variant="secondary">
              Open vehicle
            </ButtonLink>
            <Button variant="danger" onClick={() => setConfirming(true)}>
              Delete
            </Button>
          </>
        }
      />

      {!run.ok && (
        <Notice tone="warning" title="The engine rejected this configuration">
          This snapshot preserves a failed envelope. Its diagnostics are shown below, but no result
          values exist to compare or chart.
        </Notice>
      )}

      <MetricStrip items={metrics} />

      <SimulationResults moduleKey={moduleKey} envelope={run.envelope} heading={false} />

      <div className={styles.snapshotGrid}>
        <Panel
          eyebrow="Identity"
          title="Snapshot record"
          description="Stored identifiers and versions are shown exactly as persisted."
          density="compact"
        >
          <DataTable
            caption="Snapshot identity"
            columns={identityColumns}
            rows={identityRows}
          />
        </Panel>

        <Panel
          eyebrow="Vehicle"
          title="Configuration used for this run"
          description="A copy taken when the snapshot was saved. Later edits to the vehicle do not change this record."
          density="compact"
        >
          <DataTable
            caption="Vehicle snapshot"
            columns={vehicleColumns}
            rows={vehicleRows}
          />
        </Panel>
      </div>

      <ConfirmationDialog
        open={confirming}
        title="Delete this snapshot?"
        description="The saved run is removed from the repository. The vehicle and every other run stay untouched. This cannot be undone."
        confirmLabel="Delete snapshot"
        tone="danger"
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => {
          setConfirming(false);
          setDeleteError(null);
        }}
      />
    </div>
  );
}
