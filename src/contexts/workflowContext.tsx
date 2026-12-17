"use client";

import { createContext, Fragment, type ReactNode, useContext } from "react";
import { usePathname } from "@/i18n/navigation";
import { type Workflow, workflowFromPathname } from "@/lib/workflow";

const WorkflowContext = createContext<Workflow>("generate");

/** The wizard the current page runs: Generate Map or Identify Change. */
export const useWorkflow = (): Workflow => useContext(WorkflowContext);

// Everything inside is re-created when the page changes (the key), so each
// page starts from its own empty wizard state, exactly as after a reload.
// Saved work comes back through that page's own autosave slot.
export const WorkflowBoundary = ({ children }: { children: ReactNode }) => {
  const workflow = workflowFromPathname(usePathname());

  return (
    <WorkflowContext.Provider value={workflow}>
      <Fragment key={workflow}>{children}</Fragment>
    </WorkflowContext.Provider>
  );
};
