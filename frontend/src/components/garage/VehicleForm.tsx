import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { Icon } from "../ui/Icon";
import { Button } from "../ui/Button";
import { ConfirmationDialog } from "../ui/ConfirmationDialog";
import { Input, Select } from "../ui/Field";
import { Panel } from "../ui/Panel";
import { Tooltip } from "../ui/Tooltip";
import { Notice } from "../feedback/Notice";
import { usePreferences } from "../../state/PreferencesContext";
import type { FuelType, VehicleConfig } from "../../engine";
import type { VehicleInput } from "../../services/repositories/types";
import {
  fieldMeta,
  mapDiagnostics,
  parseVehicleForm,
  valuesFromVehicle,
  type VehicleFormValues,
} from "./vehicleFormModel";
import styles from "./VehicleForm.module.css";

type StringGroup = "engine" | "transmission" | "wheels" | "aero" | "tires" | "fuel" | "dynamics";
type StringKeys<T> = { [K in keyof T]: T[K] extends string ? K : never }[keyof T];

const FUEL_TYPES: readonly { value: FuelType; label: string }[] = [
  { value: "petrol", label: "Petrol" },
  { value: "diesel", label: "Diesel" },
  { value: "e10", label: "E10 petrol blend" },
  { value: "e85", label: "E85" },
  { value: "custom", label: "Custom / other" },
];

function Hint({ label }: { label: string }) {
  return (
    <Tooltip label={label}>
      <button type="button" className={styles.hintButton} aria-label={`Guidance: ${label}`}>
        <Icon name="info" size={14} />
      </button>
    </Tooltip>
  );
}

function Section({
  title,
  description,
  hint,
  children,
}: {
  title: string;
  description: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <Panel
      eyebrow="Specification"
      title={title}
      description={description}
      actions={<Hint label={hint} />}
    >
      <div className={styles.grid}>{children}</div>
    </Panel>
  );
}

interface VehicleFormProps {
  initial: VehicleConfig | VehicleInput;
  submitLabel: string;
  submitting?: boolean;
  serverError?: string | null;
  onSubmit: (input: VehicleInput) => Promise<void> | void;
  onCancel: () => void;
  cancelLabel?: string;
  secondaryActions?: ReactNode;
}

export function VehicleForm({
  initial,
  submitLabel,
  submitting = false,
  serverError = null,
  onSubmit,
  onCancel,
  cancelLabel = "Back to garage",
  secondaryActions,
}: VehicleFormProps) {
  const { preferences } = usePreferences();
  const [unitSystem] = useState(preferences.unitSystem);
  const initialValues = useMemo(() => valuesFromVehicle(initial, unitSystem), [initial, unitSystem]);
  const [values, setValues] = useState<VehicleFormValues>(initialValues);
  const [dirty, setDirty] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const meta = useMemo(() => fieldMeta(unitSystem), [unitSystem]);

  const parsed = useMemo(() => parseVehicleForm(values, unitSystem), [values, unitSystem]);
  const engineErrors = useMemo(
    () => (parsed.report ? mapDiagnostics(parsed.report.errors) : {}),
    [parsed.report],
  );
  const errors = { ...parsed.parseErrors, ...engineErrors };
  const errorPaths = Object.keys(errors);
  const warningDiagnostics = parsed.report?.warnings ?? [];

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const update = <K extends keyof VehicleFormValues>(key: K, value: VehicleFormValues[K]) => {
    setValues((previous) => ({ ...previous, [key]: value }));
    setDirty(true);
  };

  const updateString = <G extends StringGroup>(
    group: G,
    key: StringKeys<VehicleFormValues[G]>,
    value: string,
  ) => {
    setValues((previous) => ({
      ...previous,
      [group]: { ...previous[group], [key]: value },
    }));
    setDirty(true);
  };

  const updateGearRatio = (index: number, value: string) => {
    setValues((previous) => ({
      ...previous,
      transmission: {
        ...previous.transmission,
        gearRatios: previous.transmission.gearRatios.map((row, rowIndex) =>
          rowIndex === index ? { ...row, value } : row,
        ),
      },
    }));
    setDirty(true);
  };

  const addGearRatio = () => {
    setValues((previous) => ({
      ...previous,
      transmission: {
        ...previous.transmission,
        gearRatios: [
          ...previous.transmission.gearRatios,
          { key: `gear-${Date.now()}-${previous.transmission.gearRatios.length}`, value: "" },
        ],
      },
    }));
    setDirty(true);
  };

  const removeGearRatio = (index: number) => {
    setValues((previous) => ({
      ...previous,
      transmission: {
        ...previous.transmission,
        gearRatios: previous.transmission.gearRatios.filter((_, rowIndex) => rowIndex !== index),
      },
    }));
    setDirty(true);
  };

  const updateCurveRow = (index: number, key: "rpm" | "torqueNm", value: string) => {
    setValues((previous) => ({
      ...previous,
      torqueCurve: previous.torqueCurve.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row,
      ),
    }));
    setDirty(true);
  };

  const addCurveRow = () => {
    setValues((previous) => ({
      ...previous,
      torqueCurve: [
        ...previous.torqueCurve,
        {
          key: `curve-${Date.now()}-${previous.torqueCurve.length}`,
          rpm: "",
          torqueNm: "",
        },
      ],
    }));
    setDirty(true);
  };

  const removeCurveRow = (index: number) => {
    setValues((previous) => ({
      ...previous,
      torqueCurve: previous.torqueCurve.filter((_, rowIndex) => rowIndex !== index),
    }));
    setDirty(true);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);
    if (!parsed.input) {
      summaryRef.current?.focus();
      return;
    }
    await onSubmit(parsed.input);
  };

  const handleCancel = () => {
    if (dirty) {
      setConfirmCancel(true);
      return;
    }
    onCancel();
  };

  const errorFor = (path: string): string | undefined => {
    if (!submitAttempted && !errors[path]) return undefined;
    return errors[path];
  };

  const numberField = (path: string, value: string, onChange: (value: string) => void) => {
    const info = meta[path];
    if (!info) return null;
    return (
      <Input
        key={path}
        id={`field-${path.replace(/\./g, "-")}`}
        type="number"
        inputMode="decimal"
        step="any"
        label={info.unit ? `${info.label} (${info.unit})` : info.label}
        title={info.hint}
        value={value}
        error={errorFor(path)}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      {serverError && (
        <Notice tone="danger" title="The vehicle could not be saved" live>
          {serverError}
        </Notice>
      )}

      <div
        ref={summaryRef}
        tabIndex={-1}
        className={styles.summaryAnchor}
        aria-live="polite"
      >
        {submitAttempted && errorPaths.length > 0 && (
          <Notice tone="danger" title={`Resolve ${errorPaths.length} blocking field${errorPaths.length === 1 ? "" : "s"}`}>
            <ul className={styles.summaryList}>
              {errorPaths.map((path) => (
                <li key={path}>
                  <a
                    href={`#field-${path.replace(/\./g, "-")}`}
                    onClick={(event) => {
                      event.preventDefault();
                      document
                        .getElementById(`field-${path.replace(/\./g, "-")}`)
                        ?.focus();
                    }}
                  >
                    {meta[path]?.label ?? path}
                  </a>
                  {": "}
                  {errors[path]}
                </li>
              ))}
            </ul>
          </Notice>
        )}
        {warningDiagnostics.length > 0 && (
          <Notice tone="warning" title={`${warningDiagnostics.length} engineering warning${warningDiagnostics.length === 1 ? "" : "s"}`}>
            <ul className={styles.summaryList}>
              {warningDiagnostics.map((warning, index) => (
                <li key={`${warning.code}-${index}`}>{warning.message}</li>
              ))}
            </ul>
          </Notice>
        )}
      </div>

      <Section
        title="Identity"
        description="How the record is named and how drive reaches the road."
        hint="The name is used for saved runs and the active-vehicle context. Drivetrain sets the driven axle."
      >
        <Input
          id="field-name"
          label="Vehicle name"
          value={values.name}
          error={errorFor("name")}
          hint="Required. Shown in the garage, cockpit, and saved runs."
          onChange={(event) => update("name", event.target.value)}
          autoComplete="off"
        />
        <Input
          id="field-manufacturer"
          label="Manufacturer"
          value={values.manufacturer}
          error={errorFor("manufacturer")}
          onChange={(event) => update("manufacturer", event.target.value)}
          autoComplete="off"
        />
        <Input
          id="field-model"
          label="Model"
          value={values.model}
          error={errorFor("model")}
          onChange={(event) => update("model", event.target.value)}
          autoComplete="off"
        />
        <Select
          id="field-drivetrain"
          label="Drivetrain"
          value={values.drivetrain}
          error={errorFor("drivetrain")}
          hint="AWD splits available traction across both axles."
          onChange={(event) => update("drivetrain", event.target.value as VehicleFormValues["drivetrain"])}
        >
          <option value="FWD">Front-wheel drive</option>
          <option value="RWD">Rear-wheel drive</option>
          <option value="AWD">All-wheel drive</option>
        </Select>
        {numberField("massKg", values.massKg, (value) => update("massKg", value))}
      </Section>

      <Section
        title="Engine"
        description="Nameplate peaks define the derived curve unless a measured curve is supplied."
        hint="Power is always derived from torque and engine speed. Peak speeds must sit strictly between idle and redline."
      >
        {numberField("engine.idleRpm", values.engine.idleRpm, (value) =>
          updateString("engine", "idleRpm", value),
        )}
        {numberField("engine.redlineRpm", values.engine.redlineRpm, (value) =>
          updateString("engine", "redlineRpm", value),
        )}
        {numberField("engine.peakPowerKw", values.engine.peakPowerKw, (value) =>
          updateString("engine", "peakPowerKw", value),
        )}
        {numberField("engine.peakPowerRpm", values.engine.peakPowerRpm, (value) =>
          updateString("engine", "peakPowerRpm", value),
        )}
        {numberField("engine.peakTorqueNm", values.engine.peakTorqueNm, (value) =>
          updateString("engine", "peakTorqueNm", value),
        )}
        {numberField("engine.peakTorqueRpm", values.engine.peakTorqueRpm, (value) =>
          updateString("engine", "peakTorqueRpm", value),
        )}

        <div className={styles.fullWidth}>
          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={values.torqueCurveEnabled}
              onChange={(event) => {
                update("torqueCurveEnabled", event.target.checked);
                if (event.target.checked && values.torqueCurve.length === 0) addCurveRow();
              }}
            />
            <span>Use a measured torque curve</span>
          </label>
          <p className={styles.helpText}>
            Optional. Provide at least four points, including idle and redline, in ascending RPM.
            Without a curve, the engine derives one from the nameplate peaks.
          </p>

          {values.torqueCurveEnabled && (
            <div className={styles.rows}>
              {values.torqueCurve.map((row, index) => (
                <div key={row.key} className={styles.row}>
                  <Input
                    id={`field-engine-torqueCurve-${index}-rpm`}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    label={`Point ${index + 1} · speed (rpm)`}
                    value={row.rpm}
                    error={errorFor(`engine.torqueCurve.${index}.rpm`)}
                    onChange={(event) => updateCurveRow(index, "rpm", event.target.value)}
                  />
                  <Input
                    id={`field-engine-torqueCurve-${index}-torqueNm`}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    label={`Point ${index + 1} · torque (${unitSystem === "imperial" ? "lbf·ft" : "N·m"})`}
                    value={row.torqueNm}
                    error={errorFor(`engine.torqueCurve.${index}.torqueNm`)}
                    onChange={(event) => updateCurveRow(index, "torqueNm", event.target.value)}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeCurveRow(index)}
                    className={styles.rowAction}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <div className={styles.rowFooter}>
                <Button variant="secondary" size="sm" onClick={addCurveRow}>
                  Add torque point
                </Button>
                {errorFor("engine.torqueCurve") && (
                  <p className={styles.groupError}>{errorFor("engine.torqueCurve")}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </Section>

      <Section
        title="Transmission"
        description="Ratios are first gear first. Every gear must be lower than the one before it."
        hint="Final drive multiplies every ratio. Efficiency is a single crank-to-wheel value."
      >
        <div className={styles.fullWidth}>
          <div className={styles.rows}>
            {values.transmission.gearRatios.map((row, index) => (
              <div key={row.key} className={styles.row}>
                <Input
                  id={`field-transmission-gearRatios-${index}`}
                  type="number"
                  inputMode="decimal"
                  step="any"
                  label={`Gear ${index + 1} ratio`}
                  value={row.value}
                  error={errorFor(`transmission.gearRatios.${index}`)}
                  onChange={(event) => updateGearRatio(index, event.target.value)}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeGearRatio(index)}
                  disabled={values.transmission.gearRatios.length <= 1}
                  className={styles.rowAction}
                >
                  Remove
                </Button>
              </div>
            ))}
            <div className={styles.rowFooter}>
              <Button variant="secondary" size="sm" onClick={addGearRatio}>
                Add gear
              </Button>
              {errorFor("transmission.gearRatios") && (
                <p className={styles.groupError}>{errorFor("transmission.gearRatios")}</p>
              )}
            </div>
          </div>
        </div>
        {numberField("transmission.finalDrive", values.transmission.finalDrive, (value) =>
          updateString("transmission", "finalDrive", value),
        )}
        {numberField("transmission.efficiency", values.transmission.efficiency, (value) =>
          updateString("transmission", "efficiency", value),
        )}
        {numberField("transmission.shiftTimeMs", values.transmission.shiftTimeMs, (value) =>
          updateString("transmission", "shiftTimeMs", value),
        )}
      </Section>

      <Section
        title="Wheels and aero"
        description="Rolling radius, rotational inertia, and the drag area carried into every solver."
        hint="Rolling radius is the loaded tire radius. Air density is an input, not a weather model."
      >
        {numberField("wheels.rollingRadiusM", values.wheels.rollingRadiusM, (value) =>
          updateString("wheels", "rollingRadiusM", value),
        )}
        {numberField("wheels.wheelInertiaKgm2", values.wheels.wheelInertiaKgm2, (value) =>
          updateString("wheels", "wheelInertiaKgm2", value),
        )}
        {numberField("aero.dragCoefficient", values.aero.dragCoefficient, (value) =>
          updateString("aero", "dragCoefficient", value),
        )}
        {numberField("aero.frontalAreaM2", values.aero.frontalAreaM2, (value) =>
          updateString("aero", "frontalAreaM2", value),
        )}
        {numberField("aero.airDensityKgM3", values.aero.airDensityKgM3, (value) =>
          updateString("aero", "airDensityKgM3", value),
        )}
      </Section>

      <Section
        title="Tires"
        description="One peak-friction coefficient and one constant rolling-resistance coefficient."
        hint="There is no slip-ratio curve in this engine. Grip is a peak force cap."
      >
        {numberField(
          "tires.rollingResistanceCoefficient",
          values.tires.rollingResistanceCoefficient,
          (value) => updateString("tires", "rollingResistanceCoefficient", value),
        )}
        {numberField("tires.longitudinalMu", values.tires.longitudinalMu, (value) =>
          updateString("tires", "longitudinalMu", value),
        )}
      </Section>

      <Section
        title="Fuel"
        description="Fuel properties drive economy, range, and CO₂ estimates."
        hint="Fuel type fills defaults for density, BSFC, idle flow, and CO₂ when the record is created."
      >
        <Select
          id="field-fuel-type"
          label="Fuel type"
          value={values.fuel.type}
          error={errorFor("fuel.type")}
          onChange={(event) =>
            update("fuel", { ...values.fuel, type: event.target.value as FuelType })
          }
        >
          {FUEL_TYPES.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        {numberField("fuel.densityKgPerL", values.fuel.densityKgPerL, (value) =>
          updateString("fuel", "densityKgPerL", value),
        )}
        {numberField("fuel.tankCapacityL", values.fuel.tankCapacityL, (value) =>
          updateString("fuel", "tankCapacityL", value),
        )}
        {numberField("fuel.bsfcMinGPerKwh", values.fuel.bsfcMinGPerKwh, (value) =>
          updateString("fuel", "bsfcMinGPerKwh", value),
        )}
        {numberField("fuel.idleFuelLph", values.fuel.idleFuelLph, (value) =>
          updateString("fuel", "idleFuelLph", value),
        )}
        {numberField("fuel.co2KgPerL", values.fuel.co2KgPerL, (value) =>
          updateString("fuel", "co2KgPerL", value),
        )}
      </Section>

      <Section
        title="Dynamics"
        description="Load transfer, reflected inertia, and the clutch-slip launch model."
        hint="Drive-axle share is the static load share. Launch speed is held during clutch slip."
      >
        {numberField("dynamics.wheelbaseM", values.dynamics.wheelbaseM, (value) =>
          updateString("dynamics", "wheelbaseM", value),
        )}
        {numberField("dynamics.cgHeightM", values.dynamics.cgHeightM, (value) =>
          updateString("dynamics", "cgHeightM", value),
        )}
        {numberField("dynamics.driveAxleShare", values.dynamics.driveAxleShare, (value) =>
          updateString("dynamics", "driveAxleShare", value),
        )}
        {numberField("dynamics.engineInertiaKgm2", values.dynamics.engineInertiaKgm2, (value) =>
          updateString("dynamics", "engineInertiaKgm2", value),
        )}
        {numberField("dynamics.launchRpm", values.dynamics.launchRpm, (value) =>
          updateString("dynamics", "launchRpm", value),
        )}
        {numberField("dynamics.clutchCapacityNm", values.dynamics.clutchCapacityNm, (value) =>
          updateString("dynamics", "clutchCapacityNm", value),
        )}
      </Section>

      {!parsed.input && errorPaths.length > 0 && !submitAttempted && (
        <Notice tone="warning" title="This draft is not yet simulatable">
          {errorPaths.length} field{errorPaths.length === 1 ? "" : "s"} need attention. Errors appear
          inline as you edit; saving runs the full engine validation.
        </Notice>
      )}

      <div className={styles.footer}>
        <div className={styles.footerActions}>
          <Button type="submit" variant="primary" isLoading={submitting}>
            {submitLabel}
          </Button>
          <Button variant="secondary" onClick={handleCancel} disabled={submitting}>
            {cancelLabel}
          </Button>
          {secondaryActions}
          {dirty && <span className={styles.dirty}>Unsaved changes</span>}
        </div>
        <div className={styles.footerNote}>
          <span>
            Validation runs the canonical engine. A saved record can be edited any time; snapshots
            keep their original vehicle copy.
          </span>
        </div>
      </div>

      <ConfirmationDialog
        open={confirmCancel}
        title="Discard unsaved changes?"
        description="This draft has not been saved. Leaving now loses every edit in this form."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => {
          setConfirmCancel(false);
          onCancel();
        }}
        onCancel={() => setConfirmCancel(false)}
      />
    </form>
  );
}
