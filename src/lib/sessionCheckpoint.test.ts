import { describe, expect, it } from "vitest";
import { AREA_SCOPING_TYPE, PANEL_COMPONENT_KEY } from "@/constants";
import {
  buildCheckpoint,
  type CheckpointInputs,
  type CheckpointMap2,
  checkpointWorkflow,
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
