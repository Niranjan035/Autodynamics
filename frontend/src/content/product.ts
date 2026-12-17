export const PRODUCT_COPY = {
  name: "MOTTRIX",
  tagline: "Automotive performance and vehicle dynamics",
  description:
    "An engineering workbench for understanding why a vehicle performs the way it does. Configure the machine, run the physics, and read every result back to the assumption that produced it.",
  disclaimer:
    "MOTTRIX produces engineering estimates for learning and comparison. It is not a substitute for manufacturer data, homologated testing, or professional vehicle engineering.",
  localOnly:
    "Everything you create stays in this browser. There is no account, no upload, and no telemetry.",
} as const;

export const GETTING_STARTED = [
  {
    id: "vehicle",
    title: "Create a vehicle",
    body: "Start from a preset or enter mass, power, gearing, and tires yourself. The vehicle becomes the context for every module.",
    status: "Available",
  },
  {
    id: "run",
    title: "Open an engineering module",
    body: "Pick the question you want answered. Each module shows exactly what it takes as input and what it computes before you commit.",
    status: "Available",
  },
  {
    id: "read",
    title: "Read the result against its assumptions",
    body: "Peaks, curves, and events are only meaningful with the model limits beside them. Model notes travel with every module.",
    status: "Available",
  },
  {
    id: "save",
    title: "Save the run and return to it",
    body: "Saved runs keep the full input snapshot and engine version so a later comparison stays honest.",
    status: "Available",
  },
] as const;
