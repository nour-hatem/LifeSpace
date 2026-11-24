import {
  forceCollide,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from "d3-force";

import type { Task, TaskCategory } from "../../shared/api/types";
import { bubbleDiameter } from "../tasks/taskPresentation";
import type { BubblePosition } from "./positionStore";

/** Logical space size before pan and zoom (ADR 0003 item 9). */
export const LAYOUT_WIDTH = 2000;
export const LAYOUT_HEIGHT = 1400;

const MARGIN = 56;
const LABEL_SPACE = 26;
const COLLISION_PADDING = 6;

const CATEGORY_ANCHORS: Record<TaskCategory, { x: number; y: number }> = {
  work: { x: 0.24, y: 0.32 },
  education: { x: 0.74, y: 0.28 },
  learning: { x: 0.3, y: 0.74 },
  personal: { x: 0.72, y: 0.74 },
  projects: { x: 0.5, y: 0.5 },
};

const FALLBACK_ANCHOR = { x: 0.5, y: 0.18 };

type LayoutNode = SimulationNodeDatum & {
  id: string;
  radius: number;
  category: TaskCategory | null;
};

/** Small deterministic PRNG so repeated layouts are identical (ADR 0003 item 9). */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function anchorOf(category: TaskCategory | null): { x: number; y: number } {
  return category ? CATEGORY_ANCHORS[category] : FALLBACK_ANCHOR;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

/**
 * Pure, seeded, deterministic layout with collision and gentle category
 * grouping on d3-force (layout only, no DOM) (ADR 0003 item 9). Returns the
 * center of every bubble in logical coordinates.
 */
export function computeLayout(tasks: readonly Task[], seed = 42): Record<string, BubblePosition> {
  const random = mulberry32(seed);
  const nodes: LayoutNode[] = tasks.map((task) => {
    const anchor = anchorOf(task.category);
    const diameter = bubbleDiameter(task.estimate_minutes);
    return {
      id: task.id,
      radius: diameter / 2,
      category: task.category,
      x: anchor.x * LAYOUT_WIDTH + (random() - 0.5) * 260,
      y: anchor.y * LAYOUT_HEIGHT + (random() - 0.5) * 200,
      vx: 0,
      vy: 0,
    };
  });

  const simulation = forceSimulation<LayoutNode>(nodes)
    .randomSource(mulberry32(seed))
    .force(
      "collide",
      forceCollide<LayoutNode>((node) => node.radius + COLLISION_PADDING)
        .strength(1)
        .iterations(2),
    )
    .force("charge", forceManyBody<LayoutNode>().strength(-6))
    .force(
      "x",
      forceX<LayoutNode>((node) => anchorOf(node.category).x * LAYOUT_WIDTH).strength(0.045),
    )
    .force(
      "y",
      forceY<LayoutNode>((node) => anchorOf(node.category).y * LAYOUT_HEIGHT).strength(0.045),
    )
    .stop();

  for (let tick = 0; tick < 300; tick += 1) {
    simulation.tick();
  }

  const positions: Record<string, BubblePosition> = {};
  for (const node of nodes) {
    positions[node.id] = {
      x: Math.round(
        clamp(
          node.x ?? LAYOUT_WIDTH / 2,
          MARGIN + node.radius,
          LAYOUT_WIDTH - MARGIN - node.radius,
        ),
      ),
      y: Math.round(
        clamp(
          node.y ?? LAYOUT_HEIGHT / 2,
          MARGIN + node.radius,
          LAYOUT_HEIGHT - MARGIN - node.radius - LABEL_SPACE,
        ),
      ),
    };
  }
  return positions;
}
