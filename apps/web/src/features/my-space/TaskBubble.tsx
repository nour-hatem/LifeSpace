import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import type { Task, TaskStatus } from "../../shared/api/types";

import type { BubblePosition } from "./positionStore";
import { CategoryIcon, OverdueIcon } from "./TaskIcons";
import {
  CATEGORY_ACCENTS,
  CATEGORY_LABELS,
  PRIORITY_GLOW,
  PRIORITY_GLOW_COLORS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  bubbleDiameter,
  formatEstimate,
} from "../tasks/taskPresentation";

import styles from "./TaskBubble.module.css";

type TaskBubbleProps = {
  task: Task;
  position: BubblePosition;
  selected: boolean;
  zoom: number;
  onOpen: (mode: "view" | "edit") => void;
  onMove: (position: BubblePosition) => void;
  onCommit: (position: BubblePosition) => void;
};

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  origin: BubblePosition;
  last: BubblePosition;
  moved: boolean;
};

const STATUS_CLASS: Record<TaskStatus, string | undefined> = {
  inbox: styles.inbox,
  planned: styles.planned,
  in_progress: styles.inProgress,
  completed: styles.completed,
  canceled: styles.canceled,
};

const DRAG_THRESHOLD = 4;
const KEYBOARD_STEP = 10;
const KEYBOARD_STEP_LARGE = 50;

/**
 * Task bubble: size from the estimate, priority glow plus a text label,
 * category accent and icon, status by border shape and text, overdue by ring
 * plus text, dragging that only moves the bubble, and a keyboard alternative
 * for every pointer action (ADR 0003 items 8, 10, and 14).
 */
export function TaskBubble({
  task,
  position,
  selected,
  zoom,
  onOpen,
  onMove,
  onCommit,
}: TaskBubbleProps) {
  const dragRef = useRef<DragState | null>(null);
  const [dragging, setDragging] = useState(false);
  const diameter = bubbleDiameter(task.estimate_minutes);
  const accent = task.category ? CATEGORY_ACCENTS[task.category] : "var(--color-text-muted)";
  const glow = task.priority ? PRIORITY_GLOW[task.priority] : null;
  const glowColor = task.priority ? PRIORITY_GLOW_COLORS[task.priority] : null;
  const hasEstimate = task.estimate_minutes !== null && task.estimate_minutes > 0;

  const bubbleStyle = {
    width: diameter,
    height: diameter,
    padding: diameter >= 96 ? 12 : 6,
    fontSize: Math.max(11, Math.min(16, Math.round(diameter / 7))),
    "--accent": accent,
    "--glow-size": glow ? `${glow.size}px` : "0px",
    "--glow-color":
      glow && glowColor
        ? `color-mix(in srgb, ${glowColor} ${Math.round(glow.alpha * 100)}%, transparent)`
        : "transparent",
  } as CSSProperties;

  const auraStyle = {
    width: diameter,
    height: diameter,
    "--glow-size": glow ? `${glow.size}px` : "0px",
    "--glow-color":
      glow && glowColor
        ? `color-mix(in srgb, ${glowColor} ${Math.round(glow.alpha * 100)}%, transparent)`
        : "transparent",
  } as CSSProperties;

  const endDrag = (commit: boolean) => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    dragRef.current = null;
    setDragging(false);
    if (commit && drag.moved) {
      onCommit(drag.last);
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: position,
      last: position,
      moved: false,
    };
    setDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    const dx = (event.clientX - drag.startX) / zoom;
    const dy = (event.clientY - drag.startY) / zoom;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) {
      return;
    }
    drag.moved = true;
    drag.last = { x: drag.origin.x + dx, y: drag.origin.y + dy };
    onMove(drag.last);
  };

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const wasDragged = drag.moved;
    endDrag(true);
    if (!wasDragged) {
      onOpen("view");
    }
  };

  const handlePointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      endDrag(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    // Arrow keys nudge a focused bubble; Shift makes the step larger (ADR 0003 item 1).
    if (event.key.startsWith("Arrow") && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const step = event.shiftKey ? KEYBOARD_STEP_LARGE : KEYBOARD_STEP;
      const delta = {
        ArrowLeft: { x: -step, y: 0 },
        ArrowRight: { x: step, y: 0 },
        ArrowUp: { x: 0, y: -step },
        ArrowDown: { x: 0, y: step },
      }[event.key];
      if (delta) {
        event.preventDefault();
        onCommit({ x: position.x + delta.x, y: position.y + delta.y });
      }
    }
  };

  const accessibleName = [
    `Task: ${task.title}`,
    STATUS_LABELS[task.status],
    task.priority ? PRIORITY_LABELS[task.priority] : "no priority",
    task.is_overdue ? "overdue" : "not overdue",
  ].join(", ");

  return (
    <div
      className={[styles.wrap, dragging ? styles.wrapDragging : ""].filter(Boolean).join(" ")}
      style={{ left: position.x, top: position.y }}
      data-bubble="true"
    >
      <span
        className={[styles.aura, task.is_overdue ? styles.overdueAura : ""]
          .filter(Boolean)
          .join(" ")}
        style={auraStyle}
        aria-hidden="true"
      />
      <button
        type="button"
        className={[
          styles.bubble,
          STATUS_CLASS[task.status],
          hasEstimate ? "" : styles.noEstimate,
          task.is_overdue ? styles.overdue : "",
          selected ? styles.selected : "",
          dragging ? styles.dragging : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={bubbleStyle}
        aria-label={accessibleName}
        aria-current={selected ? "true" : undefined}
        data-task-id={task.id}
        title={task.title}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onDoubleClick={() => onOpen("edit")}
        onClick={(event) => {
          if (event.detail === 0) {
            onOpen("view");
          }
        }}
        onKeyDown={handleKeyDown}
      >
        {task.category ? (
          <span className={styles.categoryIcon} aria-hidden="true">
            <CategoryIcon category={task.category} />
          </span>
        ) : null}
        <span className={styles.bubbleTitle} dir="auto">
          {task.title}
        </span>
        <span className={styles.insideMeta}>
          <span className={styles.estimateLabel}>
            {hasEstimate ? formatEstimate(task.estimate_minutes) : "no estimate"}
          </span>
          {task.priority && diameter >= 96 ? (
            <span className={styles.insidePriority}>{PRIORITY_LABELS[task.priority]}</span>
          ) : null}
        </span>
      </button>
      <span className={styles.meta} aria-hidden="true">
        {task.category ? (
          <span className={styles.categoryLabel}>
            <span className={styles.categoryAccent} style={{ color: accent }}>
              <CategoryIcon category={task.category} />
            </span>
            {CATEGORY_LABELS[task.category]}
          </span>
        ) : null}
        {task.priority ? (
          <span className={styles.priorityChip} data-priority={task.priority}>
            {PRIORITY_LABELS[task.priority]}
          </span>
        ) : null}
        <span className={styles.statusChip}>{STATUS_LABELS[task.status]}</span>
        {task.is_overdue ? (
          <span className={styles.overdueBadge}>
            <OverdueIcon />
            Overdue
          </span>
        ) : null}
      </span>
    </div>
  );
}
