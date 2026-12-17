import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  AccelerationSeriesPoint,
  BrakingTracePoint,
  EnginePerformancePoint,
  FuelOperatingPoint,
  GearSummary,
  RoadOperatingPoint,
} from "../engine";
import { DataTable, type DataColumn, type DataRow } from "./DataTable";
import { chartValue, num } from "./format";
import styles from "./SimulationCharts.module.css";

const TOOLTIP_STYLE = {
  background: "var(--color-surface-2)",
  border: "1px solid var(--color-line-strong)",
  borderRadius: 3,
  color: "var(--color-text-primary)",
  fontSize: 12,
} as const;

const LEGEND_STYLE = { fontSize: 12, color: "var(--color-text-secondary)" } as const;

function ChartFrame({
  title,
  summary,
  table,
  children,
}: {
  title: string;
  summary: string;
  table: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure className={styles.figure}>
      <figcaption className={styles.caption}>
        <span className={styles.title}>{title}</span>
        <span className={styles.summary}>{summary}</span>
      </figcaption>
      <div className={styles.plot} role="img" aria-label={summary}>
        {children}
      </div>
      <details className={styles.details}>
        <summary className={styles.detailsSummary}>Show chart data</summary>
        {table}
      </details>
    </figure>
  );
}

function axisProps(label: string) {
  return {
    stroke: "var(--chart-axis)",
    tick: { fill: "var(--chart-axis)", fontSize: 11 },
    tickLine: false,
    axisLine: { stroke: "var(--chart-grid)" },
    label: {
      value: label,
      position: "insideBottomRight" as const,
      offset: -2,
      fill: "var(--chart-axis)",
      fontSize: 11,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Engine performance                                                  */
/* ------------------------------------------------------------------ */

const engineColumns: readonly DataColumn[] = [
  { key: "rpm", label: "Engine speed (rpm)", numeric: true },
  { key: "torque", label: "Torque (N·m)", numeric: true },
  { key: "power", label: "Power (kW)", numeric: true },
];

export function EngineCurveChart({ points }: { points: readonly EnginePerformancePoint[] }) {
  const data = points.map((point) => ({
    rpm: chartValue(point.rpm, 0),
    torque: chartValue(point.torqueNm, 1),
    power: chartValue(point.powerKw, 1),
  }));
  const rows: DataRow[] = points.map((point, index) => ({
    key: String(index),
    cells: {
      rpm: num(point.rpm, 0),
      torque: num(point.torqueNm, 1),
      power: num(point.powerKw, 1),
    },
  }));

  return (
    <ChartFrame
      title="Torque and power across the rev range"
      summary="Line chart of crank torque in newton-metres and power in kilowatts against engine speed in rpm."
      table={<DataTable caption="Engine curve samples" columns={engineColumns} rows={rows} />}
    >
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={data} margin={{ top: 8, right: 24, bottom: 18, left: 8 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <XAxis dataKey="rpm" {...axisProps("rpm")} />
          <YAxis yAxisId="torque" {...axisProps("N·m")} />
          <YAxis yAxisId="power" orientation="right" {...axisProps("kW")} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--color-text-tertiary)" }} />
          <Legend wrapperStyle={LEGEND_STYLE} />
          <Line
            yAxisId="torque"
            type="monotone"
            dataKey="torque"
            name="Torque (N·m)"
            stroke="var(--chart-1)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            yAxisId="power"
            type="monotone"
            dataKey="power"
            name="Power (kW)"
            stroke="var(--chart-2)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Gearbox                                                             */
/* ------------------------------------------------------------------ */

const gearColumns: readonly DataColumn[] = [
  { key: "gear", label: "Gear", numeric: true },
  { key: "ratio", label: "Ratio", numeric: true },
  { key: "overall", label: "Overall", numeric: true },
  { key: "torque", label: "Wheel torque (N·m)", numeric: true },
  { key: "force", label: "Wheel force (N)", numeric: true },
  { key: "idle", label: "Idle speed (km/h)", numeric: true },
  { key: "redline", label: "Redline speed (km/h)", numeric: true },
  { key: "rpm100", label: "rpm at 100 km/h", numeric: true },
  { key: "postShift", label: "Post-shift rpm", numeric: true },
];

export function GearForceChart({ gears }: { gears: readonly GearSummary[] }) {
  const data = gears.map((gear) => ({
    gear: `${gear.gear}`,
    force: chartValue(gear.wheelForceAtPeakTorqueN, 0),
  }));
  const rows: DataRow[] = gears.map((gear) => ({
    key: String(gear.gear),
    cells: {
      gear: String(gear.gear),
      ratio: num(gear.ratio, 3),
      overall: num(gear.overallRatio, 2),
      torque: num(gear.wheelTorqueAtPeakTorqueNm, 0),
      force: num(gear.wheelForceAtPeakTorqueN, 0),
      idle: num(gear.speedAtIdleKph, 1),
      redline: num(gear.speedAtRedlineKph, 1),
      rpm100: gear.engineRpmAt100Kph === null ? "—" : num(gear.engineRpmAt100Kph, 0),
      postShift: gear.postShiftEngineRpm === null ? "Top gear" : num(gear.postShiftEngineRpm, 0),
    },
  }));

  return (
    <ChartFrame
      title="Wheel force at peak crank torque"
      summary="Bar chart of the wheel force each gear produces at peak engine torque, in newtons."
      table={<DataTable caption="Gear table" columns={gearColumns} rows={rows} />}
    >
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 18, left: 8 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="gear" {...axisProps("Gear")} />
          <YAxis {...axisProps("N")} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--color-text-tertiary)" }} />
          <Bar dataKey="force" name="Wheel force (N)" fill="var(--chart-2)" radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Acceleration                                                        */
/* ------------------------------------------------------------------ */

export function AccelerationTraceChart({
  series,
}: {
  series: readonly AccelerationSeriesPoint[];
}) {
  const data = series.map((point) => ({
    t: chartValue(point.tS, 2),
    speed: chartValue(point.vKph, 1),
    accel: chartValue(point.aMps2, 2),
  }));
  const columns: readonly DataColumn[] = [
    { key: "t", label: "Time (s)", numeric: true },
    { key: "speed", label: "Speed (km/h)", numeric: true },
    { key: "accel", label: "Acceleration (m/s²)", numeric: true },
    { key: "gear", label: "Gear", numeric: true },
    { key: "phase", label: "Phase" },
    { key: "traction", label: "Traction limited" },
  ];
  const rows: DataRow[] = series.map((point, index) => ({
    key: String(index),
    cells: {
      t: num(point.tS, 2),
      speed: num(point.vKph, 1),
      accel: num(point.aMps2, 2),
      gear: String(point.gear),
      phase: point.phase.replace("_", " ").toLowerCase(),
      traction: point.tractionLimited ? "Yes" : "No",
    },
  }));

  return (
    <ChartFrame
      title="Speed and acceleration over time"
      summary="Line chart of vehicle speed in km/h and longitudinal acceleration in metres per second squared against time in seconds."
      table={<DataTable caption="Acceleration trace" columns={columns} rows={rows} />}
    >
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={data} margin={{ top: 8, right: 24, bottom: 18, left: 8 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <XAxis dataKey="t" {...axisProps("s")} />
          <YAxis yAxisId="speed" {...axisProps("km/h")} />
          <YAxis yAxisId="accel" orientation="right" {...axisProps("m/s²")} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--color-text-tertiary)" }} />
          <Legend wrapperStyle={LEGEND_STYLE} />
          <Line
            yAxisId="speed"
            type="monotone"
            dataKey="speed"
            name="Speed (km/h)"
            stroke="var(--chart-2)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            yAxisId="accel"
            type="monotone"
            dataKey="accel"
            name="Acceleration (m/s²)"
            stroke="var(--chart-1)"
            strokeWidth={1.5}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Braking                                                             */
/* ------------------------------------------------------------------ */

export function BrakingTraceChart({ trace }: { trace: readonly BrakingTracePoint[] }) {
  const data = trace.map((point) => ({
    t: chartValue(point.tS, 2),
    speed: chartValue(point.speedKph, 1),
    decel: chartValue(point.decelerationMps2, 2),
  }));
  const columns: readonly DataColumn[] = [
    { key: "t", label: "Time (s)", numeric: true },
    { key: "speed", label: "Speed (km/h)", numeric: true },
    { key: "decel", label: "Deceleration (m/s²)", numeric: true },
    { key: "distance", label: "Distance (m)", numeric: true },
    { key: "phase", label: "Phase" },
  ];
  const rows: DataRow[] = trace.map((point, index) => ({
    key: String(index),
    cells: {
      t: num(point.tS, 2),
      speed: num(point.speedKph, 1),
      decel: num(point.decelerationMps2, 2),
      distance: num(point.distanceM, 1),
      phase: point.phase.toLowerCase(),
    },
  }));

  return (
    <ChartFrame
      title="Speed through the stop"
      summary="Line chart of vehicle speed in km/h and deceleration in metres per second squared against time in seconds."
      table={<DataTable caption="Braking trace" columns={columns} rows={rows} />}
    >
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={data} margin={{ top: 8, right: 24, bottom: 18, left: 8 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <XAxis dataKey="t" {...axisProps("s")} />
          <YAxis yAxisId="speed" {...axisProps("km/h")} />
          <YAxis yAxisId="decel" orientation="right" {...axisProps("m/s²")} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--color-text-tertiary)" }} />
          <Legend wrapperStyle={LEGEND_STYLE} />
          <Line
            yAxisId="speed"
            type="monotone"
            dataKey="speed"
            name="Speed (km/h)"
            stroke="var(--chart-2)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            yAxisId="decel"
            type="monotone"
            dataKey="decel"
            name="Deceleration (m/s²)"
            stroke="var(--chart-1)"
            strokeWidth={1.5}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Fuel                                                                */
/* ------------------------------------------------------------------ */

export function FuelSweepChart({ sweep }: { sweep: readonly FuelOperatingPoint[] }) {
  const data = sweep
    .filter((point) => point.feasible && point.economyLPer100Km !== null)
    .map((point) => ({
      speed: chartValue(point.speedKph, 1),
      economy: chartValue(point.economyLPer100Km ?? 0, 2),
      flow: point.fuelFlowLph === null ? null : chartValue(point.fuelFlowLph, 2),
    }));
  const columns: readonly DataColumn[] = [
    { key: "speed", label: "Speed (km/h)", numeric: true },
    { key: "gear", label: "Gear", numeric: true },
    { key: "economy", label: "L/100 km", numeric: true },
    { key: "flow", label: "Flow (L/h)", numeric: true },
    { key: "range", label: "Range (km)", numeric: true },
    { key: "co2", label: "CO₂ (g/km)", numeric: true },
  ];
  const rows: DataRow[] = sweep.map((point, index) => ({
    key: String(index),
    muted: !point.feasible,
    cells: {
      speed: num(point.speedKph, 0),
      gear: point.gear === null ? "—" : String(point.gear),
      economy: num(point.economyLPer100Km, 2),
      flow: num(point.fuelFlowLph, 2),
      range: num(point.rangeKm, 0),
      co2: point.co2KgPerKm === null ? "—" : num(point.co2KgPerKm * 1000, 0),
    },
  }));

  return (
    <ChartFrame
      title="Fuel economy across the speed sweep"
      summary="Line chart of fuel consumption in litres per 100 kilometres against road speed in km/h for feasible operating points."
      table={<DataTable caption="Fuel speed sweep" columns={columns} rows={rows} />}
    >
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={data} margin={{ top: 8, right: 24, bottom: 18, left: 8 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <XAxis dataKey="speed" {...axisProps("km/h")} />
          <YAxis {...axisProps("L/100 km")} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--color-text-tertiary)" }} />
          <Legend wrapperStyle={LEGEND_STYLE} />
          <Line
            type="monotone"
            dataKey="economy"
            name="L/100 km"
            stroke="var(--chart-3)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Road                                                                */
/* ------------------------------------------------------------------ */

export function RoadResistanceChart({ sweep }: { sweep: readonly RoadOperatingPoint[] }) {
  const data = sweep.map((point) => ({
    grade: chartValue(point.gradePct, 1),
    drag: chartValue(point.dragN, 0),
    rolling: chartValue(point.rollingN, 0),
    gravity: chartValue(point.gradeN, 0),
  }));
  const columns: readonly DataColumn[] = [
    { key: "grade", label: "Grade (%)", numeric: true },
    { key: "drag", label: "Drag (N)", numeric: true },
    { key: "rolling", label: "Rolling (N)", numeric: true },
    { key: "gravity", label: "Grade (N)", numeric: true },
    { key: "total", label: "Total resistance (N)", numeric: true },
    { key: "net", label: "Net force (N)", numeric: true },
    { key: "maintain", label: "Maintains speed" },
  ];
  const rows: DataRow[] = sweep.map((point, index) => ({
    key: String(index),
    cells: {
      grade: num(point.gradePct, 1),
      drag: num(point.dragN, 0),
      rolling: num(point.rollingN, 0),
      gravity: num(point.gradeN, 0),
      total: num(point.totalResistanceN, 0),
      net: num(point.netForceN, 0),
      maintain: point.canMaintainSpeed ? "Yes" : "No",
    },
  }));

  return (
    <ChartFrame
      title="Resistance split across the grade sweep"
      summary="Stacked bar chart of aerodynamic drag, rolling resistance, and gravity resistance in newtons at each road grade."
      table={<DataTable caption="Road grade sweep" columns={columns} rows={rows} />}
    >
      <ResponsiveContainer width="100%" height={320}>
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 18, left: 8 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="grade" {...axisProps("% grade")} />
          <YAxis {...axisProps("N")} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--color-text-tertiary)" }} />
          <Legend wrapperStyle={LEGEND_STYLE} />
          <Bar dataKey="drag" stackId="resistance" name="Drag (N)" fill="var(--chart-2)" />
          <Bar dataKey="rolling" stackId="resistance" name="Rolling (N)" fill="var(--chart-4)" />
          <Bar dataKey="gravity" stackId="resistance" name="Grade (N)" fill="var(--chart-1)" />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export function RoadSpeedChart({ sweep }: { sweep: readonly RoadOperatingPoint[] }) {
  const data = sweep.map((point) => ({
    speed: chartValue(point.speedKph, 1),
    available: chartValue(point.availableForceN, 0),
    resistance: chartValue(point.totalResistanceN, 0),
  }));
  const columns: readonly DataColumn[] = [
    { key: "speed", label: "Speed (km/h)", numeric: true },
    { key: "rpm", label: "Engine speed (rpm)", numeric: true },
    { key: "available", label: "Available force (N)", numeric: true },
    { key: "resistance", label: "Resistance (N)", numeric: true },
    { key: "net", label: "Net force (N)", numeric: true },
    { key: "maintain", label: "Maintains speed" },
  ];
  const rows: DataRow[] = sweep.map((point, index) => ({
    key: String(index),
    cells: {
      speed: num(point.speedKph, 0),
      rpm: num(point.engineRpm, 0),
      available: num(point.availableForceN, 0),
      resistance: num(point.totalResistanceN, 0),
      net: num(point.netForceN, 0),
      maintain: point.canMaintainSpeed ? "Yes" : "No",
    },
  }));

  return (
    <ChartFrame
      title="Available force against road load"
      summary="Line chart of available drive force and total resistance in newtons against vehicle speed in km/h."
      table={<DataTable caption="Road speed sweep" columns={columns} rows={rows} />}
    >
      <ResponsiveContainer width="100%" height={320}>
        <LineChart data={data} margin={{ top: 8, right: 24, bottom: 18, left: 8 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" />
          <XAxis dataKey="speed" {...axisProps("km/h")} />
          <YAxis {...axisProps("N")} />
          <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: "var(--color-text-tertiary)" }} />
          <Legend wrapperStyle={LEGEND_STYLE} />
          <Line
            type="monotone"
            dataKey="available"
            name="Available force (N)"
            stroke="var(--chart-2)"
            strokeWidth={2}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="resistance"
            name="Resistance (N)"
            stroke="var(--chart-1)"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
