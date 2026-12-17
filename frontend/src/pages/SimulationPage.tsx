import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { EmptyState } from "../components/feedback/EmptyState";
import { LoadingRegion } from "../components/feedback/LoadingState";
import { Notice } from "../components/feedback/Notice";
import { VehicleNotFound } from "../components/feedback/VehicleNotFound";
import { Badge, StatusPill } from "../components/ui/Badge";
import { Button, ButtonLink } from "../components/ui/Button";
import { Input, Select } from "../components/ui/Field";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { MODULE_BY_KEY, isModuleKey, type SimulationModule } from "../content/modules";
import type { EngineResult } from "../engine";
import { formatRelative } from "../lib/format";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useVehicleRecord } from "../hooks/useVehicleRecord";
import { newId } from "../services/repositories/localDocument";
import { useRepositories } from "../state/RepositoryBundleContext";
import { useWorkspace } from "../state/WorkspaceContext";
import {
  MODULE_DEFAULTS,
  MODULE_PARAMS,
  executeSimulation,
  mapParamDiagnostics,
  paramsFromRun,
  type ModuleParams,
} from "../simulations/params";
import { moduleKeyForSimulation } from "../simulations/moduleKeys";
import { SimulationResults } from "../simulations/SimulationResults";
import { NotFoundPage } from "./NotFoundPage";
import styles from "./SimulationPage.module.css";

interface Outcome {
  envelope: EngineResult<unknown>;
  revision: number;
  simulationId: string;
}

export function SimulationWorkspacePage() {
  const { vehicleId, moduleKey } = useParams<{ vehicleId: string; moduleKey: string }>();
  const module = isModuleKey(moduleKey) ? MODULE_BY_KEY[moduleKey] : null;
  useDocumentTitle(module ? module.name : "Module not found");

  if (!module) return <NotFoundPage />;

  return (
    <SimulationWorkspace
      key={`${vehicleId ?? "none"}:${module.key}`}
      vehicleId={vehicleId}
      module={module}
    />
  );
}

function SimulationWorkspace({
  vehicleId,
  module,
}: {
  vehicleId: string | undefined;
  module: SimulationModule;
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const runId = searchParams.get("run");
  const { status, record, error } = useVehicleRecord(vehicleId);
  const { summary, setActiveVehicle, refresh } = useWorkspace();
  const { simulations } = useRepositories();

  const [params, setParams] = useState<ModuleParams>(() => ({ ...MODULE_DEFAULTS[module.key] }));
  const [revision, setRevision] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [paramErrors, setParamErrors] = useState<Record<string, string>>({});
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedRunId, setSavedRunId] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);
  const [prefill, setPrefill] = useState<{ id: string; createdAt: string } | null>(null);
  const [prefillError, setPrefillError] = useState<string | null>(null);

  const stale = outcome !== null && outcome.revision !== revision;
  const specs = MODULE_PARAMS[module.key];
  const isActive = summary.activeVehicle?.id === record?.id;

  useEffect(() => {
    if (!runId) return;
    let cancelled = false;

    const load = async () => {
      try {
        const run = await simulations.get(runId);
        if (cancelled) return;
        if (!run) {
          setPrefillError("No saved snapshot exists with this identifier.");
          return;
        }
        if (moduleKeyForSimulation(run.simulationType) !== module.key) {
          setPrefillError(
            `This snapshot belongs to ${run.simulationType}, not ${module.name}. Open it from the saved run instead.`,
          );
          return;
        }
        if (vehicleId && run.vehicleId !== vehicleId) {
          setPrefillError("This snapshot was recorded for a different vehicle.");
          return;
        }
        setParams(paramsFromRun(module.key, run.envelope.meta.inputs));
        setRevision((current) => current + 1);
        setOutcome(null);
        setAttempted(false);
        setParamErrors({});
        setSaveState("idle");
        setSavedRunId(null);
        setPrefill({ id: run.id, createdAt: run.createdAt });
        setPrefillError(null);
      } catch (cause: unknown) {
        if (cancelled) return;
        setPrefillError(
          cause instanceof Error ? cause.message : "The saved snapshot could not be read.",
        );
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [runId, simulations, module.key, module.name, vehicleId]);

  const envelope = outcome?.envelope ?? null;
  const savable = envelope !== null && envelope.meta.model !== "VEHICLE";
  const errorPaths = Object.keys(paramErrors);

  const setValue = (key: string, value: string | boolean) => {
    setParams((previous) => ({ ...previous, [key]: value }));
    setRevision((current) => current + 1);
    setSaveState("idle");
    setSavedRunId(null);
    setSaveError(null);
  };

  const reset = () => {
    setParams({ ...MODULE_DEFAULTS[module.key] });
    setRevision((current) => current + 1);
    setParamErrors({});
    setAttempted(false);
    setOutcome(null);
    setSaveState("idle");
    setSavedRunId(null);
    setSaveError(null);
  };

  const run = () => {
    if (!record) return;
    setAttempted(true);
    const simulationId = newId();
    const execution = executeSimulation(module.key, record, params, { simulationId });

    const merged = {
      ...execution.paramErrors,
      ...(execution.envelope
        ? mapParamDiagnostics(execution.envelope.meta.diagnostics)
        : {}),
    };
    setParamErrors(merged);

    if (Object.keys(execution.paramErrors).length > 0) {
      setOutcome(null);
      return;
    }

    if (!execution.envelope) {
      setOutcome(null);
      return;
    }

    setSaveState("idle");
    setSaveError(null);
    setSavedRunId(null);
    setOutcome({ envelope: execution.envelope, revision, simulationId });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    run();
  };

  const handleSave = async () => {
    if (!record || !outcome || !savable) return;
    setSaveState("saving");
    setSaveError(null);
    try {
      const runRecord = await simulations.save({
        vehicleId: record.id,
        vehicleSnapshot: record,
        envelope: outcome.envelope,
      });
      setSavedRunId(runRecord.id);
      setSaveState("saved");
      await refresh();
    } catch (cause: unknown) {
      setSaveState("idle");
      setSaveError(
        cause instanceof Error ? cause.message : "The snapshot could not be saved.",
      );
    }
  };

  const handleActivate = async () => {
    if (!record) return;
    setActivating(true);
    try {
      await setActiveVehicle(record.id);
    } finally {
      setActivating(false);
    }
  };

  const stageMeta = useMemo(() => {
    if (!record) return null;
    return (
      <>
        <span>{record.name}</span>
        <span className={styles.dot} aria-hidden="true" />
        <span>
          {record.drivetrain} · {record.engine.peakPowerKw} kW · {record.engine.peakTorqueNm} N·m
        </span>
        <span className={styles.dot} aria-hidden="true" />
        <span>Version {record.version}</span>
        {isActive && <StatusPill tone="saved">Active vehicle</StatusPill>}
      </>
    );
  }, [record, isActive]);

  if (status === "loading") {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow={`Engineering · Module ${module.index}`}
          title={module.name}
          description={module.question}
        />
        <LoadingRegion label="Resolving the vehicle context" lines={5} />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className={styles.page}>
        <PageHeader
          eyebrow={`Engineering · Module ${module.index}`}
          title={module.name}
          description="The vehicle context could not be read."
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

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow={`Engineering · Module ${module.index}`}
        title={module.name}
        description={module.question}
        meta={stageMeta}
        actions={
          <>
            {!isActive && (
              <Button variant="secondary" isLoading={activating} onClick={() => void handleActivate()}>
                Set active
              </Button>
            )}
            <ButtonLink to={`/vehicles/${record.id}`} variant="secondary">
              Vehicle details
            </ButtonLink>
            <ButtonLink to="/garage" variant="ghost">
              Switch vehicle
            </ButtonLink>
          </>
        }
      />

      <div className={styles.workspace}>
        <div className={styles.main}>
          {prefillError && (
            <Notice tone="danger" title="The saved snapshot could not be applied">
              {prefillError}
            </Notice>
          )}

          {runId && prefill?.id === runId && (
            <Notice
              tone="info"
              title="Parameters loaded from a saved snapshot"
              action={
                <ButtonLink to={`/runs/${prefill.id}`} variant="secondary" size="sm">
                  Open snapshot
                </ButtonLink>
              }
            >
              The controls start from the exact options recorded with that run. Running the engine
              creates a new envelope; the saved snapshot is never modified.
            </Notice>
          )}

          {!outcome && (
            <Panel flush>
              <EmptyState
                plain
                icon={module.icon}
                title="No result computed yet"
                description={`Enter the run parameters and start the engine. ${module.purpose}`}
                actions={
                  <Button variant="primary" onClick={run}>
                    Run simulation
                  </Button>
                }
              />
            </Panel>
          )}

          {outcome && (
            <>
              <div className={styles.resultStatus}>
                <div className={styles.statusGroup}>
                  {stale ? (
                    <StatusPill tone="stale">Stale result</StatusPill>
                  ) : (
                    <StatusPill tone="saved">Current result</StatusPill>
                  )}
                  <Badge tone="neutral">{module.name}</Badge>
                  <span className={styles.statusNote}>
                    Simulated {formatRelative(new Date().toISOString())}
                  </span>
                </div>
                <div className={styles.statusActions}>
                  <Button variant="secondary" size="sm" onClick={() => void handleSave()} isLoading={saveState === "saving"} disabled={!savable || stale || saveState === "saved"}>
                    {saveState === "saved" ? "Snapshot saved" : "Save snapshot"}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={run}>
                    Run again
                  </Button>
                </div>
              </div>

              {stale && (
                <Notice tone="warning" title="Parameters changed after this result">
                  The result below belongs to the previous inputs. Run the engine again to replace
                  it; saving is disabled until the envelope and the parameters agree.
                </Notice>
              )}

              {!savable && (
                <Notice tone="warning" title="This envelope cannot be saved as a simulation snapshot">
                  The engine reported a vehicle-normalization envelope. Fix the vehicle record before
                  saving a simulation result.
                </Notice>
              )}

              {saveError && (
                <Notice tone="danger" title="The snapshot was not saved" live>
                  {saveError}
                </Notice>
              )}

              {saveState === "saved" && savedRunId && (
                <Notice
                  tone="success"
                  title="Snapshot saved"
                  action={
                    <ButtonLink to={`/runs/${savedRunId}`} variant="secondary" size="sm">
                      Open snapshot
                    </ButtonLink>
                  }
                >
                  The exact inputs, engine envelope, versions, and vehicle copy are now immutable.
                </Notice>
              )}

              <SimulationResults moduleKey={module.key} envelope={outcome.envelope} heading={false} />
            </>
          )}
        </div>

        <aside className={styles.sidebar} aria-label="Run parameters">
          <Panel
            eyebrow="Parameters"
            title="Run configuration"
            description={`${module.name} reads this vehicle and the inputs below. Validation and the engine run together.`}
            actions={<Badge tone="neutral">{module.shortName}</Badge>}
          >
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              {attempted && errorPaths.length > 0 && (
                <Notice tone="danger" title={`Resolve ${errorPaths.length} parameter${errorPaths.length === 1 ? "" : "s"}`}>
                  <ul className={styles.errorList}>
                    {errorPaths.map((path) => (
                      <li key={path}>
                        <a href={`#param-${path}`}>{specs.find((spec) => spec.key === path)?.label ?? path}</a>
                        {": "}
                        {paramErrors[path]}
                      </li>
                    ))}
                  </ul>
                </Notice>
              )}

              {specs.map((spec) => {
                const value = params[spec.key];
                const error = paramErrors[spec.key];
                const label = spec.unit ? `${spec.label} (${spec.unit})` : spec.label;

                if (spec.kind === "checkbox") {
                  return (
                    <label key={spec.key} className={styles.checkboxRow} htmlFor={`param-${spec.key}`}>
                      <input
                        id={`param-${spec.key}`}
                        type="checkbox"
                        checked={value === true}
                        onChange={(event) => setValue(spec.key, event.target.checked)}
                      />
                      <span>
                        <span className={styles.checkboxLabel}>{spec.label}</span>
                        <span className={styles.checkboxHint}>{spec.hint}</span>
                      </span>
                    </label>
                  );
                }

                if (spec.kind === "select") {
                  return (
                    <Select
                      key={spec.key}
                      id={`param-${spec.key}`}
                      label={label}
                      hint={spec.hint}
                      error={error}
                      value={typeof value === "string" ? value : ""}
                      onChange={(event) => setValue(spec.key, event.target.value)}
                    >
                      {spec.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  );
                }

                return (
                  <Input
                    key={spec.key}
                    id={`param-${spec.key}`}
                    type={spec.kind === "number" ? "number" : "text"}
                    inputMode={spec.kind === "number" ? "decimal" : undefined}
                    step={spec.kind === "number" ? "any" : undefined}
                    label={label}
                    hint={spec.hint}
                    placeholder={spec.placeholder}
                    error={error}
                    value={typeof value === "string" ? value : ""}
                    onChange={(event) => setValue(spec.key, event.target.value)}
                  />
                );
              })}

              <div className={styles.formActions}>
                <Button type="submit" variant="primary">
                  Validate and run
                </Button>
                <Button type="button" variant="ghost" onClick={reset}>
                  Reset defaults
                </Button>
              </div>

              <p className={styles.formNote}>
                Parameters belong to this run only. The vehicle stays unchanged; the snapshot keeps a
                copy of the vehicle used.
              </p>
            </form>
          </Panel>

          <Panel eyebrow="Model" title="What this module computes" density="compact">
            <ul className={styles.modelList}>
              {module.calculates.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <ButtonLink to="/learn" variant="link" size="sm">
              Modelling principles
            </ButtonLink>
          </Panel>

          <Panel eyebrow="Navigation" title="Continue" density="compact">
            <div className={styles.navActions}>
              <Button variant="ghost" size="sm" onClick={() => navigate(`/vehicles/${record.id}/${module.key}`)}>
                Reload module
              </Button>
              <ButtonLink to="/simulations" variant="ghost" size="sm">
                All modules
              </ButtonLink>
              <ButtonLink to="/runs" variant="ghost" size="sm">
                Saved runs
              </ButtonLink>
            </div>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
