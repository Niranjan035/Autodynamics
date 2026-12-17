/**
 * Aggregated MOTTRIX reference presets. Every preset is fictional engineering
 * data, not manufacturer, homologation, or measured vehicle data.
 */

export { REFERENCE_COMPACT } from "./reference-compact";
export { REFERENCE_SPORTS_COUPE } from "./reference-sports-coupe";
export { REFERENCE_DIESEL_ESTATE } from "./reference-diesel-estate";

import { REFERENCE_COMPACT } from "./reference-compact";
import { REFERENCE_SPORTS_COUPE } from "./reference-sports-coupe";
import { REFERENCE_DIESEL_ESTATE } from "./reference-diesel-estate";

export const REFERENCE_PRESETS = [
  REFERENCE_COMPACT,
  REFERENCE_SPORTS_COUPE,
  REFERENCE_DIESEL_ESTATE,
] as const;

export const REFERENCE_PRESET_DISCLAIMER =
  "MOTTRIX reference baselines are fictional engineering configurations, not manufacturer, homologation, or measured vehicle data.";
