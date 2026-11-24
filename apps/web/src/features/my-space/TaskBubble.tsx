import { useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";

import type { Task, TaskStatus } from "../../shared/api/types";

import type { BubblePosition } from "./positionStore";
import {
  CATEGORY_ACCENTS,
  CATEGORY_ICONS,
  PRIORITY_GLOW,
  PRIORITY_GLOW_COLORS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  bubbleDiameter,
  formatEstimate,
  taskSummary,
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
  onMenu: (point: { x: number; y: number }) => void;
};

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  origin: BubblePosition;
  last: BubblePosition;
  moved: boolean;
  longPress: number | null;
  suppressOpen: boolean;
};

const STATUS_CLASS: Record<TaskStatus, string | undefined> = {
  inbox: styles.inbox,
  planned: styles.planned,
  in_progress: styles.inProgress,
  completed: styles.completed,
  canceled: styles.canceled,
};

const LONG_PRESS_MS = 500;
const DRAG_THRESHOLD = 4;
const KEYBOARD_STEP = 24;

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
  onMenu,
}: TaskBubbleProps) {
  const dragRef = useRef<DragState | null>(null);
  const diameter = bubbleDiameter(task.estimate_minutes);
  const accent = task.category ? CATEGORY_ACCENTS[task.category] : "var(--color-text-muted)";
  const glow = task.priority ? PRIORITY_GLOW[task.priority] : null;
  const glowColor = task.priority ? PRIORITY_GLOW_COLORS[task.priority] : null;
  const hasEstimate = task.estimate_minutes !== null && task.estimate_minutes > 0;

  const ring =
    task.is_overdue && task.status === "in_progress"
      ? `0 0 0 3px var(--color-danger), 0 0 0 7px color-mix(in srgb, ${accent} 45%, transparent)`
      : task.is_overdue
        ? "0 0 0 3px var(--color-danger)"
        : task.status === "in_progress"
          ? `0 0 0 4px color-mix(in srgb, ${accent} 55%, transparent)`
          : undefined;

  const bubbleStyle = {
    width: diameter,
    height: diameter,
    padding: diameter >= 96 ? 12 : 6,
    fontSize: Math.max(11, Math.min(16, Math.round(diameter / 7))),
    boxShadow: ring,
    "--accent": accent,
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
    if (drag.longPress !== null) {
      window.clearTimeout(drag.longPress);
    }
    dragRef.current = null;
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
      suppressOpen: false,
      longPress: window.setTimeout(() => {
        const drag = dragRef.current;
        if (!drag) {
          return;
        }
        drag.suppressOpen = true;
        onMenu({ x: event.clientX, y: event.clientY });
      }, LONG_PRESS_MS),
    };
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
    if (!drag.moved && drag.longPress !== null) {
      window.clearTimeout(drag.longPress);
      drag.longPress = null;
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
    const suppressed = drag.suppressOpen;
    endDrag(true);
    if (!wasDragged && !suppressed) {
      onOpen("view");
    }
  };

  const handlePointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      endDrag(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "F10" && event.shiftKey) {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      onMenu({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      return;
    }
    if (event.key === "ContextMenu") {
      event.preventDefault();
      const rect = event.currentTarget.getBoundingClientRect();
      onMenu({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      return;
    }
    if (event.altKey && event.key.startsWith("Arrow")) {
      event.preventDefault();
      const step = {
        ArrowLeft: { x: -KEYBOARD_STEP, y: 0 },
        ArrowRight: { x: KEYBOARD_STEP, y: 0 },
        ArrowUp: { x: 0, y: -KEYBOARD_STEP },
        ArrowDown: { x: 0, y: KEYBOARD_STEP },
      }[event.key];
      if (step) {
        const next = { x: position.x + step.x, y: position.y + step.y };
        onCommit(next);
      }
    }
  };

  const meta = [
    STATUS_LABELS[task.status],
    task.priority ? PRIORITY_LABELS[task.priority] : null,
    task.is_overdue ? "Overdue" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className={styles.wrap} style={{ left: position.x, top: position.y }} data-bubble="true">
      <button
        type="button"
        className={[
          styles.bubble,
          STATUS_CLASS[task.status],
          hasEstimate ? "" : styles.noEstimate,
          selected ? styles.selected : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={bubbleStyle}
        aria-label={`${task.title}. ${taskSummary(task)}. ${formatEstimate(task.estimate_minutes)}.`}
        aria-current={selected ? "true" : undefined}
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
        onContextMenu={(event) => {
          event.preventDefault();
          onMenu({ x: event.clientX, y: event.clientY });
        }}
      >
        {task.category ? (
          <span className={styles.categoryIcon} aria-hidden="true">
            {CATEGORY_ICONS[task.category]}
          </span>
        ) : null}
        <span className={styles.bubbleTitle} dir="auto">
          {task.title}
        </span>
        {hasEstimate ? null : <span className={styles.estimateLabel}>no estimate</span>}
      </button>
      <span className={styles.meta} aria-hidden="true">
        {meta}
      </span>
    </div>
  );
}
