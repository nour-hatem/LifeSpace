import { describe, expect, it } from "vitest";

import { POSITION_STORAGE_KEY, createPositionStore, parsePositions } from "./positionStore";

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map(Object.entries(initial));
  return {
    get length() {
      return values.size;
    },
    clear() {
      values.clear();
    },
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    key(index: number) {
      return [...values.keys()][index] ?? null;
    },
    removeItem(key: string) {
      values.delete(key);
    },
    setItem(key: string, value: string) {
      values.set(key, value);
    },
  };
}

describe("parsePositions", () => {
  it("parses a valid payload", () => {
    const raw = JSON.stringify({
      version: 1,
      positions: { a: { x: 10, y: 20 } },
    });
    expect(parsePositions(raw)).toEqual({ a: { x: 10, y: 20 } });
  });

  it("treats invalid JSON as empty and never throws", () => {
    expect(parsePositions("{not json")).toEqual({});
  });

  it("treats a wrong version as empty", () => {
    expect(parsePositions(JSON.stringify({ version: 2, positions: {} }))).toEqual({});
  });

  it("treats non-finite coordinates as an empty store", () => {
    expect(
      parsePositions('{"version":1,"positions":{"a":{"x":1e999,"y":0},"b":{"x":1,"y":2}}}'),
    ).toEqual({});
  });
});

describe("position store", () => {
  it("round trips positions and prunes unknown task ids", () => {
    const storage = memoryStorage();
    const store = createPositionStore(storage);

    store.save("a", { x: 1, y: 2 });
    store.save("b", { x: 3, y: 4 });
    expect(store.load()).toEqual({ a: { x: 1, y: 2 }, b: { x: 3, y: 4 } });

    expect(store.load(new Set(["a"]))).toEqual({ a: { x: 1, y: 2 } });
    expect(parsePositions(storage.getItem(POSITION_STORAGE_KEY))).toEqual({
      a: { x: 1, y: 2 },
    });

    store.remove("a");
    expect(store.load()).toEqual({});
    store.save("c", { x: 5, y: 6 });
    store.clear();
    expect(store.load()).toEqual({});
  });

  it("keeps working in memory when storage quota fails", () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    };
    const store = createPositionStore(storage);

    expect(() => store.save("a", { x: 7, y: 8 })).not.toThrow();
    expect(store.persistent).toBe(false);
    expect(store.load()).toEqual({ a: { x: 7, y: 8 } });
  });

  it("falls back to memory when storage is unavailable", () => {
    const store = createPositionStore(null);
    expect(store.persistent).toBe(false);
    store.save("a", { x: 1, y: 1 });
    expect(store.load()).toEqual({ a: { x: 1, y: 1 } });
  });
});
