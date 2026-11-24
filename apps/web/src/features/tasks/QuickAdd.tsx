import { useId, useRef, useState, type FormEvent, type RefObject } from "react";

import { ApiError } from "../../shared/api/client";
import type { Task, TaskCategory, TaskPriority } from "../../shared/api/types";
import { Button, Surface } from "../../design-system";

import { CATEGORY_LABELS, PRIORITY_LABELS, dateDeadline } from "./taskPresentation";
import { useCreateTask } from "./useTasks";

import styles from "./QuickAdd.module.css";

type QuickAddProps = {
  onCreated: (task: Task) => void;
  titleInputRef?: RefObject<HTMLInputElement | null>;
};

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

/**
 * Quick add form: a required title plus optional category, priority, estimate,
 * and deadline (ADR 0003 item 12). New tasks are Planned unless the owner
 * chooses Inbox, and server validation messages are shown beside the field.
 */
export function QuickAdd({ onCreated, titleInputRef }: QuickAddProps) {
  const titleId = useId();
  const formId = useId();
  const createTask = useCreateTask();
  const localTitleRef = useRef<HTMLInputElement>(null);
  const titleRef = titleInputRef ?? localTitleRef;
  const [title, setTitle] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [category, setCategory] = useState<TaskCategory | "">("");
  const [priority, setPriority] = useState<TaskPriority | "">("");
  const [estimate, setEstimate] = useState("");
  const [deadline, setDeadline] = useState("");
  const [inbox, setInbox] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const serverError = createTask.error instanceof ApiError ? createTask.error : null;
  const titleError = localError ?? (serverError?.field === "title" ? serverError.detail : null);
  const generalError = serverError && serverError.field !== "title" ? serverError.detail : null;

  const reset = () => {
    setTitle("");
    setCategory("");
    setPriority("");
    setEstimate("");
    setDeadline("");
    setInbox(false);
    setLocalError(null);
    titleRef.current?.focus();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setLocalError("A title is required.");
      return;
    }
    setLocalError(null);
    const estimateValue = estimate.trim() === "" ? null : Number(estimate);
    createTask.mutate(
      {
        body: {
          title: trimmed,
          status: inbox ? "inbox" : "planned",
          category: category || null,
          priority: priority || null,
          estimate_minutes:
            estimateValue !== null && Number.isFinite(estimateValue) && estimateValue > 0
              ? Math.min(ESTIMATE_LIMIT, Math.round(estimateValue))
              : null,
          deadline: dateDeadline(deadline),
        },
        idempotencyKey: newIdempotencyKey(),
      },
      {
        onSuccess: (task) => {
          reset();
          onCreated(task);
        },
      },
    );
  };

  return (
    <Surface className={styles.panel}>
      <form className={styles.form} onSubmit={submit} aria-labelledby={`${formId}-heading`}>
        <h2 id={`${formId}-heading`} className={styles.heading}>
          Quick add
        </h2>
        <div className={styles.row}>
          <label className={styles.titleLabel} htmlFor={titleId}>
            Task title
          </label>
          <input
            ref={titleRef}
            id={titleId}
            className={styles.input}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={TITLE_LIMIT}
            placeholder="Draft the Q4 report"
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? `${titleId}-error` : undefined}
            autoComplete="off"
          />
          <Button type="submit" loading={createTask.isPending}>
            Add task
          </Button>
          <Button
            type="button"
            variant="ghost"
            aria-expanded={expanded}
            aria-controls={`${formId}-options`}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "Fewer options" : "More options"}
          </Button>
        </div>

        {titleError ? (
          <p id={`${titleId}-error`} className={styles.error} role="alert">
            {titleError}
          </p>
        ) : null}

        {expanded ? (
          <div id={`${formId}-options`} className={styles.options}>
            <div className={styles.field}>
              <label htmlFor={`${formId}-category`}>Category</label>
              <select
                id={`${formId}-category`}
                value={category}
                onChange={(event) => setCategory(event.target.value as TaskCategory | "")}
              >
                <option value="">None</option>
                {CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {CATEGORY_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor={`${formId}-priority`}>Priority</label>
              <select
                id={`${formId}-priority`}
                value={priority}
                onChange={(event) => setPriority(event.target.value as TaskPriority | "")}
              >
                <option value="">None</option>
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {PRIORITY_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor={`${formId}-estimate`}>Estimate (minutes)</label>
              <input
                id={`${formId}-estimate`}
                type="number"
                inputMode="numeric"
                min={1}
                max={ESTIMATE_LIMIT}
                step={1}
                value={estimate}
                onChange={(event) => setEstimate(event.target.value)}
              />
              <span className={styles.hint}>Between 1 and {ESTIMATE_LIMIT.toLocaleString()}.</span>
            </div>
            <div className={styles.field}>
              <label htmlFor={`${formId}-deadline`}>Deadline</label>
              <input
                id={`${formId}-deadline`}
                type="date"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
                min="1970-01-01"
                max="2999-12-31"
              />
            </div>
            <label className={styles.checkbox}>
              <input
                type="checkbox"
                checked={inbox}
                onChange={(event) => setInbox(event.target.checked)}
              />
              Add to Inbox instead
            </label>
          </div>
        ) : null}

        {generalError ? (
          <p className={styles.error} role="alert">
            {generalError}
          </p>
        ) : null}
      </form>
    </Surface>
  );
}
