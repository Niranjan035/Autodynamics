import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { MODULE_BY_KEY, isModuleKey, type ModuleKey } from "../content/modules";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { formatCount, formatDateTime, formatRelative, pluralize } from "../lib/format";
import { useRepositories } from "../state/RepositoryBundleContext";
import { useWorkspace } from "../state/WorkspaceContext";
import { EmptyState } from "../components/feedback/EmptyState";
import { LoadingRegion } from "../components/feedback/LoadingState";
import { Notice } from "../components/feedback/Notice";
import { Badge, StatusPill } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { ConfirmationDialog } from "../components/ui/ConfirmationDialog";
import { Input } from "../components/ui/Field";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import type { VehicleSummary } from "../services/repositories/types";
import styles from "./GaragePage.module.css";

type ListStatus = "loading" | "ready" | "error";

interface DialogState {
  mode: "clone" | "delete";
  vehicle: VehicleSummary;
}

export function GaragePage() {
  useDocumentTitle("My vehicles");
  const { summary, status, error, setActiveVehicle, refresh } = useWorkspace();
  const { vehicles } = useRepositories();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<VehicleSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [listStatus, setListStatus] = useState<ListStatus>("loading");
  const [listError, setListError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);

  const nextParam = params.get("next") ?? undefined;
  const nextModule = isModuleKey(nextParam) ? MODULE_BY_KEY[nextParam as ModuleKey] : null;

  const load = useCallback(
    async (term: string) => {
      setListStatus("loading");
      try {
        const page = await vehicles.list({ q: term.trim() || undefined, size: 100 });
        setItems(page.items);
        setTotal(page.totalElements);
        setListError(null);
        setListStatus("ready");
      } catch (cause: unknown) {
        setItems([]);
        setTotal(0);
        setListError(
          cause instanceof Error ? cause.message : "Vehicles could not be read from the repository.",
        );
        setListStatus("error");
      }
    },
    [vehicles],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(query);
    }, query.trim() ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [load, query]);

  const handleActivate = async (vehicleId: string) => {
    setPendingId(vehicleId);
    setActionError(null);
    try {
      await setActiveVehicle(vehicleId);
      if (nextModule) {
        navigate(`/vehicles/${vehicleId}/${nextModule.key}`);
      }
    } catch (cause: unknown) {
      setActionError(
        cause instanceof Error ? cause.message : "The active vehicle could not be changed.",
      );
    } finally {
      setPendingId(null);
    }
  };

  const handleClone = async () => {
    if (!dialog) return;
    setActionError(null);
    try {
      const clone = await vehicles.clone(dialog.vehicle.id);
      await refresh();
      await load(query);
      setDialog(null);
      navigate(`/vehicles/${clone.id}`);
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : "The vehicle could not be cloned.");
      setDialog(null);
    }
  };

  const handleDelete = async () => {
    if (!dialog) return;
    setActionError(null);
    try {
      await vehicles.remove(dialog.vehicle.id);
      await refresh();
      await load(query);
      setDialog(null);
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : "The vehicle could not be deleted.");
      setDialog(null);
    }
  };

  const hasVehicles = summary.vehicleCount > 0;

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Garage · Workspace"
        title="My vehicles"
        description="Every simulation runs against a vehicle. The garage holds the machine definitions that give the six engineering modules their context."
        actions={
          <ButtonLink to={`/garage/new${nextModule ? `?next=${nextModule.key}` : ""}`} variant="primary">
            New vehicle
          </ButtonLink>
        }
        meta={
          <>
            <span>
              {formatCount(summary.vehicleCount)}{" "}
              {pluralize(summary.vehicleCount, "vehicle")} in this workspace
            </span>
            <span className={styles.dot} aria-hidden="true" />
            <span>No account, no upload</span>
          </>
        }
      />

      {nextModule && (
        <Notice
          tone="info"
          title={`Select or create a vehicle to open ${nextModule.name}`}
          action={
            <Button
              variant="link"
              onClick={() => setParams({}, { replace: true })}
              className={styles.noticeDismiss}
            >
              Dismiss
            </Button>
          }
        >
          This module deep link carries a vehicle so a shared URL always reproduces the same run.
        </Notice>
      )}

      {(error || actionError || listError) && (
        <Notice tone="danger" title="The workspace could not be updated" live>
          {actionError ?? listError ?? error}
        </Notice>
      )}

      <Panel
        flush
        eyebrow="Inventory"
        title="Vehicle records"
        description="Create, inspect, clone, edit, and delete vehicles without leaving the garage."
        actions={
          hasVehicles ? <Badge tone="neutral">{formatCount(summary.vehicleCount)} total</Badge> : undefined
        }
      >
        {status === "loading" && listStatus === "loading" ? (
          <LoadingRegion label="Reading vehicles from the workspace" lines={4} />
        ) : !hasVehicles ? (
          <EmptyState
            plain
            icon="garage"
            title="No vehicles in your workspace"
            description="Create a vehicle from a fictional reference baseline or a blank engineering draft. Every module needs one."
            actions={
              <>
                <ButtonLink to="/garage/new" variant="primary">
                  Create a vehicle
                </ButtonLink>
                <ButtonLink to="/simulations" variant="ghost">
                  Browse module briefs
                </ButtonLink>
              </>
            }
          />
        ) : (
          <>
            <div className={styles.toolbar}>
              <div className={styles.search}>
                <Input
                  type="search"
                  label="Search vehicles"
                  placeholder="Name, manufacturer, or model"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  autoComplete="off"
                />
              </div>
              <p className={styles.resultCount} aria-live="polite">
                {listStatus === "loading"
                  ? "Searching…"
                  : `${formatCount(items.length)} of ${formatCount(total)} shown`}
              </p>
            </div>

            {items.length === 0 && listStatus === "ready" ? (
              <EmptyState
                plain
                compact
                icon="garage"
                title="No vehicles match that search"
                description={`Nothing in this workspace matches “${query.trim()}”. Clear the search to see every stored vehicle.`}
                actions={
                  <Button variant="secondary" onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                }
              />
            ) : listStatus === "error" ? (
              <EmptyState
                plain
                compact
                icon="warning"
                title="Vehicles could not be listed"
                description="The repository returned an error. Existing workspace data was not modified."
                actions={
                  <Button variant="secondary" onClick={() => void load(query)}>
                    Retry
                  </Button>
                }
              />
            ) : (
              <ul className={styles.list}>
                {items.map((vehicle) => {
                  const isActive = summary.activeVehicle?.id === vehicle.id;
                  return (
                    <li key={vehicle.id} className={styles.item}>
                      <article className={styles.vehicle}>
                        <div className={styles.vehicleMain}>
                          <div className={styles.vehicleTop}>
                            <h3 className={styles.vehicleName}>{vehicle.name}</h3>
                            {isActive && <StatusPill tone="saved">Active</StatusPill>}
                          </div>
                          <p className={styles.vehicleModel}>
                            {vehicle.manufacturer} · {vehicle.model}
                          </p>
                          <dl className={styles.meta}>
                            <div className={styles.metaItem}>
                              <dt>Drivetrain</dt>
                              <dd>{vehicle.drivetrain}</dd>
                            </div>
                            <div className={styles.metaItem}>
                              <dt>Power</dt>
                              <dd>{vehicle.peakPowerKw} kW</dd>
                            </div>
                            <div className={styles.metaItem}>
                              <dt>Torque</dt>
                              <dd>{vehicle.peakTorqueNm} N·m</dd>
                            </div>
                            <div className={styles.metaItem}>
                              <dt>Mass</dt>
                              <dd>{vehicle.massKg} kg</dd>
                            </div>
                            <div className={styles.metaItem}>
                              <dt>Version</dt>
                              <dd>{vehicle.version}</dd>
                            </div>
                            <div className={styles.metaItem}>
                              <dt>Updated</dt>
                              <dd title={formatDateTime(vehicle.updatedAt)}>
                                {formatRelative(vehicle.updatedAt)}
                              </dd>
                            </div>
                          </dl>
                        </div>

                        <div className={styles.vehicleActions}>
                          {!isActive && (
                            <Button
                              size="sm"
                              variant="secondary"
                              isLoading={pendingId === vehicle.id}
                              disabled={pendingId !== null}
                              onClick={() => void handleActivate(vehicle.id)}
                            >
                              Set active
                            </Button>
                          )}
                          <ButtonLink to={`/vehicles/${vehicle.id}`} size="sm" variant="primary">
                            View
                          </ButtonLink>
                          <ButtonLink to={`/vehicles/${vehicle.id}/edit`} size="sm" variant="ghost">
                            Edit
                          </ButtonLink>
                          <ButtonLink
                            to={`/vehicles/${vehicle.id}/engine`}
                            size="sm"
                            variant="ghost"
                          >
                            Run
                          </ButtonLink>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDialog({ mode: "clone", vehicle })}
                          >
                            Clone
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setDialog({ mode: "delete", vehicle })}
                          >
                            Delete
                          </Button>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </Panel>

      <Notice tone="info" title="Snapshots are immutable">
        Editing a vehicle never rewrites a saved run. Each snapshot keeps the exact vehicle copy and
        engine envelope it was created with, even after the garage record changes or is deleted.
      </Notice>

      <ConfirmationDialog
        open={dialog?.mode === "clone"}
        title={`Clone ${dialog?.vehicle.name ?? "vehicle"}?`}
        description="A new record is created with the same configuration and a fresh identifier. Saved runs are not copied."
        confirmLabel="Clone vehicle"
        onConfirm={handleClone}
        onCancel={() => setDialog(null)}
      />

      <ConfirmationDialog
        open={dialog?.mode === "delete"}
        tone="danger"
        title={`Delete ${dialog?.vehicle.name ?? "vehicle"}?`}
        description={`${dialog?.vehicle.name ?? "This vehicle"} and every saved run for it will be removed. This cannot be undone.`}
        confirmLabel="Delete vehicle"
        onConfirm={handleDelete}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}
