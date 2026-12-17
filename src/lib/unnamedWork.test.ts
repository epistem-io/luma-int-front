import { beforeEach, describe, expect, it } from "vitest";
import { PANEL_COMPONENT_KEY } from "@/constants";
import { createActiveProjectStore } from "./activeProjectStore";
import { CHECKPOINT_VERSION, type SessionCheckpoint } from "./sessionCheckpoint";
import { createSessionStore } from "./sessionStore";
import { hasUnnamedWork } from "./unnamedWork";

const user = { email: "user@mail.com" };

const cp: SessionCheckpoint = {
  version: CHECKPOINT_VERSION,
  savedAt: "2026-12-18T00:00:00.000Z",
  owner: { email: "user@mail.com" },
  workflow: "change",
  sessionId: "s1",
  lastStepWithData: 1,
  stepKey: PANEL_COMPONENT_KEY.BASIC_INFORMATION,
  progressPanelIndex: 0,
};

// Opening a project on the other page replaces what that page autosaved.
// Work that is not a named project exists nowhere else, so the user is
// warned first.
describe("unnamed work on a page", () => {
  beforeEach(() => window.localStorage.clear());

  it("is there when the page autosaved work that is not a project", async () => {
    await createSessionStore("change").save(cp);
    expect(await hasUnnamedWork("change", user)).toBe(true);
  });

  it("is not there when the page has nothing saved", async () => {
    expect(await hasUnnamedWork("change", user)).toBe(false);
  });

  it("is not there when the autosaved work belongs to a named project", async () => {
    await createSessionStore("change").save(cp);
    createActiveProjectStore("change").save({
      id: "p",
      name: "Project",
      sessionId: cp.sessionId,
    });
    expect(await hasUnnamedWork("change", user)).toBe(false);
  });

  it("is there when the page's project link is for other work", async () => {
    await createSessionStore("change").save(cp);
    createActiveProjectStore("change").save({
      id: "p",
      name: "Project",
      sessionId: "another-session",
    });
    expect(await hasUnnamedWork("change", user)).toBe(true);
  });

  it("looks only at the page asked about", async () => {
    await createSessionStore("change").save(cp);
    expect(await hasUnnamedWork("generate", user)).toBe(false);
  });

  it("counts work saved before logging in", async () => {
    await createSessionStore("change").save({ ...cp, owner: null });
    expect(await hasUnnamedWork("change", user)).toBe(true);
  });

  it("ignores work of another account", async () => {
    await createSessionStore("change").save(cp);
    expect(await hasUnnamedWork("change", { email: "other@mail.com" })).toBe(
      false,
    );
  });
});
