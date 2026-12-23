// The wizard a page runs. Generate Map lives at "/", Identify Change at
// "/identify-change"; each has its own wizard state and autosave slot.
export type Workflow = "generate" | "change";

// Identify Change compares two maps of the same area: 1 = the earlier
// period, 2 = the later one.
export type MapIndex = 1 | 2;

export const IDENTIFY_CHANGE_PATH = "/identify-change";

// `pathname` is the path without the locale prefix (next-intl's usePathname).
export const workflowFromPathname = (pathname: string): Workflow => {
  const path = pathname.replace(/\/+$/, "");
  return path === IDENTIFY_CHANGE_PATH ? "change" : "generate";
};

export const workflowPath = (workflow: Workflow): "/" | "/identify-change" =>
  workflow === "change" ? IDENTIFY_CHANGE_PATH : "/";

// Identify Change is built up to step 3 (samples, one set per map): step 4
// still works on one map, so that page stops there for now.
export const CHANGE_LAST_STEP = 3;

/** Whether a page offers a wizard step (1 = basic info … 4 = parameters). */
export const isStepAvailable = (workflow: Workflow, step: number): boolean =>
  workflow !== "change" || step <= CHANGE_LAST_STEP;
