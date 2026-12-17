import { WORKSPACE_STORAGE_KEY, WorkspaceStorageError } from "./localWorkspaceRepository";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface WorkspaceDocument {
  schemaVersion?: number;
  savedAt?: string;
  vehicles?: unknown[];
  runs?: unknown[];
  preferences?: unknown;
  activeVehicleId?: string | null;
  [key: string]: unknown;
}

export interface ReadDocumentResult {
  raw: string | null;
  document: WorkspaceDocument | null;
  corrupt: boolean;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function resolveStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readDocument(storage: StorageLike | null): ReadDocumentResult {
  if (!storage) return { raw: null, document: null, corrupt: false };

  let raw: string | null;
  try {
    raw = storage.getItem(WORKSPACE_STORAGE_KEY);
  } catch {
    return { raw: null, document: null, corrupt: true };
  }

  if (raw === null) return { raw: null, document: null, corrupt: false };

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { raw, document: null, corrupt: true };
    return { raw, document: parsed as WorkspaceDocument, corrupt: false };
  } catch {
    return { raw, document: null, corrupt: true };
  }
}

export function writeDocument(storage: StorageLike | null, document: WorkspaceDocument): void {
  if (!storage) {
    throw new WorkspaceStorageError("Browser storage is unavailable; changes were not saved.");
  }

  const next: WorkspaceDocument = {
    ...document,
    schemaVersion: typeof document.schemaVersion === "number" ? document.schemaVersion : 1,
    savedAt: new Date().toISOString(),
  };

  try {
    storage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    throw new WorkspaceStorageError(
      "Browser storage rejected the write. Export or free space, then try again.",
    );
  }
}

export function readDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return Number.isNaN(Date.parse(value)) ? null : value;
}

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Deterministic, non-cryptographic fingerprint for local-only snapshot
 * metadata. The server computes a real SHA-256 digest; this keeps the local
 * adapter's record shape identical without pulling Web Crypto into sync code.
 */
export function stableHash(value: string): string {
  let result = "";
  for (let lane = 0; lane < 4; lane += 1) {
    let hash = 0x811c9dc5 ^ (lane * 0x01000193);
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    result += (hash >>> 0).toString(16).padStart(8, "0");
  }
  return result.padEnd(64, "0").slice(0, 64);
}
