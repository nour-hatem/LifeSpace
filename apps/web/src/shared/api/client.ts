export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly field: string | null;
  readonly currentVersion: number | null;

  constructor(
    status: number,
    code: string,
    detail: string,
    options: { field?: string | null; currentVersion?: number | null } = {},
  ) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.field = options.field ?? null;
    this.currentVersion = options.currentVersion ?? null;
  }
}

type ProblemBody = {
  code?: unknown;
  detail?: unknown;
  field?: unknown;
  current_version?: unknown;
};

const GENERIC_DETAIL = "Request failed.";

function asOptionalString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asOptionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

async function errorFromResponse(response: Response): Promise<ApiError> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/problem+json")) {
    return new ApiError(response.status, "failed", GENERIC_DETAIL);
  }

  try {
    const body = (await response.json()) as ProblemBody;
    const code = typeof body.code === "string" ? body.code : "failed";
    const detail = typeof body.detail === "string" ? body.detail : GENERIC_DETAIL;
    return new ApiError(response.status, code, detail, {
      field: asOptionalString(body.field),
      currentVersion: asOptionalNumber(body.current_version),
    });
  } catch {
    return new ApiError(response.status, "failed", GENERIC_DETAIL);
  }
}

/**
 * Calls the API and parses the JSON body. Problem+json responses become
 * ApiError with code, field, and current version so forms can react (ADR 0003
 * item 12). A 204 response resolves to undefined.
 */
export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    throw await errorFromResponse(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
