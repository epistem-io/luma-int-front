import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LUC_UPDATE_URL,
  TRAINING_DATA_SEPARABILITY_URL,
  TRAINING_DATA_UPDATE_URL,
} from "@/constants";
import type { Marker } from "@/types/marker";
import {
  clearSamples,
  fetchMapSampleQuality,
  storeSamples,
} from "./changeSamplesApi";

const marker = (id: string, classId: number): Marker => ({
  id,
  class_id: classId,
  class_color: "#000000",
  name: id,
  coordinates: [0, 0],
});

const classes: LUCClass[] = [
  { class_id: 1, class_name: "Forest", class_color: "#111111" },
];

const ok = (body: unknown = {}) =>
  new Response(JSON.stringify(body), { status: 200 });

const mockFetch = (...responses: Response[]) => {
  const fetchMock = vi.fn();
  responses.forEach((response) => fetchMock.mockResolvedValueOnce(response));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const sent = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.map(([url, init]) => ({
    url: String(url),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  }));

afterEach(() => vi.unstubAllGlobals());

describe("storeSamples", () => {
  it("says which map the samples are for", async () => {
    const fetchMock = mockFetch(ok());

    await storeSamples({ sessionId: "s1", samples: { 2: [marker("a", 1)] } });

    const calls = sent(fetchMock);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(TRAINING_DATA_UPDATE_URL);
    expect(calls[0].body.session_id).toBe("s1");
    expect(calls[0].body.map_index).toBe(2);
    expect(calls[0].body.training_data).toHaveLength(1);
    expect(calls[0].body.training_data[0].class_id).toBe(1);
  });

  it("sends the classes first, then Map 1, then Map 2", async () => {
    const fetchMock = mockFetch(ok(), ok(), ok());

    await storeSamples({
      sessionId: "s1",
      classesToSync: classes,
      samples: { 2: [marker("b", 1)], 1: [marker("a", 1)] },
    });

    const calls = sent(fetchMock);
    expect(calls.map((call) => call.url)).toEqual([
      LUC_UPDATE_URL,
      TRAINING_DATA_UPDATE_URL,
      TRAINING_DATA_UPDATE_URL,
    ]);
    expect(calls[0].body.classes).toEqual([
      { id: 1, class: "Forest", color: "#111111" },
    ]);
    expect(calls[1].body.map_index).toBe(1);
    expect(calls[2].body.map_index).toBe(2);
  });

  it("skips a map with no points: the server rejects an empty list", async () => {
    const fetchMock = mockFetch(ok());

    await storeSamples({
      sessionId: "s1",
      samples: { 1: [], 2: [marker("b", 1)] },
    });

    expect(sent(fetchMock).map((call) => call.body.map_index)).toEqual([2]);
  });

  it("stops at the first failure with the server's message", async () => {
    const fetchMock = mockFetch(
      new Response(JSON.stringify({ error: { message: "class_id not found" } }), {
        status: 400,
      }),
    );

    await expect(
      storeSamples({
        sessionId: "s1",
        samples: { 1: [marker("a", 9)], 2: [marker("b", 1)] },
      }),
    ).rejects.toThrow("class_id not found");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("clearSamples", () => {
  it("deletes only the given map's samples", async () => {
    const fetchMock = mockFetch(ok());

    await clearSamples("s1", 2);

    const [url, init] = fetchMock.mock.calls[0];
    const [path, query] = String(url).split("?");
    const params = new URLSearchParams(query);
    expect(init.method).toBe("DELETE");
    expect(path).toBe(TRAINING_DATA_UPDATE_URL);
    expect(params.get("session_id")).toBe("s1");
    expect(params.get("map_index")).toBe("2");
  });
});

describe("fetchMapSampleQuality", () => {
  it("asks for one map and returns its result", async () => {
    const result = { mean_td: 1.8, overall: "good" };
    const fetchMock = mockFetch(ok({ sample_quality: result }));

    await expect(fetchMapSampleQuality("s1", 2)).resolves.toEqual(result);

    // The API base is not an absolute URL under test, so split by hand.
    const [path, query] = String(fetchMock.mock.calls[0][0]).split("?");
    const params = new URLSearchParams(query);
    expect(path).toBe(TRAINING_DATA_SEPARABILITY_URL);
    expect(params.get("session_id")).toBe("s1");
    expect(params.get("map_index")).toBe("2");
  });

  it("treats an empty result as a failed check", async () => {
    mockFetch(ok({ sample_quality: null }));
    await expect(fetchMapSampleQuality("s1", 1)).rejects.toThrow(
      "no result for these samples",
    );
  });

  it("passes on the server's error message", async () => {
    mockFetch(
      new Response(JSON.stringify({ error: { message: "step-1 not found" } }), {
        status: 400,
      }),
    );
    await expect(fetchMapSampleQuality("s1", 1)).rejects.toThrow(
      "step-1 not found",
    );
  });
});
