import type { ReactNode } from "react";

import { Notice } from "../components/feedback/Notice";
import { Badge } from "../components/ui/Badge";
import { MetricStrip, type MetricItem } from "../components/ui/MetricStrip";
import { Panel } from "../components/ui/Panel";
import { SectionHeader } from "../components/ui/SectionHeader";
import type { ModuleKey } from "../content/modules";
import type {
  AccelerationResult,
  BrakingResult,
  EngineMeta,
  EnginePerformanceResult,
  EngineResult,
  FuelResult,
  GearboxAnalysis,
  RoadResult,
} from "../engine";
import { DataTable, type DataColumn, type DataRow } from "./DataTable";
import { num, percent } from "./format";
import {
  AccelerationTraceChart,
  BrakingTraceChart,
  EngineCurveChart,
  FuelSweepChart,
  GearForceChart,
  RoadResistanceChart,
  RoadSpeedChart,
} from "./SimulationCharts";
import styles from "./SimulationResults.module.css";

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

function versionMeta(meta: EngineMeta<unknown>) {
  return (
    <dl className={styles.metaList}>
      <div>
        <dt>Engine version</dt>
        <dd>{meta.engineVersion}</dd>
      </div>
      <div>
        <dt>Model</dt>
        <dd>{meta.model}</dd>
      </div>
      <div>
        <dt>Model version</dt>
        <dd>{meta.modelVersion}</dd>
      </div>
      <div>
        <dt>Simulation id</dt>
        <dd className={styles.mono}>{meta.simulationId}</dd>
      </div>
    </dl>
  );
}

function DiagnosticList({
  entries,
  showSuggestion = true,
}: {
  entries: EngineMeta<unknown>["diagnostics"];
  showSuggestion?: boolean;
}) {
  return (
    <ul className={styles.list}>
      {entries.map((entry, index) => (
        <li key={`${entry.code}-${index}`}>
          <span className={styles.diagnosticCode}>{entry.code}</span> {entry.message}
          {entry.field && <span className={styles.field}> · {entry.field}</span>}
          {showSuggestion && entry.suggestion && (
            <span className={styles.suggestion}> {entry.suggestion}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Provenance({ meta }: { meta: EngineMeta<unknown> }) {
  const errors = meta.diagnostics.filter((entry) => entry.severity === "error");
  const warnings = meta.diagnostics.filter((entry) => entry.severity === "warning");
  const info = meta.diagnostics.filter((entry) => entry.severity === "info");
  const unitColumns: readonly DataColumn[] = [
    { key: "quantity", label: "Quantity" },
    { key: "unit", label: "Unit" },
    { key: "note", label: "Note" },
  ];
  const unitRows: DataRow[] = meta.units.map((entry, index) => ({
    key: String(index),
    cells: { quantity: entry.quantity, unit: entry.unit, note: entry.note ?? "" },
  }));

  return (
    <Panel
      eyebrow="Provenance"
      title="What produced this result"
      description="Versions, assumptions, diagnostics, units, and the exact normalized inputs travel with every envelope."
    >
      {versionMeta(meta)}

      {errors.length > 0 && (
        <Notice tone="danger" title={`${errors.length} blocking diagnostic${errors.length === 1 ? "" : "s"}`}>
          <DiagnosticList entries={errors} />
        </Notice>
      )}

      {warnings.length > 0 && (
        <Notice tone="warning" title={`${warnings.length} model warning${warnings.length === 1 ? "" : "s"}`}>
          <DiagnosticList entries={warnings} />
        </Notice>
      )}

      <div className={styles.provenanceGrid}>
        <div>
          <h3 className={styles.subheading}>Assumptions</h3>
          {meta.assumptions.length === 0 ? (
            <p className={styles.muted}>No assumptions were recorded for this model.</p>
          ) : (
            <ul className={styles.list}>
              {meta.assumptions.map((assumption) => (
                <li key={assumption.code}>
                  <strong>{assumption.summary}</strong>
                  {assumption.detail && <span className={styles.detail}> {assumption.detail}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className={styles.subheading}>Diagnostics</h3>
          {info.length === 0 ? (
            <p className={styles.muted}>No informational diagnostics were recorded.</p>
          ) : (
            <DiagnosticList entries={info} />
          )}
          {errors.length === 0 && warnings.length === 0 && (
            <p className={styles.muted}>No warnings or blocking diagnostics.</p>
          )}
        </div>
      </div>

      <details className={styles.details}>
        <summary>Units ({meta.units.length})</summary>
        <DataTable caption="Reported units" columns={unitColumns} rows={unitRows} />
      </details>

      <details className={styles.details}>
        <summary>Exact normalized inputs</summary>
        <pre className={styles.inputs}>{JSON.stringify(meta.inputs, null, 2)}</pre>
      </details>
    </Panel>
  );
}

function metric(
  id: string,
  label: string,
  value: string,
  unit?: string,
  context?: ReactNode,
): MetricItem {
  return { id, label, value, unit, context, size: "md" };
}

/* ------------------------------------------------------------------ */
/* Module results                                                      */
/* ------------------------------------------------------------------ */

function EngineResultView({ result }: { result: EnginePerformanceResult }) {
  const declaredMatches =
    Math.abs(result.peaks.peakTorqueNm - result.declared.peakTorqueNm) < 0.5 &&
    Math.abs(result.peaks.peakPowerKw - result.declared.peakPowerKw) < 0.5;
  const peakColumns: readonly DataColumn[] = [
    { key: "quantity", label: "Quantity" },
    { key: "curve", label: "From curve", numeric: true },
    { key: "declared", label: "Declared", numeric: true },
    { key: "unit", label: "Unit" },
  ];
  const peakRows: DataRow[] = [
    {
      key: "torque",
      cells: {
        quantity: "Peak torque",
        curve: num(result.peaks.peakTorqueNm, 1),
        declared: num(result.declared.peakTorqueNm, 1),
        unit: "N·m",
      },
    },
    {
      key: "torqueRpm",
      cells: {
        quantity: "Peak-torque speed",
        curve: num(result.peaks.peakTorqueRpm, 0),
        declared: num(result.declared.peakTorqueRpm, 0),
        unit: "rpm",
      },
    },
    {
      key: "power",
      cells: {
        quantity: "Peak power",
        curve: num(result.peaks.peakPowerKw, 1),
        declared: num(result.declared.peakPowerKw, 1),
        unit: "kW",
      },
    },
    {
      key: "powerRpm",
      cells: {
        quantity: "Peak-power speed",
        curve: num(result.peaks.peakPowerRpm, 0),
        declared: num(result.declared.peakPowerRpm, 0),
        unit: "rpm",
      },
    },
  ];

  const metrics: MetricItem[] = [
    metric("torque", "Peak torque", num(result.peaks.peakTorqueNm, 0), "N·m", `at ${num(result.peaks.peakTorqueRpm, 0)} rpm`),
    metric("power", "Peak power", num(result.peaks.peakPowerKw, 1), "kW", `at ${num(result.peaks.peakPowerRpm, 0)} rpm`),
    metric("idle", "Idle", num(result.idleRpm, 0), "rpm"),
    metric("redline", "Redline", num(result.redlineRpm, 0), "rpm"),
    metric(
      "band",
      "80 % torque band",
      result.torqueBand80 ? num(result.torqueBand80.widthRpm, 0) : "—",
      "rpm",
      result.torqueBand80
        ? `${num(result.torqueBand80.lowRpm, 0)}–${num(result.torqueBand80.highRpm, 0)} rpm`
        : "No contiguous band",
    ),
    metric("samples", "Curve samples", String(result.sampleCount), "points", result.curveSource === "USER" ? "User curve" : "Derived curve"),
  ];

  return (
    <>
      <MetricStrip items={metrics} />
      <EngineCurveChart points={result.points} />
      <Panel
        eyebrow="Peaks"
        title="Curve peaks against the declared nameplate"
        description="The curve is the source of truth. Declared figures are shown unchanged so any difference stays visible."
        actions={<Badge tone={declaredMatches ? "success" : "warning"}>{declaredMatches ? "Consistent" : "Differs"}</Badge>}
        density="compact"
      >
        <DataTable caption="Engine peaks" columns={peakColumns} rows={peakRows} />
      </Panel>
    </>
  );
}

function GearboxResultView({ result }: { result: GearboxAnalysis }) {
  const metrics: MetricItem[] = [
    metric("gears", "Gears", String(result.gearCount), undefined, `Top gear ${result.topGear}`),
    metric("topSpeed", "Top speed at redline", num(result.topSpeedAtRedlineKph, 1), "km/h"),
    metric("topTorque", "Top-gear wheel torque", num(result.wheelTorqueAtPeakTorqueTopGearNm, 0), "N·m", "At peak crank torque"),
  ];

  return (
    <>
      <MetricStrip items={metrics} />
      <GearForceChart gears={result.gears} />
    </>
  );
}

function AccelerationResultView({ result }: { result: AccelerationResult }) {
  const summary = result.summary;
  const targetColumns: readonly DataColumn[] = [
    { key: "label", label: "Target" },
    { key: "time", label: "Time (s)", numeric: true },
    { key: "distance", label: "Distance (m)", numeric: true },
  ];
  const targetRows: DataRow[] = result.targets.map((target) => ({
    key: target.id,
    cells: {
      label: target.label,
      time: target.timeS === null ? "Unreachable" : num(target.timeS, 2),
      distance: target.distanceM === null ? "—" : num(target.distanceM, 1),
    },
    muted: target.timeS === null,
  }));
  const eventColumns: readonly DataColumn[] = [
    { key: "label", label: "Event" },
    { key: "time", label: "Time (s)", numeric: true },
    { key: "speed", label: "Speed (km/h)", numeric: true },
    { key: "distance", label: "Distance (m)", numeric: true },
    { key: "gear", label: "Gear", numeric: true },
  ];
  const eventRows: DataRow[] = result.events.map((event, index) => ({
    key: `${event.kind}-${index}`,
    cells: {
      label: event.label,
      time: num(event.timeS, 2),
      speed: num(event.speedKph, 1),
      distance: num(event.distanceM, 1),
      gear: String(event.gear),
    },
  }));

  const metrics: MetricItem[] = [
    metric("0-100", "0–100 km/h", summary.zeroTo100KphS === null ? "Not reached" : num(summary.zeroTo100KphS, 2), summary.zeroTo100KphS === null ? undefined : "s"),
    metric("0-60mph", "0–60 mph", summary.zeroTo60MphS === null ? "Not reached" : num(summary.zeroTo60MphS, 2), summary.zeroTo60MphS === null ? undefined : "s"),
    metric("quarter", "400 m", summary.quarterMileS === null ? "Not reached" : num(summary.quarterMileS, 2), summary.quarterMileS === null ? undefined : "s", summary.quarterMileTrapKph === null ? undefined : `Trap ${num(summary.quarterMileTrapKph, 0)} km/h`),
    metric("top", "Top speed", summary.topSpeedKph === null ? "Not reached" : num(summary.topSpeedKph, 1), summary.topSpeedKph === null ? undefined : "km/h", summary.topSpeedLimit === "NONE" ? "No equilibrium" : `${summary.topSpeedLimit.toLowerCase()} limited`),
    metric("peak", "Peak acceleration", num(summary.peakAccelerationMps2, 2), "m/s²", `${summary.limitingFactor.toLowerCase()} limited`),
  ];

  return (
    <>
      <MetricStrip items={metrics} />

      {result.series.length >= 2 ? (
        <AccelerationTraceChart series={result.series} />
      ) : (
        <Notice tone="info" title="Time trace not recorded">
          The run was computed without the series option, so only summary events are available. Enable
          “Record the time trace” to populate the chart and the sample table.
        </Notice>
      )}

      <div className={styles.twoColumn}>
        <Panel eyebrow="Targets" title="Speed and distance targets" density="compact">
          <DataTable caption="Acceleration targets" columns={targetColumns} rows={targetRows} />
        </Panel>
        <Panel eyebrow="Events" title="Shift and target events" density="compact">
          {eventRows.length === 0 ? (
            <p className={styles.muted}>No event was recorded within the integration envelope.</p>
          ) : (
            <DataTable caption="Acceleration events" columns={eventColumns} rows={eventRows} />
          )}
        </Panel>
      </div>
    </>
  );
}

function BrakingResultView({ result }: { result: BrakingResult }) {
  const speedColumns: readonly DataColumn[] = [
    { key: "speed", label: "Initial speed (km/h)", numeric: true },
    { key: "reaction", label: "Reaction distance (m)", numeric: true },
    { key: "braking", label: "Braking distance (m)", numeric: true },
    { key: "total", label: "Total distance (m)", numeric: true },
    { key: "time", label: "Stop time (s)", numeric: true },
    { key: "decel", label: "Deceleration (m/s²)", numeric: true },
  ];
  const speedRows: DataRow[] = result.speedComparison.map((point, index) => ({
    key: String(index),
    muted: !point.canStop,
    cells: {
      speed: num(point.speedKph, 0),
      reaction: num(point.reactionDistanceM, 1),
      braking: point.brakingDistanceM === null ? "No stop" : num(point.brakingDistanceM, 1),
      total: point.totalDistanceM === null ? "—" : num(point.totalDistanceM, 1),
      time: point.stopTimeS === null ? "—" : num(point.stopTimeS, 2),
      decel: num(point.effectiveDecelerationMps2, 2),
    },
  }));

  const metrics: MetricItem[] = [
    metric("total", "Stopping distance", result.totalDistanceM === null ? "Cannot stop" : num(result.totalDistanceM, 1), result.totalDistanceM === null ? undefined : "m", `from ${num(result.initialSpeedKph, 0)} km/h`),
    metric("braking", "Braking distance", result.brakingDistanceM === null ? "Cannot stop" : num(result.brakingDistanceM, 1), result.brakingDistanceM === null ? undefined : "m"),
    metric("reaction", "Reaction distance", num(result.reactionDistanceM, 1), "m", `${num(result.reactionTimeS, 2)} s delay`),
    metric("time", "Stop time", result.stopTimeS === null ? "Cannot stop" : num(result.stopTimeS, 2), result.stopTimeS === null ? undefined : "s"),
    metric("decel", "Effective deceleration", num(result.effectiveDecelerationMps2, 2), "m/s²", `Grip ${num(result.gripDecelerationMps2, 2)} · grade ${num(result.gradeDecelerationMps2, 2)}`),
  ];

  return (
    <>
      <MetricStrip items={metrics} />
      {result.decelerationTrace.length >= 2 && <BrakingTraceChart trace={result.decelerationTrace} />}
      <Panel
        eyebrow="Comparison"
        title="Stopping distance by initial speed"
        description="Reaction distance is included in each total. Rows that cannot stop are shown muted, not omitted."
        density="compact"
      >
        <DataTable caption="Braking speed comparison" columns={speedColumns} rows={speedRows} />
      </Panel>
    </>
  );
}

function FuelResultView({ result }: { result: FuelResult }) {
  const cruise = result.cruise;
  const pointColumns: readonly DataColumn[] = [
    { key: "quantity", label: "Quantity" },
    { key: "value", label: "Value", numeric: true },
    { key: "unit", label: "Unit" },
  ];
  const pointRows: DataRow[] = [
    {
      key: "speed",
      cells: { quantity: "Road speed", value: num(cruise.speedKph, 1), unit: "km/h" },
    },
    {
      key: "gear",
      cells: { quantity: "Gear", value: cruise.gear === null ? "None feasible" : String(cruise.gear), unit: "" },
      muted: cruise.gear === null,
    },
    {
      key: "rpm",
      cells: { quantity: "Engine speed", value: num(cruise.engineRpm, 0), unit: "rpm" },
    },
    {
      key: "load",
      cells: { quantity: "Load factor", value: cruise.loadFactor === null ? "—" : num(cruise.loadFactor, 3), unit: "0–1" },
    },
    {
      key: "bsfc",
      cells: { quantity: "BSFC", value: num(cruise.bsfcGPerKwh, 0), unit: "g/kWh" },
    },
    {
      key: "flow",
      cells: { quantity: "Fuel flow", value: num(cruise.fuelFlowLph, 2), unit: "L/h" },
    },
    {
      key: "economy",
      cells: { quantity: "Economy", value: num(cruise.economyLPer100Km, 2), unit: "L/100 km" },
    },
    {
      key: "range",
      cells: { quantity: "Range", value: num(cruise.rangeKm, 0), unit: "km" },
    },
    {
      key: "co2",
      cells: {
        quantity: "CO₂",
        value: cruise.co2KgPerKm === null ? "—" : num(cruise.co2KgPerKm * 1000, 0),
        unit: "g/km",
      },
    },
  ];

  const metrics: MetricItem[] = [
    metric("economy", "Cruise economy", num(cruise.economyLPer100Km, 2), "L/100 km", `at ${num(cruise.speedKph, 0)} km/h`),
    metric("flow", "Fuel flow", num(cruise.fuelFlowLph, 2), "L/h"),
    metric("range", "Estimated range", num(cruise.rangeKm, 0), "km"),
    metric("co2", "CO₂", cruise.co2KgPerKm === null ? "—" : num(cruise.co2KgPerKm * 1000, 0), "g/km"),
    metric("efficiency", "Engine efficiency", cruise.engineEfficiency === null ? "—" : percent(cruise.engineEfficiency * 100, 1)),
  ];

  return (
    <>
      <MetricStrip items={metrics} />

      {!cruise.feasible && (
        <Notice tone="warning" title="No feasible operating point at this speed">
          The chosen gear or automatic selection could not deliver the demanded torque. The numbers
          below should not be read as a valid cruise estimate.
        </Notice>
      )}

      <FuelSweepChart sweep={result.speedSweep} />

      <div className={styles.twoColumn}>
        <Panel eyebrow="Cruise point" title="Steady-speed operating point" density="compact">
          <DataTable caption="Fuel cruise point" columns={pointColumns} rows={pointRows} />
        </Panel>
        <Panel eyebrow="Journey" title="Reference journey" density="compact">
          {result.journey ? (
            <DataTable
              caption="Fuel journey estimate"
              columns={pointColumns}
              rows={[
                {
                  key: "distance",
                  cells: { quantity: "Distance", value: num(result.journey.distanceKm, 1), unit: "km" },
                },
                {
                  key: "duration",
                  cells: { quantity: "Duration", value: num(result.journey.durationH, 2), unit: "h" },
                },
                {
                  key: "fuel",
                  cells: { quantity: "Fuel used", value: num(result.journey.fuelUsedL, 2), unit: "L" },
                },
                {
                  key: "economy",
                  cells: { quantity: "Economy", value: num(result.journey.economyLPer100Km, 2), unit: "L/100 km" },
                },
                {
                  key: "cost",
                  cells: { quantity: "Cost", value: result.journey.cost === null ? "—" : num(result.journey.cost, 2), unit: result.fuelPricePerL === null ? "" : "currency/L" },
                },
                {
                  key: "co2",
                  cells: { quantity: "CO₂", value: result.journey.co2Kg === null ? "—" : num(result.journey.co2Kg, 2), unit: "kg" },
                },
              ]}
            />
          ) : (
            <p className={styles.muted}>
              Enter a reference journey distance to compute fuel used, cost, and CO₂ for that distance.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}

function RoadResultView({ result }: { result: RoadResult }) {
  const point = result.operatingPoint;
  const pointColumns: readonly DataColumn[] = [
    { key: "quantity", label: "Quantity" },
    { key: "value", label: "Value", numeric: true },
    { key: "unit", label: "Unit" },
  ];
  const pointRows: DataRow[] = [
    { key: "speed", cells: { quantity: "Speed", value: num(point.speedKph, 1), unit: "km/h" } },
    { key: "grade", cells: { quantity: "Grade", value: num(point.gradePct, 1), unit: "%" } },
    { key: "gear", cells: { quantity: "Gear", value: String(point.gear), unit: "" } },
    { key: "rpm", cells: { quantity: "Engine speed", value: num(point.engineRpm, 0), unit: "rpm" } },
    { key: "engineForce", cells: { quantity: "Engine force", value: num(point.engineForceN, 0), unit: "N" } },
    { key: "tractionCap", cells: { quantity: "Traction cap", value: num(point.tractionCapN, 0), unit: "N" } },
    { key: "available", cells: { quantity: "Available force", value: num(point.availableForceN, 0), unit: "N" } },
    { key: "drag", cells: { quantity: "Aerodynamic drag", value: num(point.dragN, 0), unit: "N" } },
    { key: "rolling", cells: { quantity: "Rolling resistance", value: num(point.rollingN, 0), unit: "N" } },
    { key: "gradeN", cells: { quantity: "Grade resistance", value: num(point.gradeN, 0), unit: "N" } },
    { key: "total", cells: { quantity: "Total resistance", value: num(point.totalResistanceN, 0), unit: "N" } },
    { key: "net", cells: { quantity: "Net force", value: num(point.netForceN, 0), unit: "N" } },
    {
      key: "wheelPower",
      cells: { quantity: "Wheel power required", value: num(point.wheelPowerRequiredW / 1000, 1), unit: "kW" },
    },
  ];

  const grade = result.gradeability;
  const metrics: MetricItem[] = [
    metric("available", "Available force", num(point.availableForceN, 0), "N", `at ${num(point.speedKph, 0)} km/h`),
    metric("resistance", "Total resistance", num(point.totalResistanceN, 0), "N", `grade ${num(point.gradePct, 1)} %`),
    metric("net", "Net force", num(point.netForceN, 0), "N", point.canMaintainSpeed ? "Maintains speed" : "Cannot maintain speed"),
    metric(
      "gradeability",
      "Maximum gradeability",
      grade.maxGradePct === null ? (grade.envelopeLimited ? "Envelope" : "None") : num(grade.maxGradePct, 1),
      grade.maxGradePct === null ? undefined : "%",
      grade.envelopeLimited
        ? "Outside studied grade range"
        : `${grade.limitingFactor.toLowerCase()} limited`,
    ),
  ];

  return (
    <>
      <MetricStrip items={metrics} />

      <RoadResistanceChart sweep={result.gradeSweep} />
      <RoadSpeedChart sweep={result.speedSweep} />

      <Panel
        eyebrow="Operating point"
        title="Force balance at the requested condition"
        description="Every force the model applies at this speed, grade, and gear, in SI units."
        density="compact"
      >
        <DataTable caption="Road operating point" columns={pointColumns} rows={pointRows} />
      </Panel>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function SimulationResults({
  moduleKey,
  envelope,
  heading = true,
}: {
  moduleKey: ModuleKey;
  envelope: EngineResult<unknown>;
  heading?: boolean;
}) {
  if (!envelope.ok) {
    return (
      <>
        <Notice tone="danger" title="The engine rejected this configuration">
          <DiagnosticList entries={envelope.diagnostics} />
        </Notice>
        <Provenance meta={envelope.meta} />
      </>
    );
  }

  return (
    <div className={styles.results}>
      {heading && (
        <SectionHeader
          index="02"
          title="Computed result"
          description="Every number below comes from the canonical TypeScript engine. Units are SI unless stated."
        />
      )}

      {moduleKey === "engine" && (
        <EngineResultView result={envelope.result as EnginePerformanceResult} />
      )}
      {moduleKey === "gearbox" && (
        <GearboxResultView result={envelope.result as GearboxAnalysis} />
      )}
      {moduleKey === "acceleration" && (
        <AccelerationResultView result={envelope.result as AccelerationResult} />
      )}
      {moduleKey === "braking" && <BrakingResultView result={envelope.result as BrakingResult} />}
      {moduleKey === "fuel" && <FuelResultView result={envelope.result as FuelResult} />}
      {moduleKey === "road" && <RoadResultView result={envelope.result as RoadResult} />}

      <Provenance meta={envelope.meta} />
    </div>
  );
}
