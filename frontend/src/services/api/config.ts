/**
 * Central HTTP configuration. React components never read Vite environment
 * variables or call fetch directly; adapters use this module and the client.
 */

const DEFAULT_API_BASE_URL = "/api/v1";
const DEFAULT_TIMEOUT_MS = 15_000;

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() ?? "";

if (
  import.meta.env.PROD &&
  import.meta.env.VITE_DATA_SOURCE === "api" &&
  configuredApiBaseUrl.length === 0
) {
  // Deploying API mode without a backend URL would silently send requests to
  // the frontend host. Fail loudly instead of showing fabricated empty data.
  throw new Error(
    "VITE_API_BASE_URL is required when VITE_DATA_SOURCE=api in a production build.",
  );
}

export const API_BASE_URL = trimTrailingSlash(configuredApiBaseUrl || DEFAULT_API_BASE_URL);

export const API_TIMEOUT_MS = (() => {
  const configured = Number.parseInt(import.meta.env.VITE_API_TIMEOUT_MS ?? "", 10);
  return Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_TIMEOUT_MS;
})();

export const DATA_SOURCE = import.meta.env.VITE_DATA_SOURCE === "api" ? "api" : "local";

export const API_MODE = DATA_SOURCE === "api";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
