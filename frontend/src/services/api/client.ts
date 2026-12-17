import { API_BASE_URL, API_TIMEOUT_MS } from "./config";
import { ApiError, type ApiFieldError } from "./errors";

type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

interface ProblemBody {
  type?: unknown;
  title?: unknown;
  status?: unknown;
  detail?: unknown;
  code?: unknown;
  traceId?: unknown;
  errors?: unknown;
}

function requestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

function readFieldErrors(value: unknown): ApiFieldError[] {
  if (!Array.isArray(value)) return [];
  const errors: ApiFieldError[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const record = entry as Record<string, unknown>;
    if (
      typeof record.field === "string" &&
      typeof record.code === "string" &&
      typeof record.message === "string"
    ) {
      errors.push({ field: record.field, code: record.code, message: record.message });
    }
  }
  return errors;
}

function apiErrorFromResponse(status: number, body: unknown, fallback: string): ApiError {
  if (typeof body === "object" && body !== null) {
    const problem = body as ProblemBody;
    const detail = typeof problem.detail === "string" ? problem.detail : fallback;
    const code = typeof problem.code === "string" ? problem.code : `HTTP_${status}`;
    const traceId = typeof problem.traceId === "string" ? problem.traceId : null;
    return new ApiError(detail, {
      status,
      code,
      traceId,
      fieldErrors: readFieldErrors(problem.errors),
    });
  }
  return new ApiError(fallback, { status, code: `HTTP_${status}` });
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.trim().length === 0) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? API_TIMEOUT_MS;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const externalAbort = () => controller.abort();
  options.signal?.addEventListener("abort", externalAbort, { once: true });

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json, application/problem+json",
        "X-Request-Id": requestId(),
        ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });

    const body = await readBody(response);
    if (!response.ok) {
      throw apiErrorFromResponse(
        response.status,
        body,
        response.statusText || "The server rejected the request.",
      );
    }
    return body as T;
  } catch (error: unknown) {
    if (error instanceof ApiError) throw error;
    if (options.signal?.aborted) {
      throw new ApiError("The request was cancelled.", { code: "ABORTED", cause: error });
    }
    if (controller.signal.aborted) {
      throw new ApiError(
        "The server did not respond in time. Check that the API is running and try again.",
        { code: "TIMEOUT", cause: error },
      );
    }
    throw new ApiError(
      "The API could not be reached. Check your network connection and that the server is running.",
      { code: "NETWORK", cause: error },
    );
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", externalAbort);
  }
}

export function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { signal });
}

export function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { method: "POST", body, signal });
}

export function put<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return request<T>(path, { method: "PUT", body, signal });
}

export function remove(path: string, signal?: AbortSignal): Promise<void> {
  return request<void>(path, { method: "DELETE", signal });
}
