import { beforeEach, describe, expect, it } from "vitest";
import { PANEL_COMPONENT_KEY } from "@/constants";
import { CHECKPOINT_VERSION, type SessionCheckpoint } from "./sessionCheckpoint";
import {
  createSessionStore,
  SESSION_STORAGE_KEY,
  sessionStorageKey,
  sessionStore,
} from "./sessionStore";

const cp: SessionCheckpoint = {
  version: CHECKPOINT_VERSION,
  savedAt: "2026-12-17T00:00:00.000Z",
  owner: { email: "user@mail.com" },
  sessionId: "s1",
  lastStepWithData: 1,
  stepKey: PANEL_COMPONENT_KEY.BASIC_INFORMATION,
  progressPanelIndex: 0,
};

describe("sessionStore", () => {
  beforeEach(() => window.localStorage.clear());

  it("keeps Generate Map on the existing key", () => {
    expect(sessionStorageKey("generate")).toBe("luma.session.v1");
    expect(SESSION_STORAGE_KEY).toBe("luma.session.v1");
    expect(sessionStorageKey("change")).toBe("luma.session.change.v1");
  });

  it("stores each workflow in its own slot", async () => {
    await createSessionStore("change").save({ ...cp, workflow: "change" });
    expect(await createSessionStore("generate").load()).toBeNull();
    expect((await createSessionStore("change").load())?.sessionId).toBe(
      cp.sessionId,
    );
  });

  it("refuses a checkpoint of the other workflow and leaves it in place", async () => {
    window.localStorage.setItem(
      "luma.session.v1",
      JSON.stringify({ ...cp, workflow: "change" }),
    );
    expect(await createSessionStore("generate").load()).toBeNull();
    expect(window.localStorage.getItem("luma.session.v1")).not.toBeNull();

    window.localStorage.setItem("luma.session.change.v1", JSON.stringify(cp));
    expect(await createSessionStore("change").load()).toBeNull();
    expect(
      window.localStorage.getItem("luma.session.change.v1"),
    ).not.toBeNull();
  });

  it("loads a checkpoint without a workflow as Generate Map", async () => {
    window.localStorage.setItem("luma.session.v1", JSON.stringify(cp));
    expect(await createSessionStore("generate").load()).not.toBeNull();
  });

  it("keeps the existing export on the Generate Map slot", async () => {
    await sessionStore.save(cp);
    expect(window.localStorage.getItem("luma.session.v1")).not.toBeNull();
    await sessionStore.clear();
    expect(window.localStorage.getItem("luma.session.v1")).toBeNull();
  });

  it("still drops a corrupt entry", async () => {
    window.localStorage.setItem("luma.session.change.v1", "{not json");
    expect(await createSessionStore("change").load()).toBeNull();
    expect(window.localStorage.getItem("luma.session.change.v1")).toBeNull();
  });
});
