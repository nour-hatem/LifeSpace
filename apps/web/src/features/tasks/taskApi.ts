import { ApiError, apiFetch } from "../../shared/api/client";
import type {
  Settings,
  SettingsBody,
  Task,
  TaskCreate,
  TaskPage,
  TaskPatch,
} from "../../shared/api/types";

const TASKS_PATH = "/api/v1/tasks";
const SETTINGS_PATH = "/api/v1/settings";

function encodeQuery(params: Record<string, string>): string {
  return new URLSearchParams(params).toString();
}

function jsonInit(body: unknown, method = "POST"): RequestInit {
  return {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

/**
 * Lists every task (limit 200) so My Space and its list filter share one cache
 * (ADR 0003 item 8: completed and canceled tasks appear only in the list).
 */
export function listTasks(): Promise<TaskPage> {
  return apiFetch<TaskPage>(`${TASKS_PATH}?${encodeQuery({ limit: "200" })}`);
}

/** Creates a task; the idempotency key guards against duplicate submits (ADR 0002 item 14). */
export function createTask(body: TaskCreate, idempotencyKey?: string): Promise<Task> {
  const init = jsonInit(body);
  if (idempotencyKey) {
    init.headers = { ...init.headers, "Idempotency-Key": idempotencyKey };
  }
  return apiFetch<Task>(TASKS_PATH, init);
}

/** Patches a task with its expected version (ADR 0002 item 10). */
export function updateTask(id: string, patch: TaskPatch): Promise<Task> {
  return apiFetch<Task>(`${TASKS_PATH}/${encodeURIComponent(id)}`, jsonInit(patch, "PATCH"));
}

/** Deletes a task with its expected version as a query parameter (ADR 0002 item 11). */
export function deleteTask(id: string, version: number): Promise<void> {
  return apiFetch<void>(
    `${TASKS_PATH}/${encodeURIComponent(id)}?${encodeQuery({ version: String(version) })}`,
    { method: "DELETE" },
  );
}

/** Runs a lifecycle action with the expected version (ADR 0002 item 11). */
export function runLifecycleAction(
  id: string,
  action: "start" | "plan" | "complete" | "reopen",
  version: number,
): Promise<Task> {
  return apiFetch<Task>(`${TASKS_PATH}/${encodeURIComponent(id)}/${action}`, jsonInit({ version }));
}

/** Cancels a task with an optional reason of at most 1,000 characters (ADR 0002 items 11 and 20). */
export function cancelTask(id: string, version: number, reason?: string): Promise<Task> {
  const body: { version: number; reason?: string } = { version };
  if (reason && reason.trim().length > 0) {
    body.reason = reason.trim();
  }
  return apiFetch<Task>(`${TASKS_PATH}/${encodeURIComponent(id)}/cancel`, jsonInit(body));
}

/** Reads the stored settings, currently the IANA time zone (ADR 0002 item 8). */
export function getSettings(): Promise<Settings> {
  return apiFetch<Settings>(SETTINGS_PATH);
}

/** Saves the IANA time zone (ADR 0002 item 8 and ADR 0003 item 16). */
export function updateSettings(body: SettingsBody): Promise<Settings> {
  return apiFetch<Settings>(SETTINGS_PATH, jsonInit(body, "PUT"));
}

/** True when the failure is a stale version conflict from an edit (ADR 0003 item 12). */
export function isStaleVersion(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 409 && error.code === "stale_version";
}
