import type { Workflow } from "@/lib/workflow";

export const ACTIVE_PROJECT_STORAGE_KEY = "luma.activeProject.v1";
const CHANGE_ACTIVE_PROJECT_STORAGE_KEY = "luma.activeProject.change.v1";

// One slot per page, next to that page's checkpoint slot. Generate Map keeps
// the key it always had.
export const activeProjectStorageKey = (workflow: Workflow): string =>
  workflow === "change"
    ? CHANGE_ACTIVE_PROJECT_STORAGE_KEY
    : ACTIVE_PROJECT_STORAGE_KEY;

export interface ActiveProject {
  id: string;
  name: string;
  // The backend session this project owns. A checkpoint is only ever synced
  // to the project whose sessionId matches its own.
  sessionId: string;
}

const canUseBrowserStorage = () => typeof window !== "undefined";

function isValidActiveProject(value: unknown): value is ActiveProject {
  if (typeof value !== "object" || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    typeof p.sessionId === "string"
  );
}

// Remembers which named project the localStorage checkpoint belongs to, so a
// reload + resume re-attaches auto-sync instead of orphaning the project.
export function createActiveProjectStore(workflow: Workflow) {
  const key = activeProjectStorageKey(workflow);

  const removeEntry = () => {
    try {
      window.localStorage.removeItem(key);
    } catch {
    }
  };

  return {
    save(project: ActiveProject): void {
      if (!canUseBrowserStorage()) return;
      try {
        window.localStorage.setItem(key, JSON.stringify(project));
      } catch {
      }
    },

    loadFor(sessionId: string): ActiveProject | null {
      if (!canUseBrowserStorage() || sessionId === "") return null;
      try {
        const raw = window.localStorage.getItem(key);
        if (raw === null) return null;
        const parsed: unknown = JSON.parse(raw);
        if (!isValidActiveProject(parsed)) {
          removeEntry();
          return null;
        }
        return parsed.sessionId === sessionId ? parsed : null;
      } catch {
        removeEntry();
        return null;
      }
    },

    clear(): void {
      if (!canUseBrowserStorage()) return;
      removeEntry();
    },
  };
}

export type ActiveProjectStore = ReturnType<typeof createActiveProjectStore>;

export const activeProjectStore = createActiveProjectStore("generate");
