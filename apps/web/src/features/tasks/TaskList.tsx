import type { CSSProperties } from "react";

import { Button, Chip } from "../../design-system";
import type { Task } from "../../shared/api/types";

import {
  CATEGORY_ACCENTS,
  CATEGORY_ICONS,
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  PRIORITY_TONES,
  STATUS_LABELS,
  STATUS_TONES,
  formatDeadline,
  formatEstimate,
} from "./taskPresentation";

import styles from "./TaskList.module.css";

type TaskListProps = {
  tasks: readonly Task[];
  timeZone: string;
  onOpen: (task: Task) => void;
  onAdd?: () => void;
};

/**
 * Accessible list view of tasks: the always available alternative to the
 * spatial view (ADR 0003 items 8, 13, and 14). Every row states status,
 * priority, category, deadline, and estimate in text.
 */
export function TaskList({ tasks, timeZone, onOpen, onAdd }: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <div className={styles.empty}>
        <p>No tasks match this filter yet.</p>
        {onAdd ? <Button onClick={onAdd}>Add a task</Button> : null}
      </div>
    );
  }

  return (
    <ul className={styles.list}>
      {tasks.map((task) => {
        const deadline = formatDeadline(task.deadline, timeZone);
        return (
          <li key={task.id}>
            <button
              type="button"
              className={styles.row}
              onClick={() => onOpen(task)}
              style={
                {
                  "--row-accent": task.category
                    ? CATEGORY_ACCENTS[task.category]
                    : "var(--color-text-muted)",
                } as CSSProperties
              }
            >
              <span className={styles.main}>
                <span className={styles.title} dir="auto">
                  {task.title}
                </span>
                <span className={styles.chips}>
                  <Chip tone={STATUS_TONES[task.status]}>{STATUS_LABELS[task.status]}</Chip>
                  {task.priority ? (
                    <Chip tone={PRIORITY_TONES[task.priority]}>
                      {PRIORITY_LABELS[task.priority]}
                    </Chip>
                  ) : null}
                  {task.category ? (
                    <span className={styles.category}>
                      <span
                        aria-hidden="true"
                        className={styles.categoryIcon}
                        style={{ color: CATEGORY_ACCENTS[task.category] }}
                      >
                        {CATEGORY_ICONS[task.category]}
                      </span>
                      {CATEGORY_LABELS[task.category]}
                    </span>
                  ) : null}
                  {task.is_overdue ? (
                    <Chip tone="danger" icon="!">
                      Overdue
                    </Chip>
                  ) : null}
                </span>
              </span>
              <span className={styles.meta}>
                <span>{deadline ? `Deadline ${deadline}` : "No deadline"}</span>
                <span>{formatEstimate(task.estimate_minutes)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
