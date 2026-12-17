import type { IconName } from "../components/ui/Icon";

export type ModuleKey = "engine" | "gearbox" | "acceleration" | "braking" | "fuel" | "road";

export interface SimulationModule {
  key: ModuleKey;
  index: string;
  name: string;
  shortName: string;
  question: string;
  purpose: string;
  inputSummary: string;
  revealSummary: string;
  inputs: string[];
  calculates: string[];
  reveals: string[];
  phase: number;
  icon: IconName;
}

export const SIMULATION_MODULES: readonly SimulationModule[] = [
  {
    key: "engine",
    index: "01",
    name: "Engine performance",
    shortName: "Engine",
    question: "How do torque and power build across the rev range?",
    purpose:
      "Derive the crank torque and power curves, locate their peaks, and carry the curve into every downstream module.",
    inputSummary: "Peak power, peak torque, redline, drivetrain loss",
    revealSummary: "Curve shape, peak points, usable rev band",
    inputs: [
      "Peak power and the engine speed it occurs at",
      "Peak torque and the engine speed it occurs at",
      "Idle and redline speeds",
      "Transmission efficiency from crank to wheel",
    ],
    calculates: [
      "Torque and power curves across the usable rev range",
      "Peak values with their engine speeds",
      "A derived-curve label when only nameplate peaks are supplied",
    ],
    reveals: [
      "Where the engine is strongest and how wide that band is",
      "Why a peak power figure does not describe drivability",
      "How the curve loads every gear downstream",
    ],
    phase: 5,
    icon: "engine",
  },
  {
    key: "gearbox",
    index: "02",
    name: "Gearbox analysis",
    shortName: "Gearbox",
    question: "How does gearing turn crank torque into wheel force?",
    purpose:
      "Map wheel torque and road speed for each ratio, mark shifts, and show where the driven axle runs out of grip.",
    inputSummary: "Gear ratios, final drive, tire radius, grip",
    revealSummary: "Wheel force, shift points, traction limit",
    inputs: [
      "Individual gear ratios and the final drive",
      "Rolling tire radius",
      "Transmission efficiency",
      "Road-surface grip at the driven axle",
    ],
    calculates: [
      "Wheel torque and road speed for each gear",
      "Shift points and the rev drop after each shift",
      "Traction-capped wheel force",
    ],
    reveals: [
      "Why first gear is often traction-limited rather than torque-limited",
      "How the final drive trades top speed for force",
      "Where ratio spacing leaves a gap",
    ],
    phase: 5,
    icon: "gearbox",
  },
  {
    key: "acceleration",
    index: "03",
    name: "Acceleration",
    shortName: "Acceleration",
    question: "How quickly can the vehicle reach a target speed?",
    purpose:
      "Integrate the longitudinal force balance over time to produce acceleration traces and standard performance events.",
    inputSummary: "Test mass, torque curve, gearing, drag, grip",
    revealSummary: "0–100 km/h, 400 m, top speed, traces",
    inputs: [
      "Test mass and driveline inertia",
      "Torque curve, gearing, and tire radius",
      "Aerodynamic drag and rolling resistance",
      "Road-surface grip and gradient",
    ],
    calculates: [
      "0–100 km/h, 0–60 mph, and 400 m events",
      "Top speed and the speed trace over time",
      "Force breakdown at any point in the run",
    ],
    reveals: [
      "Which phase of the launch dominates the result",
      "Where traction caps the available force",
      "How drag and gearing settle terminal speed",
    ],
    phase: 6,
    icon: "acceleration",
  },
  {
    key: "braking",
    index: "04",
    name: "Braking",
    shortName: "Braking",
    question: "How far does the vehicle travel before it stops?",
    purpose:
      "Resolve the grip and brake-system limits into stopping distance, time, and speed traces across surfaces.",
    inputSummary: "Test mass, surface grip, reaction time, grade",
    revealSummary: "Stopping distance, deceleration, surface comparison",
    inputs: [
      "Test mass and centre-of-gravity assumptions",
      "Road-surface grip coefficient",
      "Driver reaction time",
      "Gradient and optional brake-system deceleration cap",
    ],
    calculates: [
      "Stopping distance and time from a chosen speed",
      "Deceleration and speed traces",
      "Surface-by-surface comparison",
    ],
    reveals: [
      "How much distance reaction time adds before braking begins",
      "Why grip, not brake size, often sets the limit",
      "How gradient shifts stopping distance",
    ],
    phase: 7,
    icon: "braking",
  },
  {
    key: "fuel",
    index: "05",
    name: "Fuel economy",
    shortName: "Fuel",
    question: "What does steady speed cost in fuel?",
    purpose:
      "Evaluate road-load power against brake-specific fuel consumption to estimate economy and range.",
    inputSummary: "BSFC, fuel density, tank size, resistance",
    revealSummary: "L/100 km, range, condition comparison",
    inputs: [
      "Brake-specific fuel consumption assumption",
      "Fuel density and tank capacity",
      "Aerodynamic and rolling resistance",
      "Steady speed or a simplified driving condition",
    ],
    calculates: [
      "Fuel flow and L/100 km at steady speed",
      "Estimated range on a full tank",
      "Condition-to-condition comparison",
    ],
    reveals: [
      "Why fuel cost rises non-linearly with speed",
      "How accessory load changes the result",
      "How sensitive the estimate is to the BSFC assumption",
    ],
    phase: 8,
    icon: "fuel",
  },
  {
    key: "road",
    index: "06",
    name: "Road dynamics",
    shortName: "Road",
    question: "What does a gradient do to available performance?",
    purpose:
      "Resolve gravity along the road surface and show how grade consumes force and caps attainable speed.",
    inputSummary: "Grade, mass, drag, rolling resistance, grip",
    revealSummary: "Gradeability, resistance split, attainable speed",
    inputs: [
      "Road grade as rise over run",
      "Test mass and drivetrain force",
      "Aerodynamic drag and rolling resistance",
      "Road-surface grip",
    ],
    calculates: [
      "Resistance breakdown and net force at a speed",
      "Gradeability at the available traction limit",
      "Attainable speed for each grade",
    ],
    reveals: [
      "When a climb becomes power-limited or traction-limited",
      "How resistance splits between aero, rolling, and gravity",
      "Why the same vehicle feels slower uphill",
    ],
    phase: 9,
    icon: "road",
  },
] as const;

export const MODULE_BY_KEY: Record<ModuleKey, SimulationModule> = Object.fromEntries(
  SIMULATION_MODULES.map((module) => [module.key, module]),
) as Record<ModuleKey, SimulationModule>;

export function isModuleKey(value: string | undefined): value is ModuleKey {
  return value !== undefined && value in MODULE_BY_KEY;
}
