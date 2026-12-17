/**
 * MOTTRIX reference sports coupe: a fictional rear-wheel-drive petrol baseline.
 * Not manufacturer, homologation, or measured data.
 */

import type { VehicleConfig } from "../models/vehicle";
import { createVehicleConfig } from "../models/vehicle";

export const REFERENCE_SPORTS_COUPE: VehicleConfig = createVehicleConfig({
  id: "reference-sports-coupe",
  name: "MOTTRIX Reference Sports Coupe",
  manufacturer: "MOTTRIX Reference",
  model: "Sports Coupe 3.0",
  drivetrain: "RWD",
  massKg: 1_520,
  engine: {
    idleRpm: 900,
    redlineRpm: 7_600,
    peakPowerKw: 280,
    peakPowerRpm: 6_500,
    peakTorqueNm: 459,
    peakTorqueRpm: 2_100,
  },
  transmission: {
    gearRatios: [3.05, 2.06, 1.47, 1.13, 0.92, 0.78],
    finalDrive: 3.55,
    efficiency: 0.93,
    shiftTimeMs: 180,
  },
  wheels: {
    rollingRadiusM: 0.334,
    wheelInertiaKgm2: 3.8,
  },
  aero: {
    dragCoefficient: 0.34,
    frontalAreaM2: 2.05,
  },
  tires: {
    rollingResistanceCoefficient: 0.012,
    longitudinalMu: 1.05,
  },
  fuel: {
    type: "petrol",
    tankCapacityL: 60,
  },
  dynamics: {
    wheelbaseM: 2.72,
    cgHeightM: 0.5,
    driveAxleShare: 0.52,
    engineInertiaKgm2: 0.25,
    launchRpm: 3_500,
    clutchCapacityNm: 600,
  },
});
