import type { ApiErrorBody } from "../types/api";

/** Normalised error for every failed client call (HTTP, network, mock). */
export class ApiError extends Error {
  readonly code: string;
  readonly retryable: boolean;
  /** HTTP status, 0 for network failures / client-side problems. */
  readonly status: number;

  constructor(init: { code: string; message: string; retryable: boolean; status?: number }) {
    super(init.message);
    this.name = "ApiError";
    this.code = init.code;
    this.retryable = init.retryable;
    this.status = init.status ?? 0;
  }

  toBody(): ApiErrorBody {
    return { code: this.code, message: this.message, retryable: this.retryable };
  }
}

export function isAbortError(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "name" in e &&
    (e as { name: unknown }).name === "AbortError"
  );
}

export function abortError(): Error {
  const e = new Error("Aborted");
  e.name = "AbortError";
  return e;
}

export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  return new ApiError({
    code: "unknown_error",
    message: e instanceof Error ? e.message : "Unknown error",
    retryable: false,
  });
}
