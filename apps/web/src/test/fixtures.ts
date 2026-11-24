import type { Task } from "../shared/api/types";

/** Builds a complete TaskOut for tests; override only the fields under test. */
export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Write the project report",
    description: null,
    status: "planned",
    source: "manual",
    category: null,
    priority: null,
    estimate_minutes: null,
    deadline: null,
    scheduled: null,
    completed_at: null,
    canceled_at: null,
    cancellation_reason: null,
    created_at: "2026-01-01T08:00:00Z",
    updated_at: "2026-01-01T08:00:00Z",
    version: 1,
    is_overdue: false,
    ...overrides,
  };
}
