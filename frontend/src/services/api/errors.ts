export interface ApiFieldError {
  field: string;
  code: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string;
  readonly traceId: string | null;
  readonly fieldErrors: ApiFieldError[];

  constructor(
    message: string,
    options: {
      status?: number | null;
      code?: string;
      traceId?: string | null;
      fieldErrors?: ApiFieldError[];
      cause?: unknown;
    } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "ApiError";
    this.status = options.status ?? null;
    this.code = options.code ?? "REQUEST_FAILED";
    this.traceId = options.traceId ?? null;
    this.fieldErrors = options.fieldErrors ?? [];
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function isNetworkError(error: unknown): boolean {
  return isApiError(error) && (error.code === "NETWORK" || error.code === "TIMEOUT");
}

export function isValidationError(error: unknown): error is ApiError {
  return isApiError(error) && (error.status === 400 || error.status === 422 || error.fieldErrors.length > 0);
}

export function isNotFoundError(error: unknown): boolean {
  return isApiError(error) && error.status === 404;
}
