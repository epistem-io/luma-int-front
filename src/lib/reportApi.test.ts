import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchWithAuthMock = vi.fn();
vi.mock("./fetchWithAuth", () => ({
  fetchWithAuth: (...args: unknown[]) => fetchWithAuthMock(...args),
}));

import { requestReport } from "./reportApi";

const jsonResponse = (body: unknown, ok = true, status = 202) =>
  ({ ok, status, json: async () => body }) as Response;

describe("requestReport", () => {
  beforeEach(() => fetchWithAuthMock.mockReset());

  it("POSTs the session and the chosen language to the request endpoint", async () => {
    fetchWithAuthMock.mockResolvedValue(jsonResponse({ email: "u@test" }));
    await requestReport("s1", "en");
    const [url, init] = fetchWithAuthMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/v1\/luma\/report-request$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ session_id: "s1", language: "en" });
  });

  it("returns the address the report will be sent to", async () => {
    fetchWithAuthMock.mockResolvedValue(jsonResponse({ email: "u@test" }));
    expect(await requestReport("s1", "id")).toBe("u@test");
  });

  it("throws the backend's message when the request is refused", async () => {
    fetchWithAuthMock.mockResolvedValue(
      jsonResponse({ error: { message: "Invalid input data" } }, false, 400),
    );
    await expect(requestReport("s1", "id")).rejects.toThrow(
      "Invalid input data",
    );
  });

  it("throws without a message when the answer is not JSON", async () => {
    fetchWithAuthMock.mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError("not json");
      },
    } as unknown as Response);
    const error = await requestReport("s1", "id").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe("");
  });
});
