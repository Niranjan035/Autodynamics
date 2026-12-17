import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { Badge, StatusPill } from "../components/ui/Badge";
import { ButtonLink } from "../components/ui/Button";
import { EmptyState } from "../components/feedback/EmptyState";
import { LoadingRegion } from "../components/feedback/LoadingState";
import { Notice } from "../components/feedback/Notice";
import { MetricStrip, type MetricItem } from "../components/ui/MetricStrip";
import { ModuleCard } from "../components/modules/ModuleCard";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { SectionHeader } from "../components/ui/SectionHeader";
import { Icon } from "../components/ui/Icon";
import { SIMULATION_MODULES } from "../content/modules";
import { GETTING_STARTED, PRODUCT_COPY } from "../content/product";
import { formatBytes, formatCount, formatRelative, pluralize } from "../lib/format";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useRepositories } from "../state/RepositoryBundleContext";
import { useWorkspace } from "../state/WorkspaceContext";
import { simulationLabel, simulationShortLabel } from "../simulations/moduleKeys";
import type { SimulationRunSummary } from "../services/repositories/types";
import styles from "./DashboardPage.module.css";

const STEP_LINKS: Record<string, string> = {
  vehicle: "/garage/new",
  run: "/simulations",
  read: "/learn",
  save: "/runs",
};

const STEP_ACTIONS: Record<string, string> = {
  vehicle: "Create a vehicle",
  run: "Open modules",
  read: "Open Learn",
  save: "View saved runs",
};

export function DashboardPage() {
  useDocumentTitle("Cockpit");
  const { summary, status, error } = useWorkspace();
  const { simulations } = useRepositories();

  const [recentRuns, setRecentRuns] = useState<SimulationRunSummary[] | null>(null);
  const [recentError, setRecentError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const page = await simulations.list({ size: 5, sort: "createdAt", direction: "desc" });
        if (cancelled) return;
        setRecentRuns(page.items);
        setRecentError(null);
      } catch (cause: unknown) {
        if (cancelled) return;
        setRecentRuns([]);
        setRecentError(
          cause instanceof Error ? cause.message : "Recent runs could not be read.",
        );
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [simulations, summary.runCount]);

  const loading = status === "loading";
  const active = summary.activeVehicle;
  const activity = summary.recentActivity;

  const metrics: MetricItem[] = [
    {
      id: "vehicles",
      label: "Vehicles",
      value: loading ? "—" : formatCount(summary.vehicleCount),
      context:
        summary.vehicleCount === 1 ? "One vehicle in this workspace" : "Stored in this browser",
    },
    {
      id: "runs",
      label: "Saved runs",
      value: loading ? "—" : formatCount(summary.runCount),
      context: `${pluralize(summary.runCount, "Snapshot")} of computed results`,
    },
    {
      id: "active",
      label: "Active vehicle",
      value: loading ? "Reading…" : (active?.name ?? "None selected"),
      size: "text",
      accent: Boolean(active),
      context: active ? "Used as the default module context" : "Select one from the garage",
    },
    {
      id: "activity",
      label: "Last activity",
      value: loading ? "—" : activity ? formatRelative(activity.at) : "No activity",
      size: "text",
      context: activity ? activity.label : "Nothing has been saved yet",
    },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Cockpit · Overview"
        title="Welcome to MOTTRIX"
        description={PRODUCT_COPY.description}
        meta={
          <>
            <StatusPill tone="local">Local-first</StatusPill>
            <span>Application shell · Phase 02</span>
            <span className={styles.separator} aria-hidden="true" />
            <span>{PRODUCT_COPY.localOnly}</span>
          </>
        }
        actions={
          <>
            <ButtonLink to="/garage/new" variant="primary">
              Add a vehicle
            </ButtonLink>
            <ButtonLink to="/simulations" variant="secondary">
              Explore modules
            </ButtonLink>
          </>
        }
      />

      {error && (
        <Notice tone="danger" title="The local workspace could not be read" live>
          {error} Settings still works, and no stored data was changed.
        </Notice>
      )}

      {summary.isCorrupt && (
        <Notice
          tone="warning"
          title="The stored workspace could not be parsed"
          action={
            <ButtonLink to="/settings" variant="secondary" size="sm">
              Open data settings
            </ButtonLink>
          }
        >
          MOTTRIX is showing an empty workspace instead of guessing at damaged records. Export or
          clear the stored data from Settings.
        </Notice>
      )}

      <MetricStrip items={metrics} />

      <div className={styles.grid}>
        <Panel
          eyebrow="Workspace"
          title="Your local context"
          description="A summary read directly from this browser. Nothing leaves the device."
          actions={
            <ButtonLink to="/garage" variant="ghost" size="sm">
              Open garage
            </ButtonLink>
          }
        >
          {loading ? (
            <LoadingRegion label="Reading the local workspace" lines={5} />
          ) : (
            <dl className={styles.details}>
              <div className={styles.detailRow}>
                <dt>Active vehicle</dt>
                <dd>{active?.name ?? "None selected"}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Most recent vehicle</dt>
                <dd>{summary.lastUsedVehicle?.name ?? "—"}</dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Recent activity</dt>
                <dd>
                  {activity ? (
                    <>
                      <span>{activity.label}</span>
                      <span className={styles.muted}>{formatRelative(activity.at)}</span>
                    </>
                  ) : (
                    "No saved activity yet"
                  )}
                </dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Storage used</dt>
                <dd className={styles.numeric}>
                  {formatBytes(summary.storageBytes)}
                  <span className={styles.muted}>
                    {summary.hasStoredDocument ? "local document" : "empty workspace"}
                  </span>
                </dd>
              </div>
              <div className={styles.detailRow}>
                <dt>Data health</dt>
                <dd>
                  <StatusPill tone={summary.isCorrupt ? "error" : "saved"}>
                    {summary.isCorrupt ? "Needs recovery" : "Readable"}
                  </StatusPill>
                </dd>
              </div>
            </dl>
          )}
        </Panel>

        <Panel
          eyebrow="Orientation"
          title="Getting started"
          description="The intended path through MOTTRIX, with the current state stated honestly."
        >
          <ol className={styles.steps}>
            {GETTING_STARTED.map((step, index) => (
              <li key={step.id} className={styles.step}>
                <span className={styles.stepIndex} aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className={styles.stepCopy}>
                  <div className={styles.stepTop}>
                    <h3 className={styles.stepTitle}>{step.title}</h3>
                    <Badge tone={step.status === "Available" ? "success" : "neutral"}>
                      {step.status}
                    </Badge>
                  </div>
                  <p className={styles.stepBody}>{step.body}</p>
                  <ButtonLink
                    to={STEP_LINKS[step.id] ?? "/simulations"}
                    variant="link"
                    className={styles.stepLink}
                  >
                    {STEP_ACTIONS[step.id] ?? "Open"}
                  </ButtonLink>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      <section className={styles.section} aria-labelledby="modules-heading">
        <SectionHeader
          id="modules-heading"
          index="01"
          title="Engineering modules"
          description="Six questions, one vehicle context. Each module states its inputs, runs the canonical TypeScript engine, and reports the result with its assumptions."
          action={
            <ButtonLink to="/simulations" variant="ghost" size="sm">
              All modules
            </ButtonLink>
          }
        />

        <div className={styles.modules}>
          {SIMULATION_MODULES.map((module) => (
            <ModuleCard
              key={module.key}
              module={module}
              vehicleId={summary.activeVehicle?.id ?? null}
            />
          ))}
        </div>
      </section>

      <Panel
        eyebrow="Results"
        title="Recent simulations"
        description="Saved runs keep their inputs, results, and engine version together."
        actions={
          <ButtonLink to="/runs" variant="ghost" size="sm">
            Saved runs
          </ButtonLink>
        }
        flush={summary.runCount === 0}
      >
        {summary.runCount === 0 ? (
          <EmptyState
            plain
            icon="runs"
            title="No saved simulations yet"
            description="Open a module, validate the parameters, and run the engine. Choose Save snapshot to keep the result, its exact inputs, and a copy of the vehicle together."
            actions={
              <>
                <ButtonLink to="/simulations" variant="secondary">
                  Open modules
                </ButtonLink>
                <ButtonLink to="/learn" variant="ghost">
                  How the models work
                </ButtonLink>
              </>
            }
          />
        ) : (
          <div className={styles.runSummary}>
            {recentError && (
              <Notice tone="danger" title="Recent runs could not be read" live>
                {recentError}
              </Notice>
            )}

            {!recentError && recentRuns === null && (
              <LoadingRegion label="Reading recent simulations" lines={4} />
            )}

            {!recentError && recentRuns !== null && recentRuns.length === 0 && (
              <p className={styles.runNote}>
                The workspace reports saved runs, but the repository returned no summaries. Open the
                full library to inspect them rather than infer results here.
              </p>
            )}

            {!recentError && recentRuns !== null && recentRuns.length > 0 && (
              <ul className={styles.runList}>
                {recentRuns.map((run) => (
                  <li key={run.id} className={styles.runItem}>
                    <Link to={`/runs/${run.id}`} className={styles.runLink}>
                      <span className={styles.runTop}>
                        <span className={styles.runModule}>
                          {simulationShortLabel(run.simulationType)}
                        </span>
                        <span className={styles.runVehicle}>{run.vehicleName}</span>
                        <StatusPill tone={run.ok ? "saved" : "error"}>
                          {run.ok ? "Computed" : "Rejected"}
                        </StatusPill>
                      </span>
                      <span className={styles.runMeta}>
                        <span>{simulationLabel(run.simulationType)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelative(run.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Engine {run.engineVersion} / model {run.modelVersion}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {activity && (
              <div className={styles.runActivity}>
                <Icon name="runs" size={16} />
                <span>
                  Latest activity: {activity.label} · {formatRelative(activity.at)}
                </span>
              </div>
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}
