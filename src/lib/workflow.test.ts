import { describe, expect, it } from "vitest";
import {
  IDENTIFY_CHANGE_PATH,
  workflowFromPathname,
  workflowPath,
} from "./workflow";

describe("workflow", () => {
  it("maps paths to workflows", () => {
    expect(workflowFromPathname("/")).toBe("generate");
    expect(workflowFromPathname("")).toBe("generate");
    expect(workflowFromPathname("/identify-change")).toBe("change");
    expect(workflowFromPathname("/identify-change/")).toBe("change");
    expect(workflowFromPathname("/identify-changes")).toBe("generate");
  });

  it("round-trips", () => {
    expect(workflowFromPathname(workflowPath("change"))).toBe("change");
    expect(workflowPath("generate")).toBe("/");
    expect(workflowPath("change")).toBe(IDENTIFY_CHANGE_PATH);
  });
});
