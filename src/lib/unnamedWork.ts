import { createActiveProjectStore } from "./activeProjectStore";
import { isCheckpointOwner } from "./sessionCheckpoint";
import { createSessionStore } from "./sessionStore";
import type { Workflow } from "./workflow";

/**
 * Whether a page (Generate Map or Identify Change) holds autosaved work that
 * is not a named project. Such work exists only in that page's autosave slot,
 * so opening a project there would replace it for good.
 *
 * Work saved before logging in counts; another account's does not.
 */
export const hasUnnamedWork = async (
  workflow: Workflow,
  user: { email: string } | null | undefined,
): Promise<boolean> => {
  const checkpoint = await createSessionStore(workflow).load();
  if (checkpoint === null) return false;
  if (checkpoint.owner !== null && !isCheckpointOwner(checkpoint, user)) {
    return false;
  }
  return (
    createActiveProjectStore(workflow).loadFor(checkpoint.sessionId) === null
  );
};
