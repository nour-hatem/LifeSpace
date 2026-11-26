import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { IconButton, MaximizeIcon, MinusIcon, PlusIcon } from "../../design-system";
import type { Task, TaskCategory } from "../../shared/api/types";
import { CATEGORY_ACCENTS } from "../tasks/taskPresentation";

import { LAYOUT_HEIGHT, LAYOUT_WIDTH } from "./layout";
import type { BubblePosition } from "./positionStore";
import { TaskBubble } from "./TaskBubble";

import styles from "./BubbleCanvas.module.css";

type BubbleCanvasProps = {
  tasks: readonly Task[];
  positions: Record<string, BubblePosition>;
  selectedId: string | null;
  onOpen: (task: Task, mode: "view" | "edit") => void;
  onMove: (taskId: string, position: BubblePosition) => void;
  onCommit: (taskId: string, position: BubblePosition) => void;
};

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 2;
const PAN_STEP = 40;
const PAN_STEP_LARGE = 120;

/** Cluster centers mirror the layout anchors so grouping is felt, not labeled. */
const CLUSTER_ANCHORS: Record<TaskCategory, { x: number; y: number }> = {
  work: { x: 0.24, y: 0.32 },
  education: { x: 0.74, y: 0.28 },
  learning: { x: 0.3, y: 0.74 },
  personal: { x: 0.72, y: 0.74 },
  projects: { x: 0.5, y: 0.5 },
};

type PanState = {
  pointerId: number;
  startX: number;
  startY: number;
  origin: { x: number; y: number };
};

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

/**
 * Spatial view with a transformed pan and zoom layer (ADR 0003 items 9 and
 * 13). Bubbles are positioned in logical coordinates; dragging the background
 * pans, and the zoom controls have accessible names.
 */
export function BubbleCanvas({
  tasks,
  positions,
  selectedId,
  onOpen,
  onMove,
  onCommit,
}: BubbleCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const panRef = useRef<PanState | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const categories = [...new Set(tasks.map((task) => task.category))].filter(
    (category): category is TaskCategory => category !== null,
  );

  const fit = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }
    const width = viewport.clientWidth || LAYOUT_WIDTH;
    const height = viewport.clientHeight || LAYOUT_HEIGHT;
    const scale = clamp(
      Math.min(width / (LAYOUT_WIDTH * 1.02), height / (LAYOUT_HEIGHT * 1.02)),
      MIN_ZOOM,
      1.1,
    );
    setZoom(scale);
    setPan({
      x: (width - LAYOUT_WIDTH * scale) / 2,
      y: (height - LAYOUT_HEIGHT * scale) / 2,
    });
  }, []);

  useEffect(() => {
    fit();
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => fit());
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [fit]);

  // Ctrl plus wheel zooms around the current transform (ADR 0003 item 9).
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) {
        return;
      }
      event.preventDefault();
      setZoom((value) => clamp(value * Math.exp(-event.deltaY * 0.002), MIN_ZOOM, MAX_ZOOM));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  const zoomBy = (factor: number) => {
    setZoom((value) => clamp(value * factor, MIN_ZOOM, MAX_ZOOM));
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest("[data-bubble='true']") || target.closest("[data-canvas-controls]")) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    panRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: pan,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = panRef.current;
    if (!state || state.pointerId !== event.pointerId) {
      return;
    }
    setPan({
      x: state.origin.x + (event.clientX - state.startX),
      y: state.origin.y + (event.clientY - state.startY),
    });
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (panRef.current?.pointerId === event.pointerId) {
      panRef.current = null;
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget || !event.key.startsWith("Arrow")) {
      return;
    }
    const step = event.shiftKey ? PAN_STEP_LARGE : PAN_STEP;
    const delta = {
      ArrowLeft: { x: step, y: 0 },
      ArrowRight: { x: -step, y: 0 },
      ArrowUp: { x: 0, y: step },
      ArrowDown: { x: 0, y: -step },
    }[event.key];
    if (delta) {
      event.preventDefault();
      setPan((value) => ({ x: value.x + delta.x, y: value.y + delta.y }));
    }
  };

  return (
    // The spatial canvas is a custom pan surface, so it owns focus and pointer
    // handling by design (ADR 0003 item 9).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={viewportRef}
      className={styles.viewport}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      aria-label="Spatial task space. Drag the background or use the arrow keys to pan, and Control plus wheel to zoom."
      role="region"
    >
      <div
        className={styles.layer}
        style={{
          width: LAYOUT_WIDTH,
          height: LAYOUT_HEIGHT,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        <div className={styles.clusters} aria-hidden="true">
          {categories.map((category) => {
            const anchor = CLUSTER_ANCHORS[category];
            return (
              <span
                key={category}
                className={styles.clusterHalo}
                style={
                  {
                    left: anchor.x * LAYOUT_WIDTH,
                    top: anchor.y * LAYOUT_HEIGHT,
                    "--halo-color": CATEGORY_ACCENTS[category],
                  } as CSSProperties
                }
              />
            );
          })}
        </div>

        {tasks.map((task) => {
          const position = positions[task.id] ?? { x: LAYOUT_WIDTH / 2, y: LAYOUT_HEIGHT / 2 };
          return (
            <TaskBubble
              key={task.id}
              task={task}
              position={position}
              selected={selectedId === task.id}
              zoom={zoom}
              onOpen={(mode) => onOpen(task, mode)}
              onMove={(next) => onMove(task.id, next)}
              onCommit={(next) => onCommit(task.id, next)}
            />
          );
        })}
      </div>

      <div className={styles.controls} data-canvas-controls role="group" aria-label="Canvas zoom">
        <IconButton label="Zoom out" onClick={() => zoomBy(0.85)}>
          <MinusIcon size={20} />
        </IconButton>
        <IconButton label="Zoom in" onClick={() => zoomBy(1.18)}>
          <PlusIcon size={20} />
        </IconButton>
        <IconButton label="Fit to view" onClick={fit}>
          <MaximizeIcon size={20} />
        </IconButton>
      </div>
    </div>
  );
}
