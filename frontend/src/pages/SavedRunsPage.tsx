import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "../components/feedback/EmptyState";
import { LoadingRegion } from "../components/feedback/LoadingState";
import { Notice } from "../components/feedback/Notice";
import { StatusPill } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { Select } from "../components/ui/Field";
import { MetricStrip, type MetricItem } from "../components/ui/MetricStrip";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import type { SimulationModule } from "../engine";
import { formatBytes, formatCount, formatDateTime, formatRelative, pluralize } from "../lib/format";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useRepositories } from "../state/RepositoryBundleContext";
import { useWorkspace } from "../state/WorkspaceContext";
import { DataTable, type DataColumn, type DataRow } from "../simulations/DataTable";
import {
  simulationLabel,
  simulationShortLabel,
} from "../simulations/moduleKeys";
import type {
  PageResult,
  SimulationRunSummary,
} from "../services/repositories/types";
import styles from "./SavedRunsPage.module.css";

type ModuleFilter = "ALL" | SimulationModule;
type LoadStatus = "loading" | "ready" | "error";
const PAGE_SIZE = 20;

const MODULE_FILTERS: readonly SimulationModule[] = [
  "ENGINE_CURVE",
  "GEARBOX",
  "ACCELERATION",
  "BRAKING",
  "FUEL",
  "ROAD",
];

export function SavedRunsPage() {
  useDocumentTitle("Saved runs");
  const { summary } = useWorkspace();
  const { simulations } = useRepositories();

  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>("ALL");
  const [vehicleFilter, setVehicleFilter] = useState("ALL");
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PageResult<SimulationRunSummary> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setStatus("loading");
      try {
        const found = await simulations.list({
          page,
          size: PAGE_SIZE,
          sort: "createdAt",
          direction: "desc",
          ...(moduleFilter === "ALL" ? {} : { type: moduleFilter }),
          ...(vehicleFilter === "ALL" ? {} : { vehicleId: vehicleFilter }),
        });
        if (cancelled) return;
        setResult(found);
        setError(null);
        setStatus("ready");
      } catch (cause: unknown) {
        if (cancelled) return;
        setResult(null);
        setError(
          cause instanceof Error ? cause.message : "Saved runs could not be read.",
        );
        setStatus("error");
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [simulations, moduleFilter, vehicleFilter, page]);

  const resetFilters = () => {
    setModuleFilter("ALL");
    setVehicleFilter("ALL");
    setPage(0);
  };

  const filtered = moduleFilter !== "ALL" || vehicleFilter !== "ALL";
  const items = result?.items ?? [];
  const totalPages = result?.totalPages ?? 0;

  const metrics: MetricItem[] = [
    {
      id: "runs",
      label: "Saved runs",
      value: formatCount(summary.runCount),
      context: `${pluralize(summary.runCount, "snapshot")} in this workspace`,
    },
    {
      id: "filtered",
      label: "Matching this view",
      value: result ? formatCount(result.totalElements) : "—",
      context: filtered ? "Filters applied" : "All snapshots",
    },
    {
      id: "storage",
      label: "Storage used",
      value: formatBytes(summary.storageBytes),
      context: "Workspace document",
    },
    {
      id: "activity",
      label: "Last activity",
      value: summary.recentActivity ? formatRelative(summary.recentActivity.at) : "None",
      size: "text",
      context: summary.recentActivity?.label ?? "No runs or vehicle edits yet",
    },
  ];

  const columns: readonly DataColumn[] = [
    { key: "module", label: "Module" },
    { key: "vehicle", label: "Vehicle" },
    { key: "saved", label: "Saved" },
    { key: "status", label: "Status" },
    { key: "versions", label: "Engine / model" },
    { key: "open", label: "" },
  ];
  const rows: DataRow[] = items.map((run) => ({
    key: run.id,
    cells: {
      module: (
        <>
          <span className={styles.module}>{simulationShortLabel(run.simulationType)}</span>
          <span className={styles.model}>{run.simulationType}</span>
        </>
      ),
      vehicle: (
        <Link to={`/vehicles/${run.vehicleId}`} className={styles.vehicleLink}>
          {run.vehicleName}
        </Link>
      ),
      saved: (
        <>
          <span>{formatRelative(run.createdAt)}</span>
          <span className={styles.model}>{formatDateTime(run.createdAt)}</span>
        </>
      ),
      status: (
        <StatusPill tone={run.ok ? "saved" : "error"}>
          {run.ok ? "Computed" : "Rejected"}
        </StatusPill>
      ),
      versions: (
        <span className={styles.versions}>
          {run.engineVersion} / {run.modelVersion}
        </span>
      ),
      open: (
        <Link to={`/runs/${run.id}`} className={styles.openLink}>
          Open snapshot
        </Link>
      ),
    },
  }));

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Workspace · Results"
        title="Saved runs"
        description="Every snapshot keeps the exact inputs, computed results, units, engine version, and a copy of the vehicle together so a later comparison stays honest."
        actions={
          <ButtonLink to="/simulations" variant="secondary">
            Open a module
          </ButtonLink>
        }
        meta={
          <>
            <StatusPill tone={summary.isCorrupt ? "error" : "saved"}>
              {summary.isCorrupt ? "Workspace needs recovery" : "Immutable snapshots"}
            </StatusPill>
            <span>{formatCount(summary.runCount)} stored</span>
          </>
        }
      />

      {summary.isCorrupt && (
        <Notice tone="warning" title="The stored workspace cannot be read">
          Saved runs are withheld rather than guessed. Open Settings to clear or recover the local
          document.
        </Notice>
      )}

      <MetricStrip items={metrics} />

      <Panel
        eyebrow="Library"
        title="Run history"
        description="Newest first. Results are read back verbatim from the repository; nothing on this page is recomputed."
        actions={
          filtered ? (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
      >
        <div className={styles.filters}>
          <Select
            id="filter-module"
            label="Module"
            value={moduleFilter}
            onChange={(event) => {
              setModuleFilter(event.target.value as ModuleFilter);
              setPage(0);
            }}
          >
            <option value="ALL">All modules</option>
            {MODULE_FILTERS.map((model) => (
              <option key={model} value={model}>
                {simulationLabel(model)}
              </option>
            ))}
          </Select>

          <Select
            id="filter-vehicle"
            label="Vehicle"
            value={vehicleFilter}
            onChange={(event) => {
              setVehicleFilter(event.target.value);
              setPage(0);
            }}
          >
            <option value="ALL">All vehicles</option>
            {summary.vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.name}
              </option>
            ))}
          </Select>
        </div>

        {status === "loading" && <LoadingRegion label="Reading saved runs" lines={5} />}

        {status === "error" && (
          <Notice tone="danger" title="Saved runs could not be read" live>
            {error}
          </Notice>
        )}

        {status === "ready" && items.length === 0 && (
          <EmptyState
            plain
            icon="runs"
            title={filtered ? "No runs match these filters" : "No saved runs yet"}
            description={
              filtered
                ? "No snapshot in this workspace matches the selected module and vehicle. Clear the filters to see everything that is stored."
                : "Run any module, then choose Save snapshot. The result, its exact inputs, and the vehicle copy will appear here."
            }
            actions={
              filtered ? (
                <Button variant="secondary" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : (
                <>
                  <ButtonLink to="/simulations" variant="secondary">
                    Open a module
                  </ButtonLink>
                  <ButtonLink to="/garage" variant="ghost">
                    Choose a vehicle
                  </ButtonLink>
                </>
              )
            }
          />
        )}

        {status === "ready" && items.length > 0 && (
          <>
            <DataTable caption="Saved simulation runs" columns={columns} rows={rows} />
            {totalPages > 1 && (
              <div className={styles.pagination}>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                >
                  Previous
                </Button>
                <span className={styles.pageCount}>
                  Page {page + 1} of {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </Panel>

      <Panel eyebrow="Contract" title="What every snapshot contains">
        <ul className={styles.list}>
          <li>Every input that influenced the result, including units and road condition.</li>
          <li>The computed output at full precision, not only the displayed rounding.</li>
          <li>The engine and model version that produced the run.</li>
          <li>The vehicle identifier and a complete copy of the configuration used.</li>
          <li>The timestamp, input hash, and snapshot schema version.</li>
        </ul>
        <p className={styles.note}>
          This contract is why saved runs stay comparable after the engine evolves. The snapshot is
          written once and never edited; reproducing a run creates a new envelope.
        </p>
      </Panel>
    </div>
  );
}
