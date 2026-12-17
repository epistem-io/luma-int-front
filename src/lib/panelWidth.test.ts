import { describe, expect, it } from "vitest";
import { panelWidthClass } from "./panelWidth";

describe("panelWidthClass", () => {
  it("keeps Generate Map's widths", () => {
    expect(panelWidthClass("generate", 0)).toBe("w-120 min-[1921px]:w-150");
    expect(panelWidthClass("generate", 3)).toBe("w-120 min-[1921px]:w-150");
    expect(panelWidthClass("generate", 4)).toBe("w-150");
    expect(panelWidthClass("generate", 5)).toBe("w-150");
  });

  it("uses the wide panel on Identify Change", () => {
    expect(panelWidthClass("change", 0)).toBe("w-150 min-[1920px]:w-175");
    expect(panelWidthClass("change", 1)).toBe("w-150 min-[1920px]:w-175");
  });
});
