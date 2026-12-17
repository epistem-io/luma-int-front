// Opening a project that belongs to the other page (Generate Map or
// Identify Change): the page the user is on cannot hold it, so it leaves the
// project's id here and goes to the right page, which picks it up once.
export const PENDING_PROJECT_OPEN_KEY = "luma.pendingProjectOpen.v1";

// A hand-over nobody picked up (the other page never finished loading, or
// the user was logged out there) must not open a project much later.
export const PENDING_PROJECT_OPEN_MAX_AGE_MS = 2 * 60 * 1000;

const read = (now: number): string | null => {
  try {
    const raw = window.sessionStorage.getItem(PENDING_PROJECT_OPEN_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { id, at } = parsed as { id?: unknown; at?: unknown };
    if (typeof id !== "string" || id === "" || typeof at !== "number") {
      return null;
    }
    return now - at <= PENDING_PROJECT_OPEN_MAX_AGE_MS ? id : null;
  } catch {
    return null;
  }
};

const clear = () => {
  try {
    window.sessionStorage.removeItem(PENDING_PROJECT_OPEN_KEY);
  } catch {
    // Storage is unavailable: there is nothing to clear.
  }
};

export const setPendingProjectOpen = (id: string, now = Date.now()): boolean => {
  try {
    window.sessionStorage.setItem(
      PENDING_PROJECT_OPEN_KEY,
      JSON.stringify({ id, at: now }),
    );
    return true;
  } catch {
    return false;
  }
};

export const peekPendingProjectOpen = (now = Date.now()): string | null => {
  const id = read(now);
  if (id === null) clear();
  return id;
};

export const takePendingProjectOpen = (now = Date.now()): string | null => {
  const id = read(now);
  clear();
  return id;
};
