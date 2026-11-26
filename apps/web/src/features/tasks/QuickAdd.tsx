import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { ApiError } from "../../shared/api/client";
import type { Task, TaskCategory, TaskDeadline, TaskPriority } from "../../shared/api/types";
import { Button, CloseIcon, IconButton, PlusIcon, Surface } from "../../design-system";

import { CATEGORY_LABELS, PRIORITY_LABELS, wallTimeToIso } from "./taskPresentation";
import { useCreateTask } from "./useTasks";

import styles from "./QuickAdd.module.css";

type QuickAddProps = {
  open: boolean;
  timeZone: string;
  onOpenChange: (open: boolean) => void;
  onCreated: (task: Task) => void;
  onAnnounce: (message: string, tone?: "info" | "error") => void;
};

type DeadlineKind = "date" | "datetime";

const TITLE_LIMIT = 500;
const ESTIMATE_LIMIT = 2_147_483_647;

const CATEGORIES = Object.keys(CATEGORY_LABELS) as TaskCategory[];
const PRIORITIES = Object.keys(PRIORITY_LABELS) as TaskPriority[];

function newIdempotencyKey(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    // Fall back to a time based key; duplicates are still rejected by the API.
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function parsedEstimate(raw: string): number | null {
  if (raw.trim() === "") {
    return null;
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    return null;
  }
  return value;
}

/**
 * Floating quick add: a command-bar style glass form with the server as the
 * authority for validation (ADR 0003 item 12). N or Control plus K opens it,
 * Escape closes it, and the idempotency key is kept for retries of the same
 * draft and regenerated after success or an edit.
 */
export function QuickAdd({ open, timeZone, onOpenChange, onCreated, onAnnounce }: QuickAddProps) {
  const titleId = useId();
  const formId = useId();
  const createTask = useCreateTask();
  const titleRef = useRef<HTMLInputElement>(null);
  const keyRef = useRef<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TaskCategory | "">("");
  const [priority, setPriority] = useState<TaskPriority | "">("");
  const [estimate, setEstimate] = useState("");
  const [deadlineKind, setDeadlineKind] = useState<DeadlineKind>("date");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [deadlineTime, setDeadlineTime] = useState("");
  const [inbox, setInbox] = useState(false);
  const [localTitleError, setLocalTitleError] = useState<string | null>(null);

  const serverError = createTask.error instanceof ApiError ? createTask.error : null;
  const titleError =
    localTitleError ?? (serverError?.field === "title" ? serverError.detail : null);
  const fieldError = (field: string): string | null =>
    serverError?.field === field ? serverError.detail : null;
  const generalError =
    serverError && !serverError.field && !localTitleError ? serverError.detail : null;

  useEffect(() => {
    if (open) {
      titleRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target
        ? target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable
        : false;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(true);
        return;
      }
      if (open && event.key === "Escape") {
        onOpenChange(false);
        return;
      }
      if (
        !open &&
        !typing &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        event.key.toLowerCase() === "n"
      ) {
        event.preventDefault();
        onOpenChange(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const markDirty = () => {
    keyRef.current = null;
  };

  const reset = () => {
    setTitle("");
    setCategory("");
    setPriority("");
    setEstimate("");
    setDeadlineKind("date");
    setDeadlineDate("");
    setDeadlineTime("");
    setInbox(false);
    setLocalTitleError(null);
    keyRef.current = null;
    createTask.reset();
  };

  const deadline = (): TaskDeadline | null => {
    if (deadlineKind === "date") {
      return deadlineDate ? { kind: "date", value: deadlineDate } : null;
    }
    const iso = wallTimeToIso(deadlineTime, timeZone);
    return iso ? { kind: "datetime", value: iso } : null;
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setLocalTitleError("A title is required.");
      return;
    }
    setLocalTitleError(null);
    if (!keyRef.current) {
      keyRef.current = newIdempotencyKey();
    }
    createTask.mutate(
      {
        body: {
          title: trimmed,
          status: inbox ? "inbox" : "planned",
          category: category || null,
          priority: priority || null,
          estimate_minutes: parsedEstimate(estimate),
          deadline: deadline(),
        },
        idempotencyKey: keyRef.current,
      },
      {
        onSuccess: (task) => {
          reset();
          onOpenChange(false);
          onCreated(task);
        },
        onError: (error) => {
          onAnnounce(error.message, "error");
        },
      },
    );
  };

  return (
    <>
      <Button
        className={styles.fab}
        onClick={() => onOpenChange(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Add a task (N or Ctrl+K)"
      >
        <PlusIcon size={18} />
        Add task
      </Button>

      {open ? (
        <div
          className={styles.overlay}
          role="presentation"
          onPointerDown={() => onOpenChange(false)}
        >
          <Surface
            elevation="floating"
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${formId}-heading`}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <form className={styles.form} onSubmit={submit} noValidate>
              <header className={styles.header}>
                <h2 id={`${formId}-heading`} className={styles.heading}>
                  Add a task
                </h2>
                <IconButton label="Close quick add" onClick={() => onOpenChange(false)}>
                  <CloseIcon size={20} />
                </IconButton>
              </header>

              <div className={styles.titleField}>
                <label htmlFor={titleId} className={styles.fieldLabel}>
                  Title
                </label>
                <input
                  ref={titleRef}
                  id={titleId}
                  className={styles.titleInput}
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    markDirty();
                  }}
                  maxLength={TITLE_LIMIT}
                  placeholder="For example: write the project report by Thursday"
                  aria-invalid={titleError ? true : undefined}
                  aria-describedby={titleError ? `${titleId}-error` : `${titleId}-hint`}
                  dir="auto"
                  autoComplete="off"
                />
                {titleError ? (
                  <p id={`${titleId}-error`} className={styles.error} role="alert">
                    {titleError}
                  </p>
                ) : (
                  <span id={`${titleId}-hint`} className={styles.hint}>
                    Up to {TITLE_LIMIT} characters.
                  </span>
                )}
              </div>

              <div className={styles.grid}>
                <div className={styles.field}>
                  <label htmlFor={`${formId}-category`} className={styles.fieldLabel}>
                    Category
                  </label>
                  <select
                    id={`${formId}-category`}
                    className={styles.input}
                    value={category}
                    onChange={(event) => {
                      setCategory(event.target.value as TaskCategory | "");
                      markDirty();
                    }}
                  >
                    <option value="">None</option>
                    {CATEGORIES.map((value) => (
                      <option key={value} value={value}>
                        {CATEGORY_LABELS[value]}
                      </option>
                    ))}
                  </select>
                  {fieldError("category") ? (
                    <p className={styles.error} role="alert">
                      {fieldError("category")}
                    </p>
                  ) : null}
                </div>

                <div className={styles.field}>
                  <label htmlFor={`${formId}-priority`} className={styles.fieldLabel}>
                    Priority
                  </label>
                  <select
                    id={`${formId}-priority`}
                    className={styles.input}
                    value={priority}
                    onChange={(event) => {
                      setPriority(event.target.value as TaskPriority | "");
                      markDirty();
                    }}
                  >
                    <option value="">None</option>
                    {PRIORITIES.map((value) => (
                      <option key={value} value={value}>
                        {PRIORITY_LABELS[value]}
                      </option>
                    ))}
                  </select>
                  {fieldError("priority") ? (
                    <p className={styles.error} role="alert">
                      {fieldError("priority")}
                    </p>
                  ) : null}
                </div>

                <div className={styles.field}>
                  <label htmlFor={`${formId}-estimate`} className={styles.fieldLabel}>
                    Estimate (minutes)
                  </label>
                  <input
                    id={`${formId}-estimate`}
                    className={styles.input}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={ESTIMATE_LIMIT}
                    step={1}
                    value={estimate}
                    onChange={(event) => {
                      setEstimate(event.target.value);
                      markDirty();
                    }}
                  />
                  <span className={styles.hint}>Whole minutes, at least 1.</span>
                  {fieldError("estimate_minutes") ? (
                    <p className={styles.error} role="alert">
                      {fieldError("estimate_minutes")}
                    </p>
                  ) : null}
                </div>

                <div className={styles.field}>
                  <label htmlFor={`${formId}-deadline-kind`} className={styles.fieldLabel}>
                    Deadline type
                  </label>
                  <select
                    id={`${formId}-deadline-kind`}
                    className={styles.input}
                    value={deadlineKind}
                    onChange={(event) => {
                      setDeadlineKind(event.target.value as DeadlineKind);
                      markDirty();
                    }}
                  >
                    <option value="date">Date</option>
                    <option value="datetime">Date and time</option>
                  </select>
                </div>

                <div className={`${styles.field} ${styles.deadlineField}`}>
                  {deadlineKind === "date" ? (
                    <>
                      <label htmlFor={`${formId}-deadline-date`} className={styles.fieldLabel}>
                        Deadline date
                      </label>
                      <input
                        id={`${formId}-deadline-date`}
                        className={styles.input}
                        type="date"
                        min="1970-01-01"
                        max="2999-12-31"
                        value={deadlineDate}
                        onChange={(event) => {
                          setDeadlineDate(event.target.value);
                          markDirty();
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <label htmlFor={`${formId}-deadline-time`} className={styles.fieldLabel}>
                        Deadline date and time ({timeZone})
                      </label>
                      <input
                        id={`${formId}-deadline-time`}
                        className={styles.input}
                        type="datetime-local"
                        min="1970-01-01T00:00"
                        max="2999-12-31T23:59"
                        value={deadlineTime}
                        onChange={(event) => {
                          setDeadlineTime(event.target.value);
                          markDirty();
                        }}
                      />
                    </>
                  )}
                  {fieldError("deadline") ? (
                    <p className={styles.error} role="alert">
                      {fieldError("deadline")}
                    </p>
                  ) : null}
                </div>
              </div>

              <label className={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={inbox}
                  onChange={(event) => {
                    setInbox(event.target.checked);
                    markDirty();
                  }}
                />
                Add to Inbox instead
              </label>

              {generalError ? (
                <p className={styles.error} role="alert">
                  {generalError}
                </p>
              ) : null}

              <div className={styles.actions}>
                <Button type="submit" loading={createTask.isPending}>
                  Add task
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    reset();
                    onOpenChange(false);
                  }}
                >
                  Discard
                </Button>
                <span className={styles.shortcutHint} aria-hidden="true">
                  <kbd>N</kbd> or <kbd>Ctrl</kbd> + <kbd>K</kbd> to open
                </span>
              </div>
            </form>
          </Surface>
        </div>
      ) : null}
    </>
  );
}
