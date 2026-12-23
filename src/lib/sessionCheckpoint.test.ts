import { describe, expect, it } from "vitest";
import { AREA_SCOPING_TYPE, PANEL_COMPONENT_KEY } from "@/constants";
import { emptySampleSets } from "./changeSamples";
import {
  buildCheckpoint,
  type CheckpointInputs,
  type CheckpointMap2,
  type CheckpointSampleSet,
  checkpointWorkflow,
  fromCheckpointSampleSets,
  isStep3Recorded,
  toCheckpointSampleSets,
  toResumePanel,
} from "./sessionCheckpoint";

const emptyMap2: CheckpointMap2 = {
  temporalCoverage: "",
  temporalCoverageUnit: "",
  satelliteSource: "",
  maximumCloudCover: 30,
};

const base: CheckpointInputs = {
  owner: { email: "user@mail.com" },
  workflow: "generate",
  sessionId: "s1",
  stepKey: PANEL_COMPONENT_KEY.BASIC_INFORMATION_SUMMARY,
  progressPanelIndex: 0,
  areaScopingType: Object.values(AREA_SCOPING_TYPE)[0] as AREA_SCOPING_TYPE,
  polygonGeoJSON: null,
  areaScopingPolygonArea: 10,
  areaScopingPolygonFileName: "",
  areaScopingPolygonFileSize: 0,
  polygonData: { area_size: 10, id: "aoi" },
  areaScopingRegency: null,
  spatialResolution: "30",
  temporalCoverage: "1",
  temporalCoverageUnit: "2020",
  satelliteSource: "L8_SR",
  maximumCloudCover: 30,
  map2: emptyMap2,
  hasLeftStep1: false,
  furthestProgressIndex: 0,
  lucSource: "",
  lucView: "",
  lucCustomTab: "",
  lucQuickPhase: "editing",
  lucExcelConfirmed: false,
  lucDefaultConfirmed: false,
  lucQuickRows: [],
  defaultArray: [],
  classArray: [],
  LUCfilename: "",
  LUCfilesize: 0,
  dataTrainingActiveTab: "oss",
  markerArray: [],
  uploadedFiles: [],
  isTrainingDataChanged: false,
  sampleQualityConfirmed: false,
  selectedPredictors: [],
  numberOfTrees: "300",
  minLeafPopulation: "2",
  splitRatio: 0.7,
  mapGenerated: false,
};

const map2: CheckpointMap2 = {
  temporalCoverage: "1",
  temporalCoverageUnit: "2025",
  satelliteSource: "L9_SR",
  maximumCloudCover: 20,
};

describe("buildCheckpoint and the page it belongs to", () => {
  it("leaves Generate Map checkpoints without new keys", () => {
    const cp = buildCheckpoint(base);
    expect(cp).not.toBeNull();
    expect("workflow" in (cp ?? {})).toBe(false);
    expect("map2" in (cp?.basicInfo ?? {})).toBe(false);
  });

  it("ignores Map 2 values on Generate Map", () => {
    const cp = buildCheckpoint({ ...base, map2 });
    expect("map2" in (cp?.basicInfo ?? {})).toBe(false);
  });

  it("records the page and Map 2 for Identify Change", () => {
    const cp = buildCheckpoint({ ...base, workflow: "change", map2 });
    expect(cp?.workflow).toBe("change");
    expect(cp?.basicInfo?.map2).toEqual(map2);
  });

  it("does not record step 1 for Identify Change until Map 2 has a period", () => {
    expect(buildCheckpoint({ ...base, workflow: "change" })).toBeNull();
  });
});

describe("checkpointWorkflow", () => {
  it("reads the page of a checkpoint", () => {
    expect(checkpointWorkflow({})).toBe("generate");
    expect(checkpointWorkflow({ workflow: "change" })).toBe("change");
    expect(checkpointWorkflow({ workflow: 7 })).toBe("generate");
    expect(checkpointWorkflow({ workflow: "generate" })).toBe("generate");
  });
});

describe("Identify Change: samples per map", () => {
  const set = (
    markerCount: number,
    saved: boolean,
  ): CheckpointSampleSet => ({
    method: "upload",
    saved,
    markers: Array.from({ length: markerCount }, (_, index) => ({
      coordinates: [index, index] as [number, number],
      id: `m${index}`,
      name: "Forest",
      class_id: 1,
      class_color: "#111111",
    })),
    uploadedFiles: markerCount > 0 ? [{ name: "a.zip", size: 10 }] : [],
  });

  const change: CheckpointInputs = {
    ...base,
    workflow: "change",
    map2,
    lucQuickPhase: "confirmed",
    stepKey: PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY,
    progressPanelIndex: 2,
  };

  it("records step 3 only once both maps have stored samples", () => {
    const oneMap = { ...change, sampleSets: { 1: set(2, true), 2: set(0, false) } };
    expect(isStep3Recorded(oneMap)).toBe(false);
    expect(buildCheckpoint(oneMap)?.lastStepWithData).toBe(2);

    const draft = { ...change, sampleSets: { 1: set(2, true), 2: set(3, false) } };
    expect(isStep3Recorded(draft)).toBe(false);

    const both = { ...change, sampleSets: { 1: set(2, true), 2: set(3, true) } };
    expect(isStep3Recorded(both)).toBe(true);
    expect(buildCheckpoint(both)?.lastStepWithData).toBe(3);
  });

  it("ignores the single-map sample fields", () => {
    // Generate Map's rule would call this recorded.
    const inputs: CheckpointInputs = {
      ...change,
      isTrainingDataChanged: false,
      markerArray: set(2, true).markers,
      sampleSets: { 1: set(0, false), 2: set(0, false) },
    };
    expect(isStep3Recorded(inputs)).toBe(false);
    const cp = buildCheckpoint(inputs);
    expect(cp?.training).toBeUndefined();
    expect(cp?.trainingByMap).toBeUndefined();
  });

  it("keeps each map's samples, saved or not, instead of `training`", () => {
    const sets = { 1: set(2, true), 2: set(1, false) };
    const cp = buildCheckpoint({ ...change, sampleSets: sets });
    expect(cp?.training).toBeUndefined();
    expect(cp?.trainingByMap).toEqual(sets);
  });

  it("Generate Map checkpoints get no per-map samples", () => {
    const cp = buildCheckpoint({
      ...base,
      markerArray: set(2, true).markers,
      sampleSets: { 1: set(2, true), 2: set(2, true) },
    });
    expect(cp?.training?.markers).toHaveLength(2);
    expect(cp && "trainingByMap" in cp).toBe(false);
  });

  it("resumes a map's editor on \"your maps\"", () => {
    expect(toResumePanel(PANEL_COMPONENT_KEY.DATA_TRAINING, "change")).toBe(
      PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY,
    );
    expect(toResumePanel(PANEL_COMPONENT_KEY.OSS, "change")).toBe(
      PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY,
    );
    // Generate Map is unchanged.
    expect(toResumePanel(PANEL_COMPONENT_KEY.DATA_TRAINING)).toBe(
      PANEL_COMPONENT_KEY.DATA_TRAINING,
    );
    expect(toResumePanel(PANEL_COMPONENT_KEY.OSS)).toBe(
      PANEL_COMPONENT_KEY.DATA_TRAINING,
    );
  });

  it("turns sample sets into checkpoint sets and back", () => {
    const sets = emptySampleSets();
    sets[1] = {
      ...sets[1],
      markers: [
        {
          coordinates: [1, 2],
          id: "a",
          name: "Forest",
          class_id: 1,
          class_color: "#111111",
          source: "oss",
        },
      ],
      uploadedFiles: [
        {
          file: new File(["x"], "a.zip"),
          filename: "a.zip",
          filesize: 12,
          training_data: [],
        },
      ],
      activeTab: "oss",
      isSaved: true,
      quality: { mean_td: 1.9, overall: "good" } as SampleQualityResult,
    };

    const stored = toCheckpointSampleSets(sets);
    expect(stored[1]).toEqual({
      method: "oss",
      saved: true,
      markers: sets[1].markers,
      uploadedFiles: [{ name: "a.zip", size: 12 }],
    });
    expect(stored[2]).toEqual({
      method: "upload",
      saved: false,
      markers: [],
      uploadedFiles: [],
    });

    const restored = fromCheckpointSampleSets(stored);
    expect(restored[1].markers).toEqual(sets[1].markers);
    expect(restored[1].uploadedFiles[0].filename).toBe("a.zip");
    expect(restored[1].uploadedFiles[0].filesize).toBe(12);
    expect(restored[1].activeTab).toBe("oss");
    expect(restored[1].isSaved).toBe(true);
    // The score is not kept.
    expect(restored[1].quality).toBeNull();
    expect(restored[2].isSaved).toBe(false);
  });
});
