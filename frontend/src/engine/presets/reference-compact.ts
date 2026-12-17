/**
 * MOTTRIX reference compact: a fictional front-wheel-drive petrol baseline.
 * Not manufacturer, homologation, or measured data.
 */

import type { VehicleConfig } from "../models/vehicle";
import { createVehicleConfig } from "../models/vehicle";

export const REFERENCE_COMPACT: VehicleConfig = createVehicleConfig({
  id: "reference-compact",
  name: "MOTTRIX Reference Compact",
  manufacturer: "MOTTRIX Reference",
  model: "Compact 1.5T",
  drivetrain: "FWD",
  massKg: 1_320,
  engine: {
    idleRpm: 800,
    redlineRpm: 6_500,
    peakPowerKw: 110,
    peakPowerRpm: 5_500,
    peakTorqueNm: 255,
    peakTorqueRpm: 1_750,
  },
  transmission: {
    gearRatios: [3.62, 2.12, 1.45, 1.1, 0.88, 0.72],
    finalDrive: 3.94,
    efficiency: 0.92,
    shiftTimeMs: 280,
  },
  wheels: {
    rollingRadiusM: 0.317,
    wheelInertiaKgm2: 3.2,
  },
  aero: {
    dragCoefficient: 0.32,
    frontalAreaM2: 2.18,
  },
  tires: {
    rollingResistanceCoefficient: 0.011,
    longitudinalMu: 0.95,
  },
  fuel: {
    type: "petrol",
    tankCapacityL: 50,
  },
  dynamics: {
    wheelbaseM: 2.64,
    cgHeightM: 0.54,
    driveAxleShare: 0.61,
    engineInertiaKgm2: 0.18,
    launchRpm: 2_500,
    clutchCapacityNm: 330,
  },
});
