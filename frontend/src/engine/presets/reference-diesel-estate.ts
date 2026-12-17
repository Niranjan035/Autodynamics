/**
 * MOTTRIX reference diesel estate: a fictional all-wheel-drive diesel baseline.
 * Not manufacturer, homologation, or measured data.
 */

import type { VehicleConfig } from "../models/vehicle";
import { createVehicleConfig } from "../models/vehicle";

export const REFERENCE_DIESEL_ESTATE: VehicleConfig = createVehicleConfig({
  id: "reference-diesel-estate",
  name: "MOTTRIX Reference Diesel Estate",
  manufacturer: "MOTTRIX Reference",
  model: "Diesel Estate 3.0d",
  drivetrain: "AWD",
  massKg: 1_780,
  engine: {
    idleRpm: 750,
    redlineRpm: 5_000,
    peakPowerKw: 190,
    peakPowerRpm: 4_000,
    peakTorqueNm: 612,
    peakTorqueRpm: 1_750,
  },
  transmission: {
    gearRatios: [4.7, 3.13, 2.1, 1.67, 1.29, 1.0, 0.84, 0.67],
    finalDrive: 3.2,
    efficiency: 0.9,
    shiftTimeMs: 220,
  },
  wheels: {
    rollingRadiusM: 0.34,
    wheelInertiaKgm2: 4.2,
  },
  aero: {
    dragCoefficient: 0.3,
    frontalAreaM2: 2.35,
  },
  tires: {
    rollingResistanceCoefficient: 0.01,
    longitudinalMu: 0.9,
  },
  fuel: {
    type: "diesel",
    tankCapacityL: 66,
  },
  dynamics: {
    wheelbaseM: 2.93,
    cgHeightM: 0.58,
    driveAxleShare: 1.0,
    engineInertiaKgm2: 0.32,
    launchRpm: 2_000,
    clutchCapacityNm: 800,
  },
});
