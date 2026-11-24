import { describe, expect, it } from "vitest";

import { PRIORITY_LABELS, STATUS_LABELS, bubbleDiameter, legalActions } from "./taskPresentation";

describe("bubbleDiameter", () => {
  it.each([
    [15, 48],
    [60, 93],
    [120, 115],
    [480, 160],
  ])("maps %i minutes to %i px", (minutes, expected) => {
    expect(bubbleDiameter(minutes)).toBe(expected);
  });

  it("uses 72 px and no invented estimate when there is no estimate", () => {
    expect(bubbleDiameter(null)).toBe(72);
    expect(bubbleDiameter(0)).toBe(72);
    expect(bubbleDiameter(-30)).toBe(72);
    expect(bubbleDiameter(Number.NaN)).toBe(72);
  });

  it("clamps outside the 15 to 480 minute range", () => {
    expect(bubbleDiameter(1)).toBe(48);
    expect(bubbleDiameter(10_000)).toBe(160);
  });
});

describe("legalActions", () => {
  it("offers only the legal lifecycle actions per status", () => {
    expect(legalActions("inbox")).toEqual(["edit", "plan", "start", "cancel", "delete"]);
    expect(legalActions("planned")).toEqual(["edit", "start", "complete", "cancel", "delete"]);
    expect(legalActions("in_progress")).toEqual(["edit", "plan", "complete", "cancel", "delete"]);
    expect(legalActions("completed")).toEqual(["edit", "reopen", "delete"]);
    expect(legalActions("canceled")).toEqual(["edit", "reopen", "delete"]);
  });
});

describe("labels", () => {
  it("labels every status in words", () => {
    expect(STATUS_LABELS).toEqual({
      inbox: "Inbox",
      planned: "Planned",
      in_progress: "In progress",
      completed: "Completed",
      canceled: "Canceled",
    });
  });

  it("labels every priority in words", () => {
    expect(PRIORITY_LABELS).toEqual({
      critical: "Critical",
      high: "High",
      medium: "Medium",
      low: "Low",
    });
  });
});
