import { beforeEach, describe, expect, it } from "vitest";
import {
  PENDING_PROJECT_OPEN_KEY,
  PENDING_PROJECT_OPEN_MAX_AGE_MS,
  peekPendingProjectOpen,
  setPendingProjectOpen,
  takePendingProjectOpen,
} from "./pendingProjectOpen";

const NOW = 1_800_000_000_000;

describe("pending project open", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("hands a project id to the next page exactly once", () => {
    setPendingProjectOpen("p-1", NOW);

    expect(peekPendingProjectOpen(NOW + 500)).toBe("p-1");
    expect(peekPendingProjectOpen(NOW + 500)).toBe("p-1");
    expect(takePendingProjectOpen(NOW + 500)).toBe("p-1");
    expect(takePendingProjectOpen(NOW + 500)).toBeNull();
    expect(peekPendingProjectOpen(NOW + 500)).toBeNull();
  });

  it("has nothing when no project was handed over", () => {
    expect(peekPendingProjectOpen(NOW)).toBeNull();
    expect(takePendingProjectOpen(NOW)).toBeNull();
  });

  it("forgets a hand-over that was never picked up", () => {
    setPendingProjectOpen("p-1", NOW);
    const late = NOW + PENDING_PROJECT_OPEN_MAX_AGE_MS + 1;

    expect(peekPendingProjectOpen(late)).toBeNull();
    expect(takePendingProjectOpen(late)).toBeNull();
    expect(window.sessionStorage.getItem(PENDING_PROJECT_OPEN_KEY)).toBeNull();
  });

  it("ignores a value it did not write", () => {
    window.sessionStorage.setItem(PENDING_PROJECT_OPEN_KEY, "not json");
    expect(takePendingProjectOpen(NOW)).toBeNull();

    window.sessionStorage.setItem(
      PENDING_PROJECT_OPEN_KEY,
      JSON.stringify({ id: 7, at: NOW }),
    );
    expect(takePendingProjectOpen(NOW)).toBeNull();
  });
});
