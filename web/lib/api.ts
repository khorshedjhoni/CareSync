export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type ApiErrorEnvelope = {
  error?: {
    code?: unknown;
    message?: unknown;
    details?: unknown;
  };
};

function parseJsonSafely(text: string): unknown {
  if (!text) {
    return undefined;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  if (!path.startsWith("/api/")) {
    throw new Error("API requests must use same-origin /api/* paths.");
  }

  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });

  const text = await response.text();
  const payload = parseJsonSafely(text);

  if (!response.ok) {
    const envelope =
      typeof payload === "object" && payload !== null
        ? (payload as ApiErrorEnvelope)
        : undefined;
    const error = envelope?.error;
    const code =
      typeof error?.code === "string" ? error.code : "REQUEST_FAILED";
    const message =
      typeof error?.message === "string"
        ? error.message
        : response.status === 429
          ? "Too many attempts. Please wait a moment and try again."
          : "The request could not be completed. Please try again.";

    throw new ApiError(response.status, code, message, error?.details);
  }

  return payload as T;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function getApiErrorField(error: unknown): string | null {
  if (
    !(error instanceof ApiError) ||
    typeof error.details !== "object" ||
    error.details === null
  ) {
    return null;
  }

  const field = (error.details as { field?: unknown }).field;
  return typeof field === "string" ? field : null;
}
