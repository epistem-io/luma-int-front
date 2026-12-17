import type { Workflow } from "./workflow";

// Width of the two stacked wizard panels (progress + interactive).
//
// Generate Map: on 1080p-and-smaller screens the panel slims to w-120 for
// steps 1-4; step 5 and anything wider than 1920px keep the full w-150.
// (Step 5 runs with index 5 — the map-generation flow skips 4.)
//
// Identify Change: step 1 shows two maps side by side, so the panel is
// 700px from 1920px up and 600px below.
export const panelWidthClass = (
  workflow: Workflow,
  progressPanelIndex: number,
): string => {
  if (workflow === "change") return "w-150 min-[1920px]:w-175";
  return progressPanelIndex >= 4 ? "w-150" : "w-120 min-[1921px]:w-150";
};
