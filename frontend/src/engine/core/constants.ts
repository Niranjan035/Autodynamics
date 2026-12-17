/**
 * Engine-wide constants. All values are SI unless the name says otherwise.
 *
 * Versioning: `ENGINE_VERSION` follows semver independently of the application.
 * A change to an equation, constant, default factor, or output semantic is a
 * model change and requires a version decision plus documentation updates.
 */

/** Engine implementation version. */
export const ENGINE_VERSION = "0.3.0";

/** Standard gravity (m/s²), per docs/engineering/vehicle-models.md §2.4. */
export const STANDARD_GRAVITY_MPS2 = 9.80665;

/** Reference dry-air density at 15 °C and 101.325 kPa (kg/m³). */
export const STANDARD_AIR_DENSITY_KG_M3 = 1.225;

/** Reference air temperature (K), informational only. */
export const REFERENCE_AIR_TEMPERATURE_K = 288.15;

/** Exact quarter-mile distance (m). */
export const QUARTER_MILE_M = 402.336;

/** Exact 60 mph in m/s. */
export const SIXTY_MPH_MPS = 26.8224;

/** Exact 1 km/h in m/s. */
export const KMH_PER_MPS = 3.6;

/** Exact 1 mph in m/s. */
export const MPH_MPS = 0.44704;

/** Seconds per hour. */
export const SECONDS_PER_HOUR = 3600;

/** Grams per kilogram. */
export const GRAMS_PER_KG = 1000;

/** Engine speed conversion factor: rpm → rad/s (π/30). */
export const RPM_TO_RAD_S = Math.PI / 30;

/** Engine speed conversion factor: rad/s → rpm (30/π). */
export const RAD_S_TO_RPM = 30 / Math.PI;

/** Model version per public engine model. */
export const MODEL_VERSIONS = {
  VEHICLE: "1.0.0",
  ENGINE_CURVE: "1.0.0",
  GEARBOX: "1.0.0",
  ACCELERATION: "1.0.0",
  BRAKING: "1.0.0",
  FUEL: "1.0.0",
  ROAD: "1.0.0",
} as const;

/**
 * Documented default advanced-dynamics values used by `createVehicleConfig`.
 * They are initial engineering defaults, not measurements.
 */
export const DEFAULT_DYNAMICS = {
  wheelbaseM: 2.7,
  cgHeightM: 0.55,
  engineInertiaKgm2: 0.22,
  shiftTimeMs: 250,
  wheelInertiaKgm2: 3.6,
} as const;

/** Default static normal-load share on the driven axle. */
export const DEFAULT_DRIVE_AXLE_SHARE = {
  FWD: 0.6,
  RWD: 0.5,
  AWD: 1.0,
} as const;

/** Default fuel properties by fuel type. Densities in kg/L, BSFC in g/kWh. */
export const DEFAULT_FUEL_PROPERTIES = {
  petrol: {
    densityKgPerL: 0.745,
    bsfcMinGPerKwh: 300,
    idleFuelLph: 0.7,
    co2KgPerL: 2.31,
  },
  diesel: {
    densityKgPerL: 0.832,
    bsfcMinGPerKwh: 225,
    idleFuelLph: 0.6,
    co2KgPerL: 2.68,
  },
  e10: {
    densityKgPerL: 0.75,
    bsfcMinGPerKwh: 295,
    idleFuelLph: 0.7,
    co2KgPerL: 2.16,
  },
  e85: {
    densityKgPerL: 0.785,
    bsfcMinGPerKwh: 340,
    idleFuelLph: 0.8,
    co2KgPerL: 1.61,
  },
  custom: {
    densityKgPerL: 0.745,
    bsfcMinGPerKwh: 300,
    idleFuelLph: 0.7,
    co2KgPerL: 2.31,
  },
} as const;

/** Default auxiliary electrical/mechanical load for the fuel model (kW). */
export const DEFAULT_ACCESSORY_LOAD_KW = 0;

/** Default driver reaction time used by the braking model (s). */
export const DEFAULT_REACTION_TIME_S = 1;

/** Default cruise fuel gear-selection minimum engine speed (rpm). */
export const FUEL_GEAR_MIN_RPM = 1200;

/** Default acceleration integration step (s). */
export const DEFAULT_INTEGRATION_STEP_S = 0.01;

/** Precise acceleration integration step (s). */
export const PRECISE_INTEGRATION_STEP_S = 0.005;

/** Series sampling interval for acceleration results (s). */
export const SERIES_SAMPLE_INTERVAL_S = 0.02;

/** Fixed-point traction iteration limit. */
export const TRACTION_ITERATION_LIMIT = 10;

/** Fixed-point traction convergence tolerance (m/s²). */
export const TRACTION_CONVERGENCE_MPS2 = 1e-4;

/** Upshift hysteresis below redline (rpm). */
export const UPSHIFT_HYSTERESIS_RPM = 20;

/** Default acceleration-run time cap (s). */
export const DEFAULT_MAX_TIME_S = 120;

/** Default acceleration-run distance cap (m). */
export const DEFAULT_MAX_DISTANCE_M = 20_000;

/** Grade hard envelope (percent). */
export const GRADE_HARD_LIMIT_PCT = 60;

/** Grade typical envelope (percent). */
export const GRADE_TYPICAL_LIMIT_PCT = 20;

/** Default brake-system deceleration cap is absent (grip-limited). */
export const DEFAULT_BRAKE_DECEL_CAP_MPS2: number | null = null;

/** Unit labels used in result metadata. */
export const UNIT = {
  mps: "m/s",
  kph: "km/h",
  mph: "mph",
  radS: "rad/s",
  rpm: "rpm",
  nm: "N·m",
  w: "W",
  kw: "kW",
  n: "N",
  kg: "kg",
  m: "m",
  km: "km",
  s: "s",
  mps2: "m/s²",
  rad: "rad",
  deg: "°",
  pct: "%",
  l: "L",
  lph: "L/h",
  lPer100Km: "L/100 km",
  kmPerL: "km/L",
  gPerKwh: "g/kWh",
  kgM3: "kg/m³",
  kgPerL: "kg/L",
  kgPerKm: "kg/km",
} as const;
