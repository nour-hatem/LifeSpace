import { describe, expect, it } from "vitest";

import type { Task, TaskCategory } from "../../shared/api/types";
import { makeTask } from "../../test/fixtures";
import { bubbleDiameter } from "../tasks/taskPresentation";

import { LAYOUT_HEIGHT, LAYOUT_WIDTH, computeLayout } from "./layout";

const CATEGORIES: TaskCategory[] = ["work", "education", "learning", "personal", "projects"];

function layoutTasks(): Task[] {
  return Array.from({ length: 20 }, (_, index) =>
    makeTask({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      title: `Task ${index}`,
      category: CATEGORIES[index % CATEGORIES.length] ?? null,
      estimate_minutes: index % 4 === 0 ? null : 15 + index * 24,
    }),
  );
}

describe("computeLayout", () => {
  it("is deterministic for the same input and seed", () => {
    const tasks = layoutTasks();
    const first = computeLayout(tasks, 42);
    const second = computeLayout(tasks, 42);
    expect(second).toEqual(first);
  });

  it("keeps bubbles inside the logical canvas and non-overlapping", () => {
    const tasks = layoutTasks();
    const positions = computeLayout(tasks, 7);

    for (const task of tasks) {
      const position = positions[task.id];
      expect(position).toBeDefined();
      if (!position) {
        continue;
      }
      const radius = bubbleDiameter(task.estimate_minutes) / 2;
      expect(position.x).toBeGreaterThanOrEqual(radius);
      expect(position.x).toBeLessThanOrEqual(LAYOUT_WIDTH - radius);
      expect(position.y).toBeGreaterThanOrEqual(radius);
      expect(position.y).toBeLessThanOrEqual(LAYOUT_HEIGHT - radius);
    }

    for (let left = 0; left < tasks.length; left += 1) {
      for (let right = left + 1; right < tasks.length; right += 1) {
        const first = tasks[left];
        const second = tasks[right];
        if (!first || !second) {
          continue;
        }
        const a = positions[first.id];
        const b = positions[second.id];
        if (!a || !b) {
          continue;
        }
        const minimum =
          bubbleDiameter(first.estimate_minutes) / 2 +
          bubbleDiameter(second.estimate_minutes) / 2 +
          6;
        // Positions are rounded to whole logical pixels.
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(minimum - 1.5);
      }
    }
  });

  it("changes when the seed changes", () => {
    const tasks = layoutTasks();
    expect(computeLayout(tasks, 1)).not.toEqual(computeLayout(tasks, 2));
  });

  it("returns an empty record for no tasks", () => {
    expect(computeLayout([], 42)).toEqual({});
  });
});
