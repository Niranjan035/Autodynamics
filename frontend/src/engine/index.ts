/**
 * MOTTRIX simulation engine public API.
 *
 * Pure TypeScript only: no React, router, DOM, browser storage, clocks, or
 * randomness. The application layer normalizes a `VehicleConfig`, supplies a
 * `SimulationContext`, calls a model, and renders the returned result envelope.
 */

/* ------------------------------------------------------------------ */
/* Core: constants and units                                           */
/* ------------------------------------------------------------------ */

export {
  DEFAULT_ACCESSORY_LOAD_KW,
  DEFAULT_BRAKE_DECEL_CAP_MPS2,
  DEFAULT_DRIVE_AXLE_SHARE,
  DEFAULT_DYNAMICS,
  DEFAULT_FUEL_PROPERTIES,
  DEFAULT_INTEGRATION_STEP_S,
  DEFAULT_MAX_DISTANCE_M,
  DEFAULT_MAX_TIME_S,
  DEFAULT_REACTION_TIME_S,
  ENGINE_VERSION,
  FUEL_GEAR_MIN_RPM,
  GRADE_HARD_LIMIT_PCT,
  GRADE_TYPICAL_LIMIT_PCT,
  GRAMS_PER_KG,
  KMH_PER_MPS,
  MODEL_VERSIONS,
  MPH_MPS,
  PRECISE_INTEGRATION_STEP_S,
  QUARTER_MILE_M,
  RAD_S_TO_RPM,
  REFERENCE_AIR_TEMPERATURE_K,
  RPM_TO_RAD_S,
  SECONDS_PER_HOUR,
  SERIES_SAMPLE_INTERVAL_S,
  SIXTY_MPH_MPS,
  STANDARD_AIR_DENSITY_KG_M3,
  STANDARD_GRAVITY_MPS2,
  TRACTION_CONVERGENCE_MPS2,
  TRACTION_ITERATION_LIMIT,
  UNIT,
  UPSHIFT_HYSTERESIS_RPM,
} from "./core/constants";

export {
  celsiusToKelvin,
  degToGradePct,
  degToRad,
  durationHours,
  fuelUsedLitres,
  ft2ToM2,
  ftToM,
  gradePctToDeg,
  gradePctToRad,
  hpToKw,
  hpToW,
  kgToLb,
  kgToTonne,
  kelvinToCelsius,
  kgfMToNm,
  kmPerLToLPer100Km,
  kmToM,
  kphToMph,
  kmhToMps,
  kwToHp,
  kwToPs,
  kwToW,
  lbToKg,
  lbfFtToNm,
  lPer100KmToKmPerL,
  lPer100KmToUkMpg,
  lPer100KmToUsMpg,
  litresPerHourToLPer100Km,
  litresToUkGal,
  litresToUsGal,
  massFlowGpsToVolumeLph,
  m2ToFt2,
  milesToM,
  mphToKph,
  mphToMps,
  mpsToKmh,
  mpsToMph,
  mToFt,
  mToKm,
  mToMiles,
  nmToKgfM,
  nmToLbfFt,
  psToKw,
  psToW,
  radSToRpm,
  radToDeg,
  radToGradePct,
  rpmToRadS,
  tonneToKg,
  ukGalToLitres,
  ukMpgToLPer100Km,
  usGalToLitres,
  usMpgToLPer100Km,
  wToHp,
  wToKw,
  wToPs,
} from "./core/units";

export {
  bisect,
  clamp,
  crossingFraction,
  goldenSectionMaximum,
  interpolateAtFraction,
  isFiniteNumber,
  lerp,
  nearlyEqual,
  rk4Kinematics,
} from "./core/numerics";
export type {
  BisectionOptions,
  BisectionResult,
  GoldenSectionResult,
  KinematicState,
} from "./core/numerics";

/* ------------------------------------------------------------------ */
/* Core: diagnostics, results, validation, canonicalization            */
/* ------------------------------------------------------------------ */

export {
  DiagnosticCodes,
  assumptionByCode,
  assumptions,
  createDiagnostic,
  dedupeDiagnostics,
  errorDiagnostic,
  filterBySeverity,
  hasErrors,
  infoDiagnostic,
  warningDiagnostic,
} from "./core/diagnostics";
export type {
  Assumption,
  Diagnostic,
  DiagnosticCode,
  DiagnosticSeverity,
} from "./core/diagnostics";

export {
  SI_UNITS,
  buildMeta,
  engineFailure,
  engineSuccess,
  modelVersionFor,
} from "./core/result";
export type {
  EngineFailure,
  EngineMeta,
  EngineModel,
  EngineResult,
  EngineSuccess,
  MetaInput,
  SimulationContext,
  SimulationModule,
  UnitDescriptor,
} from "./core/result";

export {
  VEHICLE_LIMITS,
  checkArrayLength,
  checkNumber,
  checkRequiredString,
  isRecord,
} from "./core/validation";
export type { FieldLimit } from "./core/validation";

export { canonicalStringify } from "./core/canonical";
export type { CanonicalOptions } from "./core/canonical";

/* ------------------------------------------------------------------ */
/* Models: vehicle and engine curve                                    */
/* ------------------------------------------------------------------ */

export {
  cloneVehicleConfig,
  createVehicleConfig,
  normalizeVehicle,
  updateVehicleConfig,
  validateNormalizedVehicle,
  validateVehicleConfig,
} from "./models/vehicle";
export type {
  AeroConfigInput,
  Drivetrain,
  DynamicsConfigInput,
  EngineConfigInput,
  FuelConfigInput,
  FuelType,
  NormalizedEngine,
  NormalizedTransmission,
  NormalizedVehicle,
  SimulationInvocation,
  TireConfigInput,
  TorqueCurvePointInput,
  TransmissionConfigInput,
  VehicleConfig,
  VehicleConfigPatch,
  VehicleConfigSeed,
  VehicleValidationReport,
  WheelConfigInput,
} from "./models/vehicle";

export {
  buildTorqueCurve,
  createCurveEvaluator,
  evaluateCurvePower,
  evaluateTorqueCurve,
  findCurvePeaks,
} from "./models/engine-curve";
export type {
  CurveAnchor,
  CurveBuildOutcome,
  CurvePeaks,
  EngineCurveBuildInput,
  TorqueCurve,
  TorqueCurveEvaluator,
  TorqueCurveSource,
} from "./models/engine-curve";

/* ------------------------------------------------------------------ */
/* Models: powertrain, resistance, operating point                      */
/* ------------------------------------------------------------------ */

export {
  analyzeGearbox,
  engineRadSForSpeed,
  gearCount,
  overallRatioForGear,
  selectGearAtSpeed,
  speedAtIdleMps,
  speedAtRedlineMps,
  speedMpsForEngineRadS,
  wheelForceN,
  wheelTorqueNm,
} from "./models/powertrain";
export type {
  GearSelection,
  GearSelectionOptions,
  GearSelectionStrategy,
  GearSummary,
  GearboxAnalysis,
  GearboxAnalysisOptions,
} from "./models/powertrain";

export {
  aeroDragForceN,
  gradeResistanceForceN,
  resistanceBreakdown,
  rollingResistanceForceN,
  staticDrivenAxleLoadN,
  totalResistanceN,
  tractionForceCapN,
  wheelPowerRequiredW,
} from "./models/resistance";
export type { ResistanceBreakdown } from "./models/resistance";

export {
  createVehicleCurveEvaluator,
  engineForceN,
  engineOperatingPointAt,
  engineRpmAtVehicleSpeed,
  engineSpeedAtVehicleSpeed,
  engineTorqueAt,
  gearOverallRatio,
  vehicleSpeedAtEngineSpeed,
} from "./models/operating-point";
export type { EngineOperatingPoint } from "./models/operating-point";

/* ------------------------------------------------------------------ */
/* Solvers                                                             */
/* ------------------------------------------------------------------ */

export { runEngineCurve } from "./models/engine-performance";
export type {
  EnginePerformanceOptions,
  EnginePerformancePeaks,
  EnginePerformancePoint,
  EnginePerformanceResult,
  ResolvedEnginePerformanceOptions,
} from "./models/engine-performance";

export { runAcceleration } from "./models/acceleration";
export type {
  AccelerationEvent,
  AccelerationEventKind,
  AccelerationLimitingFactor,
  AccelerationOptions,
  AccelerationPhase,
  AccelerationQuality,
  AccelerationResult,
  AccelerationSeriesPoint,
  AccelerationSummary,
  AccelerationTargetResult,
  ResolvedAccelerationOptions,
  StandardTargetKey,
  TopSpeedLimit,
} from "./models/acceleration";

export {
  effectiveBrakingDecelerationMps2,
  isBrakingInputFinite,
  runBraking,
} from "./models/braking";
export type {
  BrakingOptions,
  BrakingPhase,
  BrakingResult,
  BrakingSpeedPoint,
  BrakingTracePoint,
  ResolvedBrakingOptions,
} from "./models/braking";

export {
  bsfcForOperatingPoint,
  bsfcToMassFlowGps,
  economyLPer100Km,
  engineEfficiencyFromBsfc,
  isFuelInputFinite,
  lowerHeatingValueMjPerKg,
  massFlowGpsToLitresPerHour,
  runFuel,
} from "./models/fuel";
export type {
  FuelJourney,
  FuelOperatingPoint,
  FuelOptions,
  FuelPowertrainState,
  FuelResult,
  ResolvedFuelOptions,
} from "./models/fuel";

export { gradeabilityPctAtSpeed, runRoad } from "./models/road";
export type {
  GradeabilityResult,
  ResolvedRoadOptions,
  RoadLimitingFactor,
  RoadOperatingPoint,
  RoadOptions,
  RoadResult,
} from "./models/road";

/* ------------------------------------------------------------------ */
/* Reference presets                                                   */
/* ------------------------------------------------------------------ */

export {
  REFERENCE_PRESET_DISCLAIMER,
  REFERENCE_PRESETS,
} from "./presets/reference-vehicles";
export { REFERENCE_COMPACT } from "./presets/reference-compact";
export { REFERENCE_SPORTS_COUPE } from "./presets/reference-sports-coupe";
export { REFERENCE_DIESEL_ESTATE } from "./presets/reference-diesel-estate";
