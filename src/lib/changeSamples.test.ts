import { describe, expect, it } from "vitest";
import { fromLonLat } from "ol/proj";
import type { Marker } from "@/types/marker";
import {
  areBothMapsSampled,
  changeSampleWork,
  classPointRows,
  currentQuality,
  emptySampleSet,
  emptySampleSets,
  hasUnsavedSamples,
  isMapSampled,
  mapScoreView,
  mapsAwaitingScore,
  nextMapToSample,
  sameMarkers,
  sampledClassCount,
  sampleSaveBlocker,
  sampleSetSummary,
  type SampleSet,
  savedSamples,
  setsWithEditor,
  storedSampleSet,
  trainingDataPayload,
  withScoreOutcome,
} from "./changeSamples";

const marker = (
  id: string,
  classId: number,
  source?: "oss",
  coordinates: [number, number] = [0, 0],
): Marker => ({
  id,
  class_id: classId,
  class_color: "#000000",
  name: `Point ${id}`,
  coordinates,
  source,
});

const file = (name: string): FileTrainingObject => ({
  file: new File([], name),
  filename: name,
  filesize: 10,
  training_data: [],
});

const quality = { mean_td: 1.9, overall: "good" } as SampleQualityResult;

const saved = (markers: Marker[], extra: Partial<SampleSet> = {}): SampleSet => ({
  ...emptySampleSet(),
  markers,
  isSaved: true,
  ...extra,
});

describe("which maps are done", () => {
  it("a map is done once its samples are stored", () => {
    expect(isMapSampled(emptySampleSet())).toBe(false);
    expect(
      isMapSampled({ ...emptySampleSet(), markers: [marker("a", 1)] }),
    ).toBe(false);
    expect(isMapSampled(saved([]))).toBe(false);
    expect(isMapSampled(saved([marker("a", 1)]))).toBe(true);
  });

  it("points the user at the first map without stored samples", () => {
    const sets = emptySampleSets();
    expect(nextMapToSample(sets)).toBe(1);
    expect(areBothMapsSampled(sets)).toBe(false);

    sets[1] = saved([marker("a", 1)]);
    expect(nextMapToSample(sets)).toBe(2);
    expect(areBothMapsSampled(sets)).toBe(false);

    sets[2] = saved([marker("b", 1)]);
    expect(nextMapToSample(sets)).toBeNull();
    expect(areBothMapsSampled(sets)).toBe(true);
  });

  it("Map 2 done first still leaves Map 1 to do", () => {
    const sets = emptySampleSets();
    sets[2] = saved([marker("b", 1)]);
    expect(nextMapToSample(sets)).toBe(1);
  });
});

describe("storing a map's samples", () => {
  it("needs at least one point and a class on every point", () => {
    expect(sampleSaveBlocker([])).toBe("empty");
    expect(sampleSaveBlocker([marker("a", 1), marker("b", -1)])).toBe(
      "unclassified",
    );
    expect(sampleSaveBlocker([marker("a", 1)])).toBe("");
  });

  it("sends the points as lon/lat", () => {
    const [lon, lat] = [106.8, -6.2];
    const payload = trainingDataPayload([
      marker("a", 3, undefined, fromLonLat([lon, lat]) as [number, number]),
    ]);
    expect(payload).toHaveLength(1);
    expect(payload[0].class_id).toBe(3);
    expect(payload[0].geometry.type).toBe("Point");
    expect(payload[0].geometry.coordinates[0]).toBeCloseTo(lon, 6);
    expect(payload[0].geometry.coordinates[1]).toBeCloseTo(lat, 6);
  });

  it("keeps the score only when the points did not change", () => {
    const before = saved([marker("a", 1), marker("b", 2)], {
      quality,
      qualityComposite: { satelliteSource: "L8_SR", maximumCloudCover: 30 },
    });

    const same = storedSampleSet(before, {
      markers: [marker("b", 2), marker("a", 1)],
      uploadedFiles: [],
      activeTab: "oss",
    });
    expect(same.isSaved).toBe(true);
    expect(same.quality).toBe(quality);
    expect(same.activeTab).toBe("oss");

    const changed = storedSampleSet(before, {
      markers: [marker("a", 1), marker("b", 3)],
      uploadedFiles: [],
      activeTab: "oss",
    });
    expect(changed.isSaved).toBe(true);
    expect(changed.quality).toBeNull();
    expect(changed.qualityComposite).toBeNull();
  });
});

describe("what the server should hold", () => {
  it("lists only the maps with stored samples", () => {
    const sets = emptySampleSets();
    expect(savedSamples(sets)).toEqual({});

    sets[1] = { ...emptySampleSet(), markers: [marker("a", 1)] };
    sets[2] = saved([marker("b", 2)]);
    expect(savedSamples(sets)).toEqual({ 2: [marker("b", 2)] });
  });
});

describe("what changed in the editor", () => {
  it("compares points by id, class and place, in any order", () => {
    const a = [marker("a", 1), marker("b", 2)];
    expect(sameMarkers(a, [marker("b", 2), marker("a", 1)])).toBe(true);
    expect(sameMarkers(a, [marker("a", 1)])).toBe(false);
    expect(sameMarkers(a, [marker("a", 1), marker("b", 3)])).toBe(false);
    expect(sameMarkers(a, [marker("a", 1), marker("c", 2)])).toBe(false);
    expect(
      sameMarkers(a, [marker("a", 1), marker("b", 2, undefined, [5, 5])]),
    ).toBe(false);
    expect(sameMarkers([], [])).toBe(true);
  });

  it("an untouched map has nothing unsaved", () => {
    expect(hasUnsavedSamples(emptySampleSet(), [])).toBe(false);
    expect(hasUnsavedSamples(emptySampleSet(), [marker("a", 1)])).toBe(true);

    const stored = saved([marker("a", 1)]);
    expect(hasUnsavedSamples(stored, [marker("a", 1)])).toBe(false);
    expect(hasUnsavedSamples(stored, [])).toBe(true);
    expect(hasUnsavedSamples(stored, [marker("a", 2)])).toBe(true);
  });

  it("autosave records the map being edited as not saved", () => {
    const sets = emptySampleSets();
    sets[1] = saved([marker("a", 1)], { quality });
    const editor = {
      markers: [marker("a", 1), marker("x", 2, "oss")],
      uploadedFiles: [],
      activeTab: "oss" as const,
    };

    expect(setsWithEditor(sets, null, editor)).toBe(sets);

    const editing = setsWithEditor(sets, 1, editor);
    expect(editing[1].markers).toHaveLength(2);
    expect(editing[1].isSaved).toBe(false);
    expect(editing[1].quality).toBeNull();
    expect(editing[2]).toBe(sets[2]);

    // Opened but not changed: the stored set stays as it is.
    expect(
      setsWithEditor(sets, 1, { ...editor, markers: [marker("a", 1)] }),
    ).toBe(sets);
  });
});

describe("the score runs by itself", () => {
  const l8 = { satelliteSource: "L8_SR", maximumCloudCover: 30 };
  const l9 = { satelliteSource: "L9_SR", maximumCloudCover: 30 };
  const composites = { 1: l8, 2: l9 };
  const twoClasses = () => [marker("a", 1), marker("b", 2)];

  it("picks the stored maps that have two classes and no result", () => {
    const sets = emptySampleSets();
    expect(mapsAwaitingScore(sets, composites, [])).toEqual([]);

    // Not stored yet: nothing on the server to analyse.
    sets[1] = { ...emptySampleSet(), markers: twoClasses() };
    expect(mapsAwaitingScore(sets, composites, [])).toEqual([]);

    sets[1] = saved(twoClasses());
    // One class cannot be compared with anything.
    sets[2] = saved([marker("c", 1)]);
    expect(mapsAwaitingScore(sets, composites, [])).toEqual([1]);

    sets[2] = saved(twoClasses());
    expect(mapsAwaitingScore(sets, composites, [])).toEqual([1, 2]);
  });

  it("leaves out maps that are running, have a result or have failed", () => {
    const sets = emptySampleSets();
    sets[1] = saved(twoClasses());
    sets[2] = saved(twoClasses());

    expect(mapsAwaitingScore(sets, composites, [1])).toEqual([2]);

    sets[1] = saved(twoClasses(), { quality, qualityComposite: l8 });
    expect(mapsAwaitingScore(sets, composites, [])).toEqual([2]);

    // A failed run waits for the user's retry instead of running again.
    sets[2] = saved(twoClasses(), { qualityError: "boom" });
    expect(mapsAwaitingScore(sets, composites, [])).toEqual([]);
  });

  it("runs again when the result is for another composite", () => {
    const sets = emptySampleSets();
    sets[1] = saved(twoClasses(), { quality, qualityComposite: l9 });
    expect(mapsAwaitingScore(sets, composites, [])).toEqual([1]);
  });

  it("keeps a result for the samples it ran on", () => {
    const analysed = twoClasses();
    const set = saved(twoClasses());

    expect(
      withScoreOutcome(set, analysed, { quality, composite: l8 }),
    ).toEqual({ ...set, quality, qualityError: "", qualityComposite: l8 });
    expect(withScoreOutcome(set, analysed, { error: "boom" })).toEqual({
      ...set,
      quality: null,
      qualityError: "boom",
      qualityComposite: null,
    });
  });

  it("drops a result that comes back after the samples changed", () => {
    const analysed = twoClasses();
    const set = saved([...twoClasses(), marker("c", 2)]);

    expect(withScoreOutcome(set, analysed, { quality, composite: l8 })).toBe(
      set,
    );
    expect(withScoreOutcome(set, analysed, { error: "boom" })).toBe(set);
  });

  it("says what a map's score area shows", () => {
    expect(mapScoreView(emptySampleSet(), l8, false)).toBe("none");
    expect(mapScoreView(saved([marker("a", 1)]), l8, false)).toBe(
      "needsTwoClasses",
    );
    expect(mapScoreView(saved(twoClasses()), l8, true)).toBe("running");
    // Stored and about to be picked up: shown as running already.
    expect(mapScoreView(saved(twoClasses()), l8, false)).toBe("running");
    expect(
      mapScoreView(saved(twoClasses(), { qualityError: "boom" }), l8, false),
    ).toBe("failed");
    expect(
      mapScoreView(
        saved(twoClasses(), { quality, qualityComposite: l8 }),
        l8,
        false,
      ),
    ).toBe("ready");
    // A retry is running: the old failure is not shown beside it.
    expect(
      mapScoreView(saved(twoClasses(), { qualityError: "boom" }), l8, true),
    ).toBe("running");
  });
});

describe("checking the score", () => {
  it("counts the classes that have points", () => {
    expect(sampledClassCount([])).toBe(0);
    expect(
      sampledClassCount([marker("a", 1), marker("b", 1), marker("c", -1)]),
    ).toBe(1);
    expect(sampledClassCount([marker("a", 1), marker("b", 2)])).toBe(2);
  });

  it("drops a score computed on another composite", () => {
    const composite = { satelliteSource: "L8_SR", maximumCloudCover: 30 };
    const set = saved([marker("a", 1)], {
      quality,
      qualityComposite: composite,
    });

    expect(currentQuality(set, composite)).toBe(quality);
    expect(
      currentQuality(set, { satelliteSource: "L9_SR", maximumCloudCover: 30 }),
    ).toBeNull();
    expect(
      currentQuality(set, { satelliteSource: "L8_SR", maximumCloudCover: 10 }),
    ).toBeNull();
    expect(currentQuality(saved([marker("a", 1)]), composite)).toBeNull();
  });
});

describe("summaries", () => {
  it("names where a map's samples came from", () => {
    const oss = [marker("a", 1, "oss"), marker("b", 2, "oss")];
    const uploaded = [marker("c", 1), marker("d", 1)];

    expect(
      sampleSetSummary({ markers: [], uploadedFiles: [] }, false).source,
    ).toBe("none");
    expect(
      sampleSetSummary({ markers: oss, uploadedFiles: [] }, false).source,
    ).toBe("oss");
    expect(
      sampleSetSummary(
        { markers: uploaded, uploadedFiles: [file("a.zip")] },
        false,
      ).source,
    ).toBe("upload");
    expect(
      sampleSetSummary(
        { markers: [...uploaded, ...oss], uploadedFiles: [file("a.zip")] },
        false,
      ),
    ).toEqual({
      source: "uploadAndOss",
      uploadedFileNames: "a.zip",
      ossPointCount: 2,
      totalPoints: 4,
      classCount: 2,
    });
    expect(
      sampleSetSummary({ markers: uploaded, uploadedFiles: [] }, true).source,
    ).toBe("reference");
  });

  it("counts each class's points per map", () => {
    const classes: LUCClass[] = [
      { class_id: 1, class_name: "Forest", class_color: "#111111" },
      { class_id: 2, class_name: "Water", class_color: "#222222" },
    ];
    expect(
      classPointRows(classes, {
        1: { markers: [marker("a", 1), marker("b", 1), marker("c", 2)] },
        2: { markers: [marker("d", 2)] },
      }),
    ).toEqual([
      { name: "Forest", color: "#111111", points: [2, 0] },
      { name: "Water", color: "#222222", points: [1, 1] },
    ]);
  });

  it("adds up the work a class change would discard", () => {
    const sets = emptySampleSets();
    expect(changeSampleWork(sets)).toEqual({
      uploadedFileCount: 0,
      ossPointCount: 0,
      hasScore: false,
    });

    sets[1] = saved([marker("a", 1, "oss")], { uploadedFiles: [file("a.zip")] });
    sets[2] = saved([marker("b", 1, "oss"), marker("c", 2)], { quality });
    expect(changeSampleWork(sets)).toEqual({
      uploadedFileCount: 1,
      ossPointCount: 2,
      hasScore: true,
    });
  });
});
