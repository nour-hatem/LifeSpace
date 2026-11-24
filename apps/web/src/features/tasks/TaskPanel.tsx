import { useEffect, useId, useRef, useState } from "react";

import { ApiError } from "../../shared/api/client";
import type { Task, TaskCategory, TaskPriority } from "../../shared/api/types";
import { Button, Chip, IconButton } from "../../design-system";

import {
  ACTION_ANNOUNCEMENTS,
  ACTION_LABELS,
  CATEGORY_LABELS,
  CATEGORY_ACCENTS,
  CATEGORY_ICONS,
  PRIORITY_LABELS,
  PRIORITY_TONES,
  STATUS_LABELS,
  STATUS_TONES,
  type TaskAction,
  dateDeadline,
  deadlineInputValue,
  formatDeadline,
  formatEstimate,
  legalActions,
} from "./taskPresentation";
import { isStaleVersion } from "./taskApi";
import { useDeleteTask, useLifecycleAction, useUpdateTask } from "./useTasks";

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
  onAnnounce: (message: string) => void;
};

type Draft = {
  title: string;
  description: string;
  category: TaskCategory | "";
  priority: TaskPriority | "";
  estimate: string;
  deadline: string;
};

const TITLE_LIMIT = 500;
const DESCRIPTION_LIMIT = 20_000;
const REASON_LIMIT = 1_000;
const ESTIMATE_LIMIT = 2_147_483_647;

const CATEGORIES = Object.keys(CATEGORY_LABELS) as TaskCategory[];
const PRIORITIES = Object.keys(PRIORITY_LABELS) as TaskPriority[];

function draftFrom(task: Task): Draft {
  return {
    title: task.title,
    description: task.description ?? "",
    category: task.category ?? "",
    priority: task.priority ?? "",
    estimate: task.estimate_minutes === null ? "" : String(task.estimate_minutes),
    deadline: deadlineInputValue(task.deadline),
  };
}

/**
 * Contextual task panel: details, edit form, lifecycle actions, cancel reason,
 * delete confirmation, stale version handling, and server field messages
 * (ADR 0003 items 10, 12, and 14). Escape closes it.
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
  const panelRef = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<"view" | "edit">(initialMode);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(task));
  const [confirm, setConfirm] = useState<PanelIntent>(initialIntent);
  const [cancelReason, setCancelReason] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);

  const updateTask = useUpdateTask();
  const lifecycle = useLifecycleAction();
  const deleteTask = useDeleteTask();

  useEffect(() => {
    panelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const updateError = updateTask.error;
  const stale = isStaleVersion(updateError);
  const updateApiError = updateError instanceof ApiError ? updateError : null;
  const lifecycleError = lifecycle.error;
  const deleteError = deleteTask.error;

  const fieldError = (field: string): string | null =>
    updateApiError?.field === field ? updateApiError.detail : null;

  const openEdit = () => {
    setDraft(draftFrom(task));
    setTitleError(null);
    updateTask.reset();
    setConfirm("none");
    setMode("edit");
  };

  const save = () => {
    const trimmed = draft.title.trim();
    if (!trimmed) {
      setTitleError("A title is required.");
      return;
    }
    setTitleError(null);
    const estimateValue = draft.estimate.trim() === "" ? null : Number(draft.estimate);
    updateTask.mutate(
      {
        id: task.id,
        patch: {
          version: task.version,
          title: trimmed,
          description: draft.description.trim() === "" ? null : draft.description.trim(),
          category: draft.category || null,
          priority: draft.priority || null,
          estimate_minutes:
            estimateValue !== null && Number.isFinite(estimateValue) && estimateValue > 0
              ? Math.min(ESTIMATE_LIMIT, Math.round(estimateValue))
              : null,
          deadline: dateDeadline(draft.deadline),
        },
      },
      {
        onSuccess: () => {
          setMode("view");
          onAnnounce("Task saved");
        },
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
      { onSuccess: () => onAnnounce(ACTION_ANNOUNCEMENTS[action] ?? "Task updated") },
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
      },
    );
  };

  const confirmDelete = () => {
    deleteTask.mutate(
      { id: task.id, version: task.version },
      {
        onSuccess: () => {
          onAnnounce("Task deleted");
          onClose();
        },
      },
    );
  };

  const deadline = formatDeadline(task.deadline, timeZone);
  const actions = legalActions(task.status);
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
          <div className={styles.headingGroup}>
            <p className={styles.eyebrow}>{STATUS_LABELS[task.status]}</p>
            <h2 id={titleId} className={styles.title} dir="auto">
              {task.title}
            </h2>
          </div>
          <IconButton label="Close task panel" onClick={onClose}>
            ×
          </IconButton>
        </header>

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

        {stale ? (
          <div className={styles.banner} role="alert">
            <p>This task changed elsewhere</p>
            <Button
              variant="secondary"
              onClick={() => {
                updateTask.reset();
                onReload();
              }}
            >
              Reload
            </Button>
          </div>
        ) : null}

        {mode === "view" ? (
          <div className={styles.body}>
            <dl className={styles.details}>
              <div>
                <dt>Deadline</dt>
                <dd>{deadline ?? "No deadline"}</dd>
              </div>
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

            {task.description ? (
              <div className={styles.description}>
                <h3>Description</h3>
                <p className={styles.descriptionText} dir="auto">
                  {task.description}
                </p>
              </div>
            ) : null}

            {task.cancellation_reason ? (
              <p className={styles.note}>
                <strong>Cancellation reason:</strong> {task.cancellation_reason}
              </p>
            ) : null}

            {lifecycleError ? (
              <p className={styles.error} role="alert">
                {lifecycleError.message}
              </p>
            ) : null}

            <div className={styles.actions}>
              {actions
                .filter((action) => action !== "cancel" && action !== "delete")
                .map((action) => (
                  <Button
                    key={action}
                    variant={
                      action === "start" || action === "complete"
                        ? "primary"
                        : action === "edit"
                          ? "secondary"
                          : "secondary"
                    }
                    disabled={busy}
                    onClick={() => runAction(action)}
                  >
                    {ACTION_LABELS[action]}
                  </Button>
                ))}
              {actions.includes("cancel") ? (
                <Button
                  variant="ghost"
                  disabled={busy}
                  aria-expanded={confirm === "cancel"}
                  onClick={() => setConfirm(confirm === "cancel" ? "none" : "cancel")}
                >
                  {ACTION_LABELS.cancel}
                </Button>
              ) : null}
              {actions.includes("delete") ? (
                <Button
                  variant="danger"
                  disabled={busy}
                  aria-expanded={confirm === "delete"}
                  onClick={() => setConfirm(confirm === "delete" ? "none" : "delete")}
                >
                  {ACTION_LABELS.delete}
                </Button>
              ) : null}
            </div>

            {confirm === "cancel" ? (
              <div className={styles.confirm}>
                <h3>Cancel this task?</h3>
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
              </div>
            ) : null}

            {confirm === "delete" ? (
              <div className={styles.confirm}>
                <h3>Delete this task?</h3>
                <p>This removes the task from every view. It cannot be undone.</p>
                {deleteError ? (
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
              </div>
            ) : null}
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
                <span className={styles.hint}>
                  Up to {ESTIMATE_LIMIT.toLocaleString()} minutes.
                </span>
                {fieldError("estimate_minutes") ? (
                  <p className={styles.error} role="alert">
                    {fieldError("estimate_minutes")}
                  </p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label htmlFor={`${formId}-deadline`}>Deadline</label>
                <input
                  id={`${formId}-deadline`}
                  className={styles.input}
                  type="date"
                  min="1970-01-01"
                  max="2999-12-31"
                  value={draft.deadline}
                  onChange={(event) => setDraft({ ...draft, deadline: event.target.value })}
                />
                <span className={styles.hint}>Clear the field to remove the deadline.</span>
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
      </section>
    </div>
  );
}
