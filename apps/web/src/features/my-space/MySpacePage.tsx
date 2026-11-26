import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button, Skeleton, VisuallyHidden } from "../../design-system";
import type { Task, TaskStatus } from "../../shared/api/types";
import { ToastStack, type ToastItem, type ToastTone } from "../feedback/ToastStack";
import { QuickAdd } from "../tasks/QuickAdd";
import { TaskList } from "../tasks/TaskList";
import { TaskPanel, type PanelIntent } from "../tasks/TaskPanel";
import { STATUS_FILTERS, STATUS_LABELS, isActiveStatus } from "../tasks/taskPresentation";
import { useSettingsQuery, useTasksQuery } from "../tasks/useTasks";

import { BubbleCanvas } from "./BubbleCanvas";
import { computeLayout } from "./layout";
import { createPositionStore, type BubblePosition } from "./positionStore";
import { useMediaQuery } from "./useMediaQuery";

import styles from "./MySpacePage.module.css";

/** Seed for the deterministic layout; auto organize picks the next one. */
const DEFAULT_LAYOUT_SEED = 42;

function readTaskParam(): string | null {
  try {
    return new URLSearchParams(window.location.search).get("task");
  } catch {
    return null;
  }
}

function syncTaskParam(taskId: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (taskId) {
      url.searchParams.set("task", taskId);
    } else {
      url.searchParams.delete("task");
    }
    window.history.replaceState(null, "", url.toString());
  } catch {
    // History is unavailable in some embeds; the panel still works.
  }
}

/**
 * My Space: task bubbles with a list fallback, quick add, detail panel,
 * lifecycle actions, saved drag positions, and a URL task parameter for deep
 * links (ADR 0003 items 1, 8, 10, 12, 13, and 14).
 */
export function MySpacePage() {
  const tasksQuery = useTasksQuery();
  const settingsQuery = useSettingsQuery();
  const timeZone = settingsQuery.data?.timezone ?? "UTC";
  const items = tasksQuery.data;

  const [store] = useState(createPositionStore);
  const [savedPositions, setSavedPositions] = useState<Record<string, BubblePosition>>(() =>
    store.load(),
  );
  const [dragPositions, setDragPositions] = useState<Record<string, BubblePosition>>({});
  const [layoutSeed, setLayoutSeed] = useState(DEFAULT_LAYOUT_SEED);
  const [persistenceLost, setPersistenceLost] = useState(() => !store.persistent);
  const [announcement, setAnnouncement] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all">("all");
  const [viewChoice, setViewChoice] = useState<"space" | "list" | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(() => readTaskParam());
  const [panelMode, setPanelMode] = useState<"view" | "edit">("view");
  const [panelIntent, setPanelIntent] = useState<PanelIntent>("none");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const isNarrow = useMediaQuery("(max-width: 639px)");
  // The list is the default below 640 px, but the toggle stays available (ADR 0003 item 13).
  const effectiveView: "space" | "list" = viewChoice ?? (isNarrow ? "list" : "space");

  const announce = useCallback((message: string, tone: ToastTone = "info") => {
    setAnnouncement(message);
    const id = toastIdRef.current + 1;
    toastIdRef.current = id;
    setToasts((previous) => [...previous.slice(-2), { id, message, tone }]);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  // Prune saved entries for deleted tasks once the list arrives (ADR 0003 item 1).
  useEffect(() => {
    if (!items) {
      return;
    }
    store.load(new Set(items.map((task) => task.id)));
  }, [items, store]);

  const loadedPositions = useMemo(() => {
    if (!items) {
      return savedPositions;
    }
    const known = new Set(items.map((task) => task.id));
    const visible: Record<string, BubblePosition> = {};
    for (const [taskId, position] of Object.entries(savedPositions)) {
      if (known.has(taskId)) {
        visible[taskId] = position;
      }
    }
    return visible;
  }, [savedPositions, items]);

  const computedPositions = useMemo(() => {
    const active = (items ?? []).filter((task) => isActiveStatus(task.status));
    return computeLayout(active, layoutSeed);
  }, [items, layoutSeed]);

  useEffect(() => {
    const onPopState = () => {
      setSelectedId(readTaskParam());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const positions = useMemo(
    () => ({ ...computedPositions, ...loadedPositions, ...dragPositions }),
    [computedPositions, loadedPositions, dragPositions],
  );

  const activeTasks = useMemo(
    () => (items ?? []).filter((task) => isActiveStatus(task.status)),
    [items],
  );

  const listItems = useMemo(() => {
    const sorted = [...(items ?? [])].sort((left, right) =>
      right.updated_at.localeCompare(left.updated_at),
    );
    return statusFilter === "all" ? sorted : sorted.filter((task) => task.status === statusFilter);
  }, [items, statusFilter]);

  const selectedTask = items?.find((task) => task.id === selectedId) ?? null;
  const overdueCount = activeTasks.filter((task) => task.is_overdue).length;
  const completedCount = (items ?? []).filter((task) => task.status === "completed").length;

  const openTask = useCallback(
    (task: Task, mode: "view" | "edit", intent: PanelIntent = "none") => {
      setSelectedId(task.id);
      setPanelMode(mode);
      setPanelIntent(intent);
      syncTaskParam(task.id);
    },
    [],
  );

  const closePanel = useCallback(() => {
    const closedId = selectedId;
    setSelectedId(null);
    setPanelIntent("none");
    syncTaskParam(null);
    if (closedId) {
      // Return focus to the bubble that opened the panel (ADR 0003 item 14).
      window.setTimeout(() => {
        document.querySelector<HTMLButtonElement>(`button[data-task-id="${closedId}"]`)?.focus();
      }, 0);
    }
  }, [selectedId]);

  const moveBubble = (taskId: string, position: BubblePosition) => {
    setDragPositions((previous) => ({ ...previous, [taskId]: position }));
  };

  const commitBubble = (taskId: string, position: BubblePosition) => {
    setDragPositions((previous) => ({ ...previous, [taskId]: position }));
    setSavedPositions((previous) => ({ ...previous, [taskId]: position }));
    store.save(taskId, position);
    setPersistenceLost(!store.persistent);
    announce(`Position saved: ${Math.round(position.x)}, ${Math.round(position.y)}`);
  };

  const autoOrganize = () => {
    store.clear();
    setSavedPositions({});
    setDragPositions({});
    setLayoutSeed((value) => value + 1);
    setPersistenceLost(!store.persistent);
    announce("Positions reset and the space organized");
  };

  const queryError = tasksQuery.error;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.topRow}>
          <span className={styles.wordmark} aria-hidden="true">
            LifeSpace
          </span>
          <div className={styles.headerTools}>
            <div className={styles.viewToggle} role="group" aria-label="View">
              <Button
                className={styles.segment}
                variant={effectiveView === "space" ? "secondary" : "ghost"}
                aria-pressed={effectiveView === "space"}
                onClick={() => setViewChoice("space")}
              >
                Space
              </Button>
              <Button
                className={styles.segment}
                variant={effectiveView === "list" ? "secondary" : "ghost"}
                aria-pressed={effectiveView === "list"}
                onClick={() => setViewChoice("list")}
              >
                List
              </Button>
            </div>
            {effectiveView === "space" ? (
              <Button variant="secondary" className={styles.headerAction} onClick={autoOrganize}>
                Auto organize
              </Button>
            ) : null}
          </div>
        </div>
        <div className={styles.titleGroup}>
          <h1>My Space</h1>
          <p className={styles.subtitle}>
            {activeTasks.length} active · {overdueCount} overdue · {completedCount} completed
          </p>
        </div>
      </header>

      <QuickAdd
        open={quickAddOpen}
        timeZone={timeZone}
        onOpenChange={setQuickAddOpen}
        onAnnounce={announce}
        onCreated={(task) => {
          announce("Task created");
          openTask(task, "view");
        }}
      />

      <section className={styles.workspace} aria-label="Tasks">
        <div
          className={[styles.toolbar, effectiveView === "list" ? styles.toolbarSticky : ""]
            .filter(Boolean)
            .join(" ")}
        >
          {effectiveView === "list" ? (
            <label className={styles.filter}>
              Status
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as TaskStatus | "all")}
              >
                {STATUS_FILTERS.map((status) => (
                  <option key={status} value={status}>
                    {status === "all" ? "All statuses" : STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className={styles.viewLabel}>Spatial view</span>
          )}
          <p className={styles.hint}>
            {effectiveView === "space"
              ? "Drag the background or use arrow keys to pan. Focus a bubble and use arrow keys to move it; Shift moves 50 px."
              : "Open a task to view details, edit it, or change its status."}
          </p>
        </div>

        {persistenceLost && activeTasks.length > 0 ? (
          <p className={styles.notice} role="status">
            Bubble positions are kept for this session only because browser storage is unavailable.
          </p>
        ) : null}

        {queryError && !items ? (
          <div className={styles.errorBanner} role="alert">
            <p>{queryError.message}</p>
            <Button variant="secondary" onClick={() => void tasksQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : null}

        {tasksQuery.isPending ? (
          <div className={styles.loading} role="status" aria-label="Loading tasks">
            {effectiveView === "list" ? (
              <div className={styles.rowSkeletons} aria-hidden="true">
                <Skeleton height={72} />
                <Skeleton height={72} />
                <Skeleton height={72} />
                <Skeleton height={72} />
              </div>
            ) : (
              <div className={styles.orbSkeletons} aria-hidden="true">
                <Skeleton className={styles.orbSkeleton} width={72} height={72} />
                <Skeleton className={styles.orbSkeleton} width={120} height={120} />
                <Skeleton className={styles.orbSkeleton} width={92} height={92} />
                <Skeleton className={styles.orbSkeleton} width={160} height={160} />
                <Skeleton className={styles.orbSkeleton} width={64} height={64} />
              </div>
            )}
            <VisuallyHidden>Loading tasks</VisuallyHidden>
          </div>
        ) : items?.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyOrbs} aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <h2>Your space is clear</h2>
            <p>Add a task to see it float here.</p>
            <p>For example: write the project report by Thursday</p>
            <Button size="lg" onClick={() => setQuickAddOpen(true)}>
              Add a task
              <kbd className={styles.shortcut} aria-hidden="true">
                N
              </kbd>
            </Button>
          </div>
        ) : effectiveView === "list" ? (
          <TaskList
            tasks={listItems}
            timeZone={timeZone}
            onOpen={(task) => openTask(task, "view")}
            onAdd={() => setQuickAddOpen(true)}
          />
        ) : activeTasks.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyOrbs} aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <h2>Your space is clear</h2>
            <p>Add a task to see it float here.</p>
            <p>For example: write the project report by Thursday</p>
            <Button size="lg" onClick={() => setQuickAddOpen(true)}>
              Add a task
              <kbd className={styles.shortcut} aria-hidden="true">
                N
              </kbd>
            </Button>
          </div>
        ) : (
          <BubbleCanvas
            tasks={activeTasks}
            positions={positions}
            selectedId={selectedId}
            onOpen={(task, mode) => openTask(task, mode)}
            onMove={moveBubble}
            onCommit={commitBubble}
          />
        )}
      </section>

      {selectedTask ? (
        <TaskPanel
          key={selectedTask.id}
          task={selectedTask}
          timeZone={timeZone}
          initialMode={panelMode}
          initialIntent={panelIntent}
          onClose={closePanel}
          onReload={() => void tasksQuery.refetch()}
          onAnnounce={announce}
        />
      ) : null}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <VisuallyHidden role="status" aria-live="polite">
        {announcement}
      </VisuallyHidden>
    </main>
  );
}
