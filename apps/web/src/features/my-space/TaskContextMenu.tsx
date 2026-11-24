import { useEffect, useRef } from "react";

import type { Task } from "../../shared/api/types";

import { ACTION_LABELS, legalActions, type TaskAction } from "../tasks/taskPresentation";

import styles from "./TaskContextMenu.module.css";

type TaskContextMenuProps = {
  task: Task;
  point: { x: number; y: number };
  onAction: (action: TaskAction) => void;
  onClose: () => void;
};

const MENU_WIDTH = 220;
const MENU_HEIGHT_ESTIMATE = 320;
const EDGE = 8;

/**
 * Context menu with only the actions that are legal for the task status
 * (ADR 0003 item 10). Opened by right click, long press, or Shift+F10; Escape
 * and outside presses close it, and the arrow keys move between items.
 */
export function TaskContextMenu({ task, point, onAction, onClose }: TaskContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const actions = legalActions(task.status);

  const left = Math.min(point.x, Math.max(EDGE, window.innerWidth - MENU_WIDTH - EDGE));
  const top = Math.min(point.y, Math.max(EDGE, window.innerHeight - MENU_HEIGHT_ESTIMATE - EDGE));

  useEffect(() => {
    const first = menuRef.current?.querySelector<HTMLButtonElement>("button");
    first?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const moveFocus = (direction: 1 | -1) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
    if (items.length === 0) {
      return;
    }
    const current = items.findIndex((item) => item === document.activeElement);
    const next = (current + direction + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <div className={styles.overlay} role="presentation" onPointerDown={onClose}>
      <div
        ref={menuRef}
        role="menu"
        aria-label={`Actions for ${task.title}`}
        className={styles.menu}
        style={{ left, top }}
        tabIndex={-1}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            moveFocus(1);
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            moveFocus(-1);
          }
        }}
      >
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            role="menuitem"
            className={styles.item}
            onClick={() => onAction(action)}
          >
            {ACTION_LABELS[action]}
          </button>
        ))}
      </div>
    </div>
  );
}
