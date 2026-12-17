import {
  CHECKPOINT_VERSION,
  checkpointWorkflow,
  type SessionCheckpoint,
} from "@/lib/sessionCheckpoint";
import type { Workflow } from "@/lib/workflow";

export const SESSION_STORAGE_KEY = "luma.session.v1";
const CHANGE_SESSION_STORAGE_KEY = "luma.session.change.v1";

// Each page autosaves into its own slot, so working on one never overwrites
// the other. Generate Map keeps the key it always had.
export const sessionStorageKey = (workflow: Workflow): string =>
  workflow === "change" ? CHANGE_SESSION_STORAGE_KEY : SESSION_STORAGE_KEY;

const canUseBrowserStorage = () => typeof window !== "undefined";

export function isValidCheckpoint(value: unknown): value is SessionCheckpoint {
  if (typeof value !== "object" || value === null) return false;
  const cp = value as Record<string, unknown>;
  const owner = cp.owner as Record<string, unknown> | null | undefined;
  const ownerValid = 
    owner === null ||
    (typeof owner === "object" && typeof owner.email === "string");
  return (
    (cp.version === 1 || cp.version === CHECKPOINT_VERSION) &&
    typeof cp.savedAt === "string" &&
    typeof cp.sessionId === "string" &&
    typeof cp.stepKey === "string" &&
    typeof cp.progressPanelIndex === "number" &&
    typeof cp.lastStepWithData === "number" &&
    cp.lastStepWithData >= 1 &&
    cp.lastStepWithData <= 5 &&
    ownerValid
  );
}

export function createSessionStore(workflow: Workflow) {
  const key = sessionStorageKey(workflow);

  const removeEntry = () => {
    try {
      window.localStorage.removeItem(key);
    } catch {
    }
  };

  return {
    async save(checkpoint: SessionCheckpoint): Promise<void> {
      if (!canUseBrowserStorage()) return;
      try {
        window.localStorage.setItem(key, JSON.stringify(checkpoint));
      } catch {
      }
    },

    async load(): Promise<SessionCheckpoint | null> {
      if (!canUseBrowserStorage()) return null;
      try {
        const raw = window.localStorage.getItem(key);
        if (raw === null) return null;
        const parsed: unknown = JSON.parse(raw);
        if (!isValidCheckpoint(parsed)) {
          removeEntry();
          return null;
        }
        // A checkpoint of the other page is never restored here. It is left
        // in place: it is valid work, just not this page's.
        if (checkpointWorkflow(parsed) !== workflow) return null;
        return { ...parsed, version: CHECKPOINT_VERSION };
      } catch {
        removeEntry();
        return null;
      }
    },

    async clear(): Promise<void> {
      if (!canUseBrowserStorage()) return;
      removeEntry();
    },
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;

export const sessionStore = createSessionStore("generate");
