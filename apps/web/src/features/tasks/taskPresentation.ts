import type { ChipTone } from "../../design-system";
import type {
  Task,
  TaskCategory,
  TaskDeadline,
  TaskPriority,
  TaskStatus,
} from "../../shared/api/types";

/** Human labels for statuses (ADR 0003 items 8 and 14: text, never color alone). */
export const STATUS_LABELS: Record<TaskStatus, string> = {
  inbox: "Inbox",
  planned: "Planned",
  in_progress: "In progress",
  completed: "Completed",
  canceled: "Canceled",
};

/** Status chip tones; the label always carries the meaning. */
export const STATUS_TONES: Record<TaskStatus, ChipTone> = {
  inbox: "neutral",
  planned: "primary",
  in_progress: "violet",
  completed: "success",
  canceled: "neutral",
};

/** Human labels for priorities (ADR 0003 items 8 and 14). */
export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

/** Priority chip tones. */
export const PRIORITY_TONES: Record<TaskPriority, ChipTone> = {
  critical: "danger",
  high: "warning",
  medium: "primary",
  low: "neutral",
};

/** Human labels for categories (ADR 0003 item 8). */
export const CATEGORY_LABELS: Record<TaskCategory, string> = {
  work: "Work",
  education: "Education",
  learning: "Learning",
  personal: "Personal",
  projects: "Projects",
};

/** Small glyphs shown next to the category label; always hidden from assistive technology. */
export const CATEGORY_ICONS: Record<TaskCategory, string> = {
  work: "▦",
  education: "✎",
  learning: "✦",
  personal: "●",
  projects: "◈",
};

/** Category accent CSS variable names (ADR 0003 item 8). */
export const CATEGORY_ACCENTS: Record<TaskCategory, string> = {
  work: "var(--accent-work)",
  education: "var(--accent-education)",
  learning: "var(--accent-learning)",
  personal: "var(--accent-personal)",
  projects: "var(--accent-projects)",
};

/** Every list filter status (ADR 0003 item 8 and 13). */
export const STATUS_FILTERS: readonly (TaskStatus | "all")[] = [
  "all",
  "inbox",
  "planned",
  "in_progress",
  "completed",
  "canceled",
];

/** Lifecycle actions that the context menu and the panel may offer (ADR 0003 item 10). */
export type TaskAction = "edit" | "start" | "plan" | "complete" | "cancel" | "reopen" | "delete";

const LEGAL_ACTIONS: Record<TaskStatus, readonly TaskAction[]> = {
  inbox: ["edit", "plan", "start", "cancel", "delete"],
  planned: ["edit", "start", "complete", "cancel", "delete"],
  in_progress: ["edit", "plan", "complete", "cancel", "delete"],
  completed: ["edit", "reopen", "delete"],
  canceled: ["edit", "reopen", "delete"],
};

/** Action labels used by the context menu and panel buttons. */
export const ACTION_LABELS: Record<TaskAction, string> = {
  edit: "Edit",
  start: "Start",
  plan: "Move to planned",
  complete: "Complete",
  cancel: "Cancel task",
  reopen: "Reopen",
  delete: "Delete",
};

/** Messages announced in the live region after a lifecycle action (ADR 0003 item 14). */
export const ACTION_ANNOUNCEMENTS: Partial<Record<TaskAction, string>> = {
  start: "Task started",
  plan: "Task moved to planned",
  complete: "Task completed",
  cancel: "Task canceled",
  reopen: "Task reopened",
  delete: "Task deleted",
};

/** Returns only the actions that are legal for the task status (BUSINESS_RULES 4.2). */
export function legalActions(status: TaskStatus): readonly TaskAction[] {
  return LEGAL_ACTIONS[status];
}

/** True for statuses that appear as bubbles in My Space (ADR 0003 item 8). */
export function isActiveStatus(status: TaskStatus): boolean {
  return status === "inbox" || status === "planned" || status === "in_progress";
}

/** Priority glow strength and alpha (ADR 0003 item 8). */
export const PRIORITY_GLOW: Record<TaskPriority, { size: number; alpha: number }> = {
  critical: { size: 24, alpha: 0.55 },
  high: { size: 18, alpha: 0.45 },
  medium: { size: 12, alpha: 0.3 },
  low: { size: 6, alpha: 0.15 },
};

/** Semantic color for a priority glow; uses tokens only. */
export const PRIORITY_GLOW_COLORS: Record<TaskPriority, string> = {
  critical: "var(--color-danger)",
  high: "var(--color-warning)",
  medium: "var(--color-primary)",
  low: "var(--color-text-muted)",
};

/**
 * Bubble diameter from the estimate in minutes: 48 + 112 x t, with t the log
 * interpolation between 15 and 480 minutes (ADR 0003 item 8). A task without
 * an estimate is the fixed 72 px bubble; an estimate is never invented.
 */
export function bubbleDiameter(estimateMinutes: number | null): number {
  if (estimateMinutes === null || !Number.isFinite(estimateMinutes) || estimateMinutes <= 0) {
    return 72;
  }
  const clamped = Math.min(480, Math.max(15, estimateMinutes));
  const t = (Math.log(clamped) - Math.log(15)) / (Math.log(480) - Math.log(15));
  const bounded = Math.min(1, Math.max(0, t));
  return Math.round(48 + 112 * bounded);
}

/** Formats minutes as a short human estimate, or "No estimate" (ADR 0003 item 8). */
export function formatEstimate(estimateMinutes: number | null): string {
  if (estimateMinutes === null || !Number.isFinite(estimateMinutes) || estimateMinutes <= 0) {
    return "No estimate";
  }
  if (estimateMinutes < 60) {
    return `${estimateMinutes} min`;
  }
  const hours = Math.floor(estimateMinutes / 60);
  const minutes = estimateMinutes % 60;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/**
 * Formats a deadline in the saved time zone (ADR 0003 items 16 and 18). A
 * date-only deadline is shown as the same calendar date everywhere.
 */
export function formatDeadline(deadline: TaskDeadline | null, timeZone: string): string | null {
  if (!deadline) {
    return null;
  }
  try {
    if (deadline.kind === "date") {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(`${deadline.value}T12:00:00Z`));
    }
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    }).format(new Date(deadline.value));
  } catch {
    return deadline.kind === "date" ? deadline.value : deadline.value.slice(0, 10);
  }
}

/** Value for a date input from a deadline. */
export function deadlineInputValue(deadline: TaskDeadline | null): string {
  return deadline ? deadline.value.slice(0, 10) : "";
}

/** Builds a date-only deadline from a date input value. */
export function dateDeadline(value: string): TaskDeadline | null {
  return value ? { kind: "date", value } : null;
}

/** Summary used in bubble accessible names: "Work, High, planned, overdue". */
export function taskSummary(task: Task): string {
  const parts: string[] = [];
  if (task.category) {
    parts.push(CATEGORY_LABELS[task.category]);
  }
  if (task.priority) {
    parts.push(PRIORITY_LABELS[task.priority]);
  }
  parts.push(STATUS_LABELS[task.status]);
  if (task.is_overdue) {
    parts.push("overdue");
  }
  return parts.join(", ");
}
