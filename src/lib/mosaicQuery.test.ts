import { describe, expect, it } from "vitest";
import {
  buildMosaicQuery,
  mosaicLayerClassName,
  restoreMosaicRequests,
} from "./mosaicQuery";

const p = {
  sessionId: "s",
  startDate: "2020-01-01",
  endDate: "2020-12-31",
  landsatVersion: "L8_SR",
  cloudCover: 30,
  spatialResolution: "30",
};

describe("buildMosaicQuery", () => {
  it("sends no map_index for Generate Map", () => {
    expect(buildMosaicQuery(p)).toEqual({
      session_id: "s",
      start_date: "2020-01-01",
      end_date: "2020-12-31",
      landsat_version: "L8_SR",
      cloud_cover: "30",
      spatial_resolution: "30",
    });
  });

  it("sends the map number for Identify Change", () => {
    expect(buildMosaicQuery({ ...p, mapIndex: 1 })?.map_index).toBe("1");
    expect(buildMosaicQuery({ ...p, mapIndex: 2 })?.map_index).toBe("2");
  });

  it("keeps a cloud cover of 0", () => {
    expect(buildMosaicQuery({ ...p, cloudCover: 0 })?.cloud_cover).toBe("0");
  });

  it("returns null when a value is missing", () => {
    expect(buildMosaicQuery({ ...p, sessionId: "" })).toBeNull();
    expect(buildMosaicQuery({ ...p, startDate: "" })).toBeNull();
    expect(buildMosaicQuery({ ...p, endDate: "" })).toBeNull();
    expect(buildMosaicQuery({ ...p, landsatVersion: "" })).toBeNull();
    expect(buildMosaicQuery({ ...p, cloudCover: Number.NaN })).toBeNull();
  });
});

describe("mosaicLayerClassName", () => {
  it("names Map 2's layers so the existing mosaic cleanup also removes them", () => {
    expect(mosaicLayerClassName()).toBe("mosaic");
    expect(mosaicLayerClassName(1)).toBe("mosaic");
    expect(mosaicLayerClassName(2)).toBe("mosaic-2");
    expect(mosaicLayerClassName(2).includes("mosaic")).toBe(true);
  });
});

// Resume shows a blocking "Restoring…" overlay until the composites it asked
// for have answered, so it must only wait for requests that are really sent.
describe("restoreMosaicRequests", () => {
  const basicInfo = {
    areaScopingType: "" as never,
    polygonGeoJSON: null,
    polygonArea: 0,
    polygonFileName: "",
    polygonFileSize: 0,
    polygonData: null,
    spatialResolution: "30",
    temporalCoverage: "1",
    temporalCoverageUnit: "2020",
    satelliteSource: "L8_SR",
    maximumCloudCover: 30,
  };
  const map2 = {
    temporalCoverage: "1",
    temporalCoverageUnit: "2025",
    satelliteSource: "L9_SR",
    maximumCloudCover: 20,
  };
  const cp = (info: object | undefined) =>
    ({ sessionId: "s", basicInfo: info }) as never;

  it("asks for Generate Map's one composite, without a map number", () => {
    expect(restoreMosaicRequests(cp(basicInfo), "generate")).toEqual([
      {
        sessionId: "s",
        startDate: "2020-01-01",
        endDate: "2020-12-31",
        landsatVersion: "L8_SR",
        cloudCover: 30,
        spatialResolution: "30",
      },
    ]);
  });

  it("asks for nothing while the satellite is not set yet", () => {
    expect(
      restoreMosaicRequests(cp({ ...basicInfo, satelliteSource: "" }), "generate"),
    ).toEqual([]);
    expect(
      restoreMosaicRequests(
        cp({ ...basicInfo, satelliteSource: "", map2: { ...map2, satelliteSource: "" } }),
        "change",
      ),
    ).toEqual([]);
  });

  it("asks for nothing without a period or without step 1 data", () => {
    expect(
      restoreMosaicRequests(cp({ ...basicInfo, temporalCoverage: "" }), "generate"),
    ).toEqual([]);
    expect(restoreMosaicRequests(cp(undefined), "change")).toEqual([]);
  });

  it("asks for both composites on Identify Change", () => {
    const requests = restoreMosaicRequests(cp({ ...basicInfo, map2 }), "change");
    expect(requests.map((r) => r.mapIndex)).toEqual([1, 2]);
    expect(requests[1]).toEqual({
      sessionId: "s",
      startDate: "2025-01-01",
      endDate: "2025-12-31",
      landsatVersion: "L9_SR",
      cloudCover: 20,
      spatialResolution: "30",
      mapIndex: 2,
    });
  });

  it("asks only for the map that is fully set", () => {
    const requests = restoreMosaicRequests(
      cp({ ...basicInfo, map2: { ...map2, satelliteSource: "" } }),
      "change",
    );
    expect(requests.map((r) => r.mapIndex)).toEqual([1]);
  });

  it("never reads Map 2 on Generate Map", () => {
    const requests = restoreMosaicRequests(cp({ ...basicInfo, map2 }), "generate");
    expect(requests).toHaveLength(1);
    expect(requests[0].mapIndex).toBeUndefined();
  });
});
