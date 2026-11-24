/** A bubble position in layout coordinates; presentation only (ADR 0003 item 1). */
export type BubblePosition = {
  x: number;
  y: number;
};

/** Storage key for saved bubble positions (ADR 0003 item 1). */
export const POSITION_STORAGE_KEY = "lifespace.positions.v1";

/** The storage port behind bubble positions (ADR 0003 item 1). */
export type PositionStore = {
  readonly persistent: boolean;
  load(knownTaskIds?: ReadonlySet<string>): Record<string, BubblePosition>;
  save(taskId: string, position: BubblePosition): void;
  remove(taskId: string): void;
  clear(): void;
};

type StoredPayload = {
  version: 1;
  positions: Record<string, BubblePosition>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toPosition(value: unknown): BubblePosition | null {
  if (!isRecord(value)) {
    return null;
  }
  const { x, y } = value;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return null;
  }
  return { x, y };
}

/**
 * Parses the stored payload. Invalid JSON, a wrong version, or non finite
 * coordinates are treated as empty and never throw (ADR 0003 item 1).
 */
export function parsePositions(raw: string | null): Record<string, BubblePosition> {
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.positions)) {
      return {};
    }
    const positions: Record<string, BubblePosition> = {};
    for (const [taskId, value] of Object.entries(parsed.positions)) {
      const position = toPosition(value);
      if (!position) {
        return {};
      }
      positions[taskId] = position;
    }
    return positions;
  } catch {
    return {};
  }
}

function serialize(positions: Record<string, BubblePosition>): string {
  const payload: StoredPayload = { version: 1, positions };
  return JSON.stringify(payload);
}

function createMemoryPositionStore(): PositionStore {
  let positions: Record<string, BubblePosition> = {};
  return {
    persistent: false,
    load(knownTaskIds) {
      if (knownTaskIds) {
        for (const taskId of Object.keys(positions)) {
          if (!knownTaskIds.has(taskId)) {
            delete positions[taskId];
          }
        }
      }
      return { ...positions };
    },
    save(taskId, position) {
      positions[taskId] = position;
    },
    remove(taskId) {
      delete positions[taskId];
    },
    clear() {
      positions = {};
    },
  };
}

function createLocalStoragePositionStore(storage: Storage): PositionStore {
  let persistent = true;
  let cache: Record<string, BubblePosition> | null = null;

  function read(): Record<string, BubblePosition> {
    if (cache === null) {
      try {
        cache = parsePositions(storage.getItem(POSITION_STORAGE_KEY));
      } catch {
        cache = {};
        persistent = false;
      }
    }
    return cache;
  }

  function write(): void {
    try {
      storage.setItem(POSITION_STORAGE_KEY, serialize(read()));
    } catch {
      // Quota or a disabled storage: keep the in-memory mirror for this session
      // and let the UI show the non blocking notice (ADR 0003 item 1).
      persistent = false;
    }
  }

  return {
    get persistent() {
      return persistent;
    },
    load(knownTaskIds) {
      const positions = read();
      if (knownTaskIds) {
        let pruned = false;
        for (const taskId of Object.keys(positions)) {
          if (!knownTaskIds.has(taskId)) {
            delete positions[taskId];
            pruned = true;
          }
        }
        if (pruned) {
          write();
        }
      }
      return { ...positions };
    },
    save(taskId, position) {
      read()[taskId] = position;
      write();
    },
    remove(taskId) {
      delete read()[taskId];
      write();
    },
    clear() {
      cache = {};
      write();
    },
  };
}

function defaultStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return null;
    }
    const probe = "lifespace.positions.probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Creates the position store. When localStorage is missing, disabled, or at
 * quota an in-memory store is used and `persistent` is false so the UI can
 * show a small non blocking notice (ADR 0003 item 1).
 */
export function createPositionStore(storage: Storage | null = defaultStorage()): PositionStore {
  if (!storage) {
    return createMemoryPositionStore();
  }
  try {
    return createLocalStoragePositionStore(storage);
  } catch {
    return createMemoryPositionStore();
  }
}
