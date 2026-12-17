import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { EmptyState } from "../components/feedback/EmptyState";
import { LoadingRegion } from "../components/feedback/LoadingState";
import { Notice } from "../components/feedback/Notice";
import { VehicleNotFound } from "../components/feedback/VehicleNotFound";
import { Badge, StatusPill } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { ConfirmationDialog } from "../components/ui/ConfirmationDialog";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { SectionHeader } from "../components/ui/SectionHeader";
import { MODULE_BY_KEY, SIMULATION_MODULES } from "../content/modules";
import { validateVehicleConfig } from "../engine";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useVehicleRecord } from "../hooks/useVehicleRecord";
import { formatDateTime, formatRelative } from "../lib/format";
import { useRepositories } from "../state/RepositoryBundleContext";
import { useWorkspace } from "../state/WorkspaceContext";
import type { SimulationRunSummary } from "../services/repositories/types";
import styles from "./VehiclePages.module.css";

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.specRow}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function VehicleDetailPage() {
  const { vehicleId } = useParams<{ vehicleId: string }>();
  const { vehicles, simulations } = useRepositories();
  const { summary, refresh, setActiveVehicle } = useWorkspace();
  const navigate = useNavigate();
  const { status, record, error } = useVehicleRecord(vehicleId);
  const [runs, setRuns] = useState<SimulationRunSummary[]>([]);
  const [runsError, setRunsError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);
  const [dialog, setDialog] = useState<"clone" | "delete" | null>(null);

  useDocumentTitle(record ? record.name : "Vehicle");

  useEffect(() => {
    if (!vehicleId) return;
    let cancelled = false;
    simulations
      .listByVehicle(vehicleId)
      .then((items) => {
        if (!cancelled) {
          setRuns(items);
          setRunsError(null);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setRunsError(
            cause instanceof Error ? cause.message : "Saved runs could not be read.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [simulations, vehicleId]);

  if (status === "loading") {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow="Garage · Vehicle"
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
          eyebrow="Garage · Vehicle"
          title="Vehicle could not be read"
          description="The repository returned an error."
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

  const isActive = summary.activeVehicle?.id === record.id;
  const validation = validateVehicleConfig(record);

  const handleActivate = async () => {
    setActivating(true);
    setActionError(null);
    try {
      await setActiveVehicle(record.id);
    } catch (cause: unknown) {
      setActionError(
        cause instanceof Error ? cause.message : "The active vehicle could not be changed.",
      );
    } finally {
      setActivating(false);
    }
  };

  const handleClone = async () => {
    setActionError(null);
    try {
      const clone = await vehicles.clone(record.id);
      await refresh();
      setDialog(null);
      navigate(`/vehicles/${clone.id}`);
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : "The vehicle could not be cloned.");
      setDialog(null);
    }
  };

  const handleDelete = async () => {
    setActionError(null);
    try {
      await vehicles.remove(record.id);
      await refresh();
      setDialog(null);
      navigate("/garage");
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : "The vehicle could not be deleted.");
      setDialog(null);
    }
  };

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Garage · Vehicle"
        title={record.name}
        description={`${record.manufacturer} · ${record.model}`}
        actions={
          <>
            {!isActive && (
              <Button variant="primary" isLoading={activating} onClick={() => void handleActivate()}>
                Set active
              </Button>
            )}
            <ButtonLink to={`/vehicles/${record.id}/edit`} variant="secondary">
              Edit
            </ButtonLink>
            <ButtonLink to={`/garage?next=engine`} variant="ghost">
              Add another
            </ButtonLink>
          </>
        }
        meta={
          <>
            <span>Version {record.version}</span>
            <span className={styles.dot} aria-hidden="true" />
            <span>Updated {formatRelative(record.updatedAt)}</span>
            {isActive && <StatusPill tone="saved">Active vehicle</StatusPill>}
          </>
        }
      />

      {actionError && (
        <Notice tone="danger" title="The action could not be completed" live>
          {actionError}
        </Notice>
      )}

      {!validation.valid ? (
        <Notice tone="danger" title="This record does not pass engine validation">
          <ul className={styles.errorList}>
            {validation.errors.map((entry, index) => (
              <li key={`${entry.code}-${index}`}>{entry.message}</li>
            ))}
          </ul>
        </Notice>
      ) : validation.warnings.length > 0 ? (
        <Notice tone="warning" title="Engine validation passed with warnings">
          <ul className={styles.errorList}>
            {validation.warnings.map((entry, index) => (
              <li key={`${entry.code}-${index}`}>{entry.message}</li>
            ))}
          </ul>
        </Notice>
      ) : (
        <Notice tone="success" title="Engine validation passed">
          Every field the solvers consume resolves to a coherent configuration.
        </Notice>
      )}

      <section aria-labelledby="run-module-heading">
        <SectionHeader
          id="run-module-heading"
          index="01"
          title="Run a simulation"
          description="Each module consumes this vehicle's exact specification. Parameters are entered per run; snapshots preserve both."
        />
        <div className={styles.moduleGrid}>
          {SIMULATION_MODULES.map((module) => (
            <ButtonLink
              key={module.key}
              to={`/vehicles/${record.id}/${module.key}`}
              variant="secondary"
              className={styles.moduleLink}
            >
              {module.name}
            </ButtonLink>
          ))}
        </div>
      </section>

      <section aria-labelledby="spec-heading">
        <SectionHeader
          id="spec-heading"
          index="02"
          title="Specification"
          description="Values exactly as stored. Units are SI."
        />
        <div className={styles.specGrid}>
          <Panel title="Engine" density="compact">
            <dl className={styles.specList}>
              <SpecRow label="Idle" value={`${record.engine.idleRpm} rpm`} />
              <SpecRow label="Redline" value={`${record.engine.redlineRpm} rpm`} />
              <SpecRow label="Peak power" value={`${record.engine.peakPowerKw} kW @ ${record.engine.peakPowerRpm} rpm`} />
              <SpecRow label="Peak torque" value={`${record.engine.peakTorqueNm} N·m @ ${record.engine.peakTorqueRpm} rpm`} />
              <SpecRow
                label="Torque curve"
                value={
                  record.engine.torqueCurve && record.engine.torqueCurve.length > 0
                    ? `${record.engine.torqueCurve.length} measured points`
                    : "Derived from nameplate peaks"
                }
              />
            </dl>
          </Panel>

          <Panel title="Transmission" density="compact">
            <dl className={styles.specList}>
              <SpecRow
                label="Ratios"
                value={record.transmission.gearRatios.map((ratio) => ratio.toFixed(3)).join(" · ")}
              />
              <SpecRow label="Final drive" value={String(record.transmission.finalDrive)} />
              <SpecRow label="Efficiency" value={`${(record.transmission.efficiency * 100).toFixed(1)} %`} />
              <SpecRow label="Shift time" value={`${record.transmission.shiftTimeMs} ms`} />
              <SpecRow label="Drivetrain" value={record.drivetrain} />
            </dl>
          </Panel>

          <Panel title="Chassis and tires" density="compact">
            <dl className={styles.specList}>
              <SpecRow label="Test mass" value={`${record.massKg} kg`} />
              <SpecRow label="Wheelbase" value={`${record.dynamics.wheelbaseM} m`} />
              <SpecRow label="CG height" value={`${record.dynamics.cgHeightM} m`} />
              <SpecRow label="Drive-axle share" value={`${(record.dynamics.driveAxleShare * 100).toFixed(0)} %`} />
              <SpecRow label="Rolling resistance" value={String(record.tires.rollingResistanceCoefficient)} />
              <SpecRow label="Longitudinal grip" value={`μ ${record.tires.longitudinalMu}`} />
            </dl>
          </Panel>

          <Panel title="Aero, wheels, and fuel" density="compact">
            <dl className={styles.specList}>
              <SpecRow label="Drag coefficient" value={`Cd ${record.aero.dragCoefficient}`} />
              <SpecRow label="Frontal area" value={`${record.aero.frontalAreaM2} m²`} />
              <SpecRow label="Air density" value={`${record.aero.airDensityKgM3} kg/m³`} />
              <SpecRow label="Rolling radius" value={`${record.wheels.rollingRadiusM} m`} />
              <SpecRow label="Wheel inertia" value={`${record.wheels.wheelInertiaKgm2} kg·m²`} />
              <SpecRow label="Fuel" value={`${record.fuel.type} · ${record.fuel.tankCapacityL} L`} />
            </dl>
          </Panel>
        </div>
      </section>

      <Panel
        eyebrow="History"
        title="Saved runs for this vehicle"
        description="Immutable snapshots that reference this vehicle. They keep the vehicle copy used at run time."
        actions={
          runs.length > 0 ? <Badge tone="neutral">{runs.length} saved</Badge> : undefined
        }
      >
        {runsError ? (
          <Notice tone="danger" title="Saved runs could not be read">
            {runsError}
          </Notice>
        ) : runs.length === 0 ? (
          <EmptyState
            compact
            icon="runs"
            title="No saved runs yet"
            description="Run a module and save the snapshot to keep its inputs, envelope, and versions."
          />
        ) : (
          <ul className={styles.runList}>
            {runs.map((run) => (
              <li key={run.id} className={styles.runItem}>
                <div>
                  <p className={styles.runTitle}>
                    {MODULE_BY_KEY[moduleKeyFor(run)].name}
                    <StatusTone ok={run.ok} />
                  </p>
                  <p className={styles.runMeta}>
                    {formatDateTime(run.createdAt)} · model {run.modelVersion} · engine{" "}
                    {run.engineVersion}
                  </p>
                </div>
                <ButtonLink to={`/runs/${run.id}`} variant="ghost" size="sm">
                  Open snapshot
                </ButtonLink>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel eyebrow="Record actions" title="Manage this vehicle" density="compact">
        <div className={styles.actionRow}>
          <Button variant="secondary" onClick={() => setDialog("clone")}>
            Clone vehicle
          </Button>
          <Button variant="danger" onClick={() => setDialog("delete")}>
            Delete vehicle
          </Button>
          <span className={styles.actionNote}>
            Deleting also removes this vehicle&apos;s saved runs. Snapshots are immutable, so cloning
            is the safe way to try changes.
          </span>
        </div>
      </Panel>

      <ConfirmationDialog
        open={dialog === "clone"}
        title="Clone this vehicle?"
        description="A new record is created with the same values and a fresh identifier. Saved runs are not copied."
        confirmLabel="Clone vehicle"
        onConfirm={handleClone}
        onCancel={() => setDialog(null)}
      />

      <ConfirmationDialog
        open={dialog === "delete"}
        tone="danger"
        title="Delete this vehicle?"
        description={`${record.name} and every saved run for it will be removed. This cannot be undone.`}
        confirmLabel="Delete vehicle"
        onConfirm={handleDelete}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}

function moduleKeyFor(run: SimulationRunSummary): keyof typeof MODULE_BY_KEY {
  const map: Record<string, keyof typeof MODULE_BY_KEY> = {
    ENGINE_CURVE: "engine",
    GEARBOX: "gearbox",
    ACCELERATION: "acceleration",
    BRAKING: "braking",
    FUEL: "fuel",
    ROAD: "road",
  };
  return map[run.simulationType] ?? "engine";
}

function StatusTone({ ok }: { ok: boolean }) {
  return ok ? <StatusPill tone="saved">Engine success</StatusPill> : <StatusPill tone="error">Failed</StatusPill>;
}
