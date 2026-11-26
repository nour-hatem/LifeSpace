import { useEffect, useId, useRef, useState } from "react";

import { ApiError } from "../../shared/api/client";
import type {
  Task,
  TaskCategory,
  TaskDeadline,
  TaskPatch,
  TaskPriority,
} from "../../shared/api/types";
import { Button, Chip, CloseIcon, IconButton, Skeleton } from "../../design-system";

import {
  ACTION_ANNOUNCEMENTS,
  ACTION_LABELS,
  CATEGORY_ACCENTS,
  CATEGORY_ICONS,
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  PRIORITY_TONES,
  STATUS_LABELS,
  STATUS_TONES,
  type TaskAction,
  formatDeadline,
  formatEstimate,
  formatInstant,
  isoToWallTime,
  legalActions,
  wallTimeToIso,
} from "./taskPresentation";
import { isStaleVersion } from "./taskApi";
import { useDeleteTask, useLifecycleAction, useTaskHistoryQuery, useUpdateTask } from "./useTasks";

import styles from "./TaskPanel.module.css";

/** Where a panel surface was opened from, used for the confirmation forms. */
export type PanelIntent = "none" | "cancel" | "delete";

type TaskPanelProps = {
  task: Task;
  timeZone: string;
  initialMode: "view" | "edit";
  initialIntent?: PanelIntent;
  onClose: () => void;
  onReload: () => void;
  onAnnounce: (message: string, tone?: "info" | "error") => void;
};

type DeadlineKind = "date" | "datetime";

type Draft = {
  title: string;
  description: string;
  category: TaskCategory | "";
  priority: TaskPriority | "";
  estimate: string;
  deadlineKind: DeadlineKind;
  deadlineDate: string;
  deadlineTime: string;
};

const TITLE_LIMIT = 500;
const DESCRIPTION_LIMIT = 20_000;
const REASON_LIMIT = 1_000;
const ESTIMATE_LIMIT = 2_147_483_647;

const CATEGORIES = Object.keys(CATEGORY_LABELS) as TaskCategory[];
const PRIORITIES = Object.keys(PRIORITY_LABELS) as TaskPriority[];

/** The one most likely next lifecycle action, shown as the primary button. */
const PRIMARY_ACTIONS: readonly TaskAction[] = ["complete", "reopen", "plan", "start"];

function primaryAction(actions: readonly TaskAction[]): TaskAction | null {
  return PRIMARY_ACTIONS.find((action) => actions.includes(action)) ?? null;
}

function draftFrom(task: Task, timeZone: string): Draft {
  return {
    title: task.title,
    description: task.description ?? "",
    category: task.category ?? "",
    priority: task.priority ?? "",
    estimate: task.estimate_minutes === null ? "" : String(task.estimate_minutes),
    deadlineKind: task.deadline?.kind === "datetime" ? "datetime" : "date",
    deadlineDate: task.deadline ? task.deadline.value.slice(0, 10) : "",
    deadlineTime:
      task.deadline?.kind === "datetime" ? isoToWallTime(task.deadline.value, timeZone) : "",
  };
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
 * Contextual task panel: details, scheduled interval, first history page, edit
 * form that patches only changed fields, lifecycle actions, native cancel and
 * delete dialogs, stale version handling, and server field messages (ADR 0003
 * items 10, 12, 14, and 16).
 */
export function TaskPanel({
  task,
  timeZone,
  initialMode,
  initialIntent = "none",
  onClose,
  onReload,
  onAnnounce,
}: TaskPanelProps) {
  const titleId = useId();
  const formId = useId();
  const historyId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"view" | "edit">(initialMode);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(task, timeZone));
  const [confirm, setConfirm] = useState<PanelIntent>(initialIntent);
  const [cancelReason, setCancelReason] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);

  const updateTask = useUpdateTask();
  const lifecycle = useLifecycleAction();
  const deleteTask = useDeleteTask();
  const history = useTaskHistoryQuery(task.id);

  useEffect(() => {
    panelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      // The native dialog owns Escape while it is open; otherwise close the panel.
      if (event.key === "Escape" && !dialogRef.current?.open) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (confirm === "none") {
      if (dialog.open) {
        dialog.close();
      }
      return;
    }
    if (dialog.open) {
      return;
    }
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
  }, [confirm]);

  const updateError = updateTask.error;
  const stale =
    isStaleVersion(updateError) ||
    isStaleVersion(lifecycle.error) ||
    isStaleVersion(deleteTask.error);
  const updateApiError = updateError instanceof ApiError ? updateError : null;
  const lifecycleError = lifecycle.error;
  const deleteError = deleteTask.error;

  const fieldError = (field: string): string | null =>
    updateApiError?.field === field ? updateApiError.detail : null;

  const openEdit = () => {
    setDraft(draftFrom(task, timeZone));
    setTitleError(null);
    updateTask.reset();
    setConfirm("none");
    setMode("edit");
  };

  const nextDeadline = (): TaskDeadline | null => {
    if (draft.deadlineKind === "date") {
      return draft.deadlineDate ? { kind: "date", value: draft.deadlineDate } : null;
    }
    const iso = wallTimeToIso(draft.deadlineTime, timeZone);
    return iso ? { kind: "datetime", value: iso } : null;
  };

  const save = () => {
    const trimmed = draft.title.trim();
    if (!trimmed) {
      setTitleError("A title is required.");
      return;
    }
    setTitleError(null);

    const description = draft.description.trim() === "" ? null : draft.description.trim();
    const category = draft.category || null;
    const priority = draft.priority || null;
    const estimate = parsedEstimate(draft.estimate);
    const deadline = nextDeadline();

    // Only changed fields are sent; null clears a value (ADR 0003 item 12).
    const patch: TaskPatch = { version: task.version };
    if (trimmed !== task.title) {
      patch.title = trimmed;
    }
    if (description !== task.description) {
      patch.description = description;
    }
    if (category !== task.category) {
      patch.category = category;
    }
    if (priority !== task.priority) {
      patch.priority = priority;
    }
    if (estimate !== task.estimate_minutes) {
      patch.estimate_minutes = estimate;
    }
    if (JSON.stringify(deadline) !== JSON.stringify(task.deadline)) {
      patch.deadline = deadline;
    }

    if (Object.keys(patch).length === 1) {
      setMode("view");
      onAnnounce("No changes to save");
      return;
    }

    updateTask.mutate(
      { id: task.id, patch },
      {
        onSuccess: () => {
          setMode("view");
          onAnnounce("Task saved");
        },
        onError: (error) => onAnnounce(error.message, "error"),
      },
    );
  };

  const runAction = (action: TaskAction) => {
    if (action === "edit") {
      openEdit();
      return;
    }
    if (action === "cancel" || action === "delete") {
      setConfirm(action);
      return;
    }
    lifecycle.mutate(
      { id: task.id, action, version: task.version },
      {
        onSuccess: () => onAnnounce(ACTION_ANNOUNCEMENTS[action] ?? "Task updated"),
        onError: (error) => onAnnounce(error.message, "error"),
      },
    );
  };

  const confirmCancel = () => {
    lifecycle.mutate(
      { id: task.id, action: "cancel", version: task.version, reason: cancelReason },
      {
        onSuccess: () => {
          setConfirm("none");
          setCancelReason("");
          onAnnounce("Task canceled");
        },
        onError: (error) => {
          if (isStaleVersion(error)) setConfirm("none");
          onAnnounce(error.message, "error");
        },
      },
    );
  };

  const confirmDelete = () => {
    deleteTask.mutate(
      { id: task.id, version: task.version },
      {
        onSuccess: () => {
          setConfirm("none");
          onAnnounce("Task deleted");
          onClose();
        },
        onError: (error) => {
          if (isStaleVersion(error)) setConfirm("none");
          onAnnounce(error.message, "error");
        },
      },
    );
  };

  const deadline = formatDeadline(task.deadline, timeZone);
  const scheduled = task.scheduled
    ? `${formatInstant(task.scheduled.start, timeZone)} – ${formatInstant(task.scheduled.end, timeZone)}`
    : "Not scheduled";
  const actions = legalActions(task.status);
  const primary = primaryAction(actions);
  const secondary = actions.filter(
    (action) => action !== "cancel" && action !== "delete" && action !== primary,
  );
  const busy = lifecycle.isPending || deleteTask.isPending;

  return (
    <div className={styles.overlay} role="presentation" onPointerDown={onClose}>
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.panel}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <div className={styles.headerTop}>
            <div className={styles.chips}>
              <Chip tone={STATUS_TONES[task.status]}>{STATUS_LABELS[task.status]}</Chip>
              {task.priority ? (
                <Chip tone={PRIORITY_TONES[task.priority]}>{PRIORITY_LABELS[task.priority]}</Chip>
              ) : null}
              {task.category ? (
                <Chip tone="neutral" icon={CATEGORY_ICONS[task.category]}>
                  {CATEGORY_LABELS[task.category]}
                </Chip>
              ) : null}
              {task.is_overdue ? (
                <Chip tone="danger" icon="!">
                  Overdue
                </Chip>
              ) : null}
            </div>
            <IconButton label="Close task panel" onClick={onClose}>
              <CloseIcon size={20} />
            </IconButton>
          </div>
          <h2 id={titleId} className={styles.title} dir="auto">
            {task.title}
          </h2>
        </header>

        {stale ? (
          <div className={styles.banner} role="alert">
            <p>This task changed elsewhere</p>
            <Button
              variant="secondary"
              onClick={() => {
                updateTask.reset();
                lifecycle.reset();
                deleteTask.reset();
                onReload();
              }}
            >
              Reload
            </Button>
          </div>
        ) : null}

        {mode === "view" ? (
          <div className={styles.body}>
            <section className={styles.card}>
              <h3 className={styles.sectionLabel}>Details</h3>
              <dl className={styles.details}>
                <div>
                  <dt>Estimate</dt>
                  <dd>{formatEstimate(task.estimate_minutes)}</dd>
                </div>
                <div>
                  <dt>Category</dt>
                  <dd>
                    {task.category ? (
                      <span className={styles.category}>
                        <span aria-hidden="true" style={{ color: CATEGORY_ACCENTS[task.category] }}>
                          {CATEGORY_ICONS[task.category]}
                        </span>
                        {CATEGORY_LABELS[task.category]}
                      </span>
                    ) : (
                      "None"
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Time zone</dt>
                  <dd>{timeZone}</dd>
                </div>
              </dl>
            </section>

            <section className={styles.card}>
              <h3 className={styles.sectionLabel}>Schedule and deadline</h3>
              <dl className={styles.details}>
                <div>
                  <dt>Deadline</dt>
                  <dd>{deadline ?? "No deadline"}</dd>
                </div>
                <div>
                  <dt>Scheduled</dt>
                  <dd>{scheduled}</dd>
                </div>
              </dl>
            </section>

            {task.description ? (
              <section className={styles.card}>
                <h3 className={styles.sectionLabel}>Description</h3>
                <p className={styles.descriptionText} dir="auto">
                  {task.description}
                </p>
              </section>
            ) : null}

            {task.cancellation_reason ? (
              <p className={styles.note} dir="auto">
                <strong>Cancellation reason:</strong> {task.cancellation_reason}
              </p>
            ) : null}

            {lifecycleError && !isStaleVersion(lifecycleError) ? (
              <p className={styles.error} role="alert">
                {lifecycleError.message}
              </p>
            ) : null}

            <div className={styles.actions}>
              {primary ? (
                <Button disabled={busy} onClick={() => runAction(primary)}>
                  {ACTION_LABELS[primary]}
                </Button>
              ) : null}
              {secondary.map((action) => (
                <Button
                  key={action}
                  variant="secondary"
                  disabled={busy}
                  onClick={() => runAction(action)}
                >
                  {ACTION_LABELS[action]}
                </Button>
              ))}
              {actions.includes("cancel") ? (
                <Button
                  variant="ghost"
                  className={styles.quietDanger}
                  disabled={busy}
                  onClick={() => setConfirm("cancel")}
                >
                  {ACTION_LABELS.cancel}
                </Button>
              ) : null}
              {actions.includes("delete") ? (
                <Button
                  variant="ghost"
                  className={styles.quietDanger}
                  disabled={busy}
                  onClick={() => setConfirm("delete")}
                >
                  {ACTION_LABELS.delete}
                </Button>
              ) : null}
            </div>

            <section className={styles.card} aria-labelledby={historyId}>
              <h3 id={historyId} className={styles.sectionLabel}>
                History
              </h3>
              {history.isPending ? (
                <Skeleton height={20} />
              ) : history.error ? (
                <div className={styles.historyError} role="alert">
                  <p>{history.error.message}</p>
                  <Button variant="secondary" onClick={() => void history.refetch()}>
                    Retry
                  </Button>
                </div>
              ) : history.data && history.data.items.length > 0 ? (
                <ol className={styles.timeline}>
                  {history.data.items.map((event) => (
                    <li key={event.id} className={styles.timelineItem}>
                      <span className={styles.timelineDot} aria-hidden="true" />
                      <div className={styles.timelineContent}>
                        <span className={styles.historyChange}>
                          {STATUS_LABELS[event.from_status]} → {STATUS_LABELS[event.to_status]}
                        </span>
                        <time dateTime={event.occurred_at}>
                          {formatInstant(event.occurred_at, timeZone)}
                        </time>
                        {event.reason ? (
                          <span className={styles.historyReason} dir="auto">
                            {event.reason}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className={styles.note}>No history yet.</p>
              )}
            </section>
          </div>
        ) : (
          <form
            className={styles.body}
            onSubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <div className={styles.field}>
              <label htmlFor={`${formId}-title`}>Title</label>
              <input
                id={`${formId}-title`}
                className={styles.input}
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                maxLength={TITLE_LIMIT}
                dir="auto"
                aria-invalid={titleError || fieldError("title") ? true : undefined}
              />
              {titleError ? (
                <p className={styles.error} role="alert">
                  {titleError}
                </p>
              ) : null}
              {fieldError("title") ? (
                <p className={styles.error} role="alert">
                  {fieldError("title")}
                </p>
              ) : null}
            </div>

            <div className={styles.field}>
              <label htmlFor={`${formId}-description`}>Description</label>
              <textarea
                id={`${formId}-description`}
                className={styles.textarea}
                rows={4}
                maxLength={DESCRIPTION_LIMIT}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                dir="auto"
              />
              {fieldError("description") ? (
                <p className={styles.error} role="alert">
                  {fieldError("description")}
                </p>
              ) : null}
            </div>

            <div className={styles.grid}>
              <div className={styles.field}>
                <label htmlFor={`${formId}-category`}>Category</label>
                <select
                  id={`${formId}-category`}
                  className={styles.input}
                  value={draft.category}
                  onChange={(event) =>
                    setDraft({ ...draft, category: event.target.value as TaskCategory | "" })
                  }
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
                <label htmlFor={`${formId}-priority`}>Priority</label>
                <select
                  id={`${formId}-priority`}
                  className={styles.input}
                  value={draft.priority}
                  onChange={(event) =>
                    setDraft({ ...draft, priority: event.target.value as TaskPriority | "" })
                  }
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
                <label htmlFor={`${formId}-estimate`}>Estimate (minutes)</label>
                <input
                  id={`${formId}-estimate`}
                  className={styles.input}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={ESTIMATE_LIMIT}
                  step={1}
                  value={draft.estimate}
                  onChange={(event) => setDraft({ ...draft, estimate: event.target.value })}
                />
                <span className={styles.hint}>Whole minutes, at least 1.</span>
                {fieldError("estimate_minutes") ? (
                  <p className={styles.error} role="alert">
                    {fieldError("estimate_minutes")}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label htmlFor={`${formId}-deadline-kind`}>Deadline type</label>
                <select
                  id={`${formId}-deadline-kind`}
                  className={styles.input}
                  value={draft.deadlineKind}
                  onChange={(event) =>
                    setDraft({ ...draft, deadlineKind: event.target.value as DeadlineKind })
                  }
                >
                  <option value="date">Date</option>
                  <option value="datetime">Date and time</option>
                </select>
              </div>

              <div className={styles.field}>
                {draft.deadlineKind === "date" ? (
                  <>
                    <label htmlFor={`${formId}-deadline-date`}>Deadline date</label>
                    <input
                      id={`${formId}-deadline-date`}
                      className={styles.input}
                      type="date"
                      min="1970-01-01"
                      max="2999-12-31"
                      value={draft.deadlineDate}
                      onChange={(event) => setDraft({ ...draft, deadlineDate: event.target.value })}
                    />
                  </>
                ) : (
                  <>
                    <label htmlFor={`${formId}-deadline-time`}>
                      Deadline date and time ({timeZone})
                    </label>
                    <input
                      id={`${formId}-deadline-time`}
                      className={styles.input}
                      type="datetime-local"
                      min="1970-01-01T00:00"
                      max="2999-12-31T23:59"
                      value={draft.deadlineTime}
                      onChange={(event) => setDraft({ ...draft, deadlineTime: event.target.value })}
                    />
                  </>
                )}
                <span className={styles.hint}>Clear the date to remove the deadline.</span>
                {fieldError("deadline") ? (
                  <p className={styles.error} role="alert">
                    {fieldError("deadline")}
                  </p>
                ) : null}
              </div>
            </div>

            {updateApiError && !stale ? (
              <p className={styles.error} role="alert">
                {updateApiError.field ? null : updateApiError.detail}
              </p>
            ) : null}

            <div className={styles.actions}>
              <Button type="submit" loading={updateTask.isPending}>
                Save changes
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  updateTask.reset();
                  setTitleError(null);
                  setMode("view");
                }}
              >
                Discard
              </Button>
            </div>
          </form>
        )}

        <dialog
          ref={dialogRef}
          className={styles.dialog}
          aria-labelledby={`${formId}-dialog-title`}
          onClose={() => setConfirm("none")}
          onCancel={() => setConfirm("none")}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {confirm === "cancel" ? (
            <>
              <h3 id={`${formId}-dialog-title`}>Cancel this task?</h3>
              <label className={styles.label} htmlFor={`${formId}-reason`}>
                Reason (optional, at most {REASON_LIMIT.toLocaleString()} characters)
              </label>
              <textarea
                id={`${formId}-reason`}
                className={styles.textarea}
                rows={3}
                maxLength={REASON_LIMIT}
                value={cancelReason}
                onChange={(event) => setCancelReason(event.target.value)}
                dir="auto"
              />
              {lifecycleError ? (
                <p className={styles.error} role="alert">
                  {lifecycleError.message}
                </p>
              ) : null}
              <div className={styles.confirmActions}>
                <Button variant="danger" loading={lifecycle.isPending} onClick={confirmCancel}>
                  Cancel task
                </Button>
                <Button variant="ghost" onClick={() => setConfirm("none")}>
                  Keep task
                </Button>
              </div>
            </>
          ) : null}
          {confirm === "delete" ? (
            <>
              <h3 id={`${formId}-dialog-title`}>Delete this task?</h3>
              <p>This removes the task from every view. It cannot be undone.</p>
              {deleteError && !isStaleVersion(deleteError) ? (
                <p className={styles.error} role="alert">
                  {deleteError.message}
                </p>
              ) : null}
              <div className={styles.confirmActions}>
                <Button variant="danger" loading={deleteTask.isPending} onClick={confirmDelete}>
                  Delete
                </Button>
                <Button variant="ghost" onClick={() => setConfirm("none")}>
                  Keep task
                </Button>
              </div>
            </>
          ) : null}
        </dialog>
      </section>
    </div>
  );
}
