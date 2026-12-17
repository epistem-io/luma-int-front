import { describe, expect, it } from "vitest";
import { CHANGE_LAST_STEP, isStepAvailable } from "./workflow";

describe("steps each page offers", () => {
  it("Generate Map offers every step", () => {
    for (const step of [1, 2, 3, 4]) {
      expect(isStepAvailable("generate", step)).toBe(true);
    }
  });

  it("Identify Change stops after the classes step", () => {
    expect(CHANGE_LAST_STEP).toBe(2);
    expect(isStepAvailable("change", 1)).toBe(true);
    expect(isStepAvailable("change", 2)).toBe(true);
    expect(isStepAvailable("change", 3)).toBe(false);
    expect(isStepAvailable("change", 4)).toBe(false);
  });
});
