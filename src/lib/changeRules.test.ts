import { describe, expect, it } from "vitest";
import {
  getAvailableSatelliteOptionsByYearRange,
  SATELLITE_OPTIONS_ARRAY,
} from "@/constants";
import {
  changePreviewState,
  haveSatelliteSettingsChanged,
  isChangeStep1Complete,
  isPeriodOrderValid,
  isSatelliteAvailable,
  isSameSatelliteFamily,
  map2SettingsFromMap1,
  mapChipLabel,
  periodBounds,
  periodLabel,
  prefilledSatellites,
  recommendedSatellite,
  satelliteFamily,
  satelliteLabelOf,
  sentinel2StartYear,
} from "./changeRules";
import { formatCustomDateRange, getTemporalRangeText } from "./utils";

describe("satellite families", () => {
  it("groups satellites into families", () => {
    expect(satelliteFamily("L5_SR")).toBe("landsat");
    expect(satelliteFamily("L9_SR")).toBe("landsat");
    expect(satelliteFamily("S2_SR")).toBe("sentinel2");
    expect(satelliteFamily("")).toBe("");
    expect(satelliteFamily("X1")).toBe("");
  });

  it("only accepts two chosen satellites of one family", () => {
    expect(isSameSatelliteFamily("L8_SR", "L9_SR")).toBe(true);
    expect(isSameSatelliteFamily("S2_SR", "S2_SR")).toBe(true);
    expect(isSameSatelliteFamily("L8_SR", "S2_SR")).toBe(false);
    expect(isSameSatelliteFamily("", "L9_SR")).toBe(false);
    expect(isSameSatelliteFamily("", "")).toBe(false);
  });

  it("names a satellite", () => {
    expect(satelliteLabelOf("L8_SR")).toBe("Landsat 8");
    expect(satelliteLabelOf("S2_SR")).toBe("Sentinel-2");
    expect(satelliteLabelOf("")).toBe("");
    expect(satelliteLabelOf("nope")).toBe("");
  });
});

describe("periods", () => {
  it("turns a period into dates", () => {
    expect(periodBounds("1", "2020")).toEqual({
      start: "2020-01-01",
      end: "2020-12-31",
    });
    expect(
      periodBounds("5", formatCustomDateRange("2020-02-08", "2020-11-16")),
    ).toEqual({ start: "2020-02-08", end: "2020-11-16" });
    expect(periodBounds("", "")).toBeNull();
    expect(periodBounds("1", "")).toBeNull();
    expect(periodBounds("5", "garbage")).toBeNull();
  });

  it("requires Map 2 to start after Map 1 ends", () => {
    const y = (v: string) => periodBounds("1", v);
    expect(isPeriodOrderValid(y("2020"), y("2025"))).toBe(true);
    expect(isPeriodOrderValid(y("2020"), y("2021"))).toBe(true);
    expect(isPeriodOrderValid(y("2020"), y("2020"))).toBe(false);
    expect(isPeriodOrderValid(y("2025"), y("2020"))).toBe(false);
    expect(
      isPeriodOrderValid(
        { start: "2020-01-01", end: "2020-06-30" },
        { start: "2020-06-30", end: "2020-12-31" },
      ),
    ).toBe(false);
    expect(
      isPeriodOrderValid(
        { start: "2020-01-01", end: "2020-06-30" },
        { start: "2020-07-01", end: "2020-12-31" },
      ),
    ).toBe(true);
    expect(isPeriodOrderValid(null, y("2025"))).toBe(false);
    expect(isPeriodOrderValid(y("2020"), null)).toBe(false);
  });
});

describe("recommended settings", () => {
  it("recommends the first available satellite", () => {
    expect(recommendedSatellite([2025, 2025], "30")).toBe(
      getAvailableSatelliteOptionsByYearRange(2025, 2025, "30")[0].value,
    );
    expect(recommendedSatellite([2025, 2025], "10")).toBe("S2_SR");
    expect(
      satelliteFamily(recommendedSatellite([2025, 2025], "30", "landsat")),
    ).toBe("landsat");
    expect(recommendedSatellite([2025, 2025], "30", "sentinel2")).toBe("S2_SR");
    expect(recommendedSatellite(null, "30")).toBe("");
    expect(recommendedSatellite([1990, 1990], "10")).toBe("");
    expect(recommendedSatellite([1990, 1990], "30", "sentinel2")).toBe("");
  });

  it("copies Map 1's settings to Map 2 without picking an unavailable satellite", () => {
    expect(
      map2SettingsFromMap1({
        satelliteSource1: "L8_SR",
        maximumCloudCover1: 20,
        years2: [2025, 2025],
        spatialResolution: "30",
      }),
    ).toEqual({ satelliteSource: "L8_SR", maximumCloudCover: 20 });

    const moved = map2SettingsFromMap1({
      satelliteSource1: "L7_SR",
      maximumCloudCover1: 40,
      years2: [2025, 2025],
      spatialResolution: "30",
    });
    expect(moved.satelliteSource).not.toBe("L7_SR");
    expect(satelliteFamily(moved.satelliteSource)).toBe("landsat");
    expect(moved.maximumCloudCover).toBe(40);

    expect(
      map2SettingsFromMap1({
        satelliteSource1: "L8_SR",
        maximumCloudCover1: 20,
        years2: null,
        spatialResolution: "30",
      }),
    ).toEqual({ satelliteSource: "", maximumCloudCover: 20 });
  });
});

describe("preview", () => {
  it("tells the preview states apart", () => {
    const s = (a: boolean, b: boolean, c: boolean, d: boolean) =>
      changePreviewState({
        isLoading1: a,
        isLoading2: b,
        isPreviewing1: c,
        isPreviewing2: d,
      });
    expect(s(false, false, false, false)).toBe("idle");
    expect(s(true, false, false, true)).toBe("loading");
    expect(s(false, true, true, false)).toBe("loading");
    expect(s(false, false, true, false)).toBe("partial");
    expect(s(false, false, false, true)).toBe("partial");
    expect(s(false, false, true, true)).toBe("ready");
  });

  it("builds the chip text", () => {
    expect(mapChipLabel("Map 1", "2020", "Landsat 8")).toBe(
      "Map 1 · 2020 · Landsat 8",
    );
    expect(mapChipLabel("Map 1", "2020", "")).toBe("Map 1 · 2020");
    expect(mapChipLabel("Map 2", "", "")).toBe("Map 2");
  });

  it("reads Sentinel-2's first year from the option list", () => {
    expect(sentinel2StartYear()).toBe(
      SATELLITE_OPTIONS_ARRAY.find((s) => s.value === "S2_SR")?.startYear,
    );
  });
});

describe("step 1 of Identify Change", () => {
  it("knows whether a satellite exists for a period and resolution", () => {
    expect(isSatelliteAvailable("L9_SR", [2025, 2025], "30")).toBe(true);
    expect(isSatelliteAvailable("L9_SR", [2010, 2010], "30")).toBe(false);
    expect(isSatelliteAvailable("L8_SR", [2025, 2025], "10")).toBe(false);
    expect(isSatelliteAvailable("S2_SR", [2025, 2025], "10")).toBe(true);
    expect(isSatelliteAvailable("", [2025, 2025], "30")).toBe(false);
    expect(isSatelliteAvailable("L9_SR", null, "30")).toBe(false);
  });

  const ok = {
    hasArea: true,
    temporalCoverage1: "1",
    temporalCoverageUnit1: "2020",
    temporalCoverage2: "1",
    temporalCoverageUnit2: "2025",
    satelliteSource1: "L8_SR",
    satelliteSource2: "L9_SR",
    spatialResolution: "30",
    isEditingSatellite: false,
  };

  it("is complete with an area, two ordered periods and one satellite family", () => {
    expect(isChangeStep1Complete(ok)).toBe(true);
  });

  it("is not complete while anything is missing or wrong", () => {
    expect(isChangeStep1Complete({ ...ok, hasArea: false })).toBe(false);
    expect(isChangeStep1Complete({ ...ok, temporalCoverage2: "" })).toBe(false);
    expect(isChangeStep1Complete({ ...ok, temporalCoverageUnit2: "2020" })).toBe(
      false,
    );
    expect(isChangeStep1Complete({ ...ok, satelliteSource2: "" })).toBe(false);
    expect(isChangeStep1Complete({ ...ok, satelliteSource2: "S2_SR" })).toBe(
      false,
    );
    expect(isChangeStep1Complete({ ...ok, isEditingSatellite: true })).toBe(
      false,
    );
  });

  it("is not complete when a saved satellite no longer fits its period or resolution", () => {
    // Landsat 9 has no 2020 imagery.
    expect(isChangeStep1Complete({ ...ok, satelliteSource1: "L9_SR" })).toBe(
      false,
    );
    // Landsat has no 10 m imagery.
    expect(isChangeStep1Complete({ ...ok, spatialResolution: "10" })).toBe(
      false,
    );
  });

  it("prefills both maps with one family, each available for its own years", () => {
    const filled = prefilledSatellites({
      satelliteSource1: "",
      satelliteSource2: "",
      years1: [2020, 2020],
      years2: [2025, 2025],
      spatialResolution: "30",
    });
    expect(isSatelliteAvailable(filled.satelliteSource1, [2020, 2020], "30")).toBe(true);
    expect(isSatelliteAvailable(filled.satelliteSource2, [2025, 2025], "30")).toBe(true);
    expect(
      isSameSatelliteFamily(filled.satelliteSource1, filled.satelliteSource2),
    ).toBe(true);
  });

  it("keeps a chosen satellite and follows Map 1's family for Map 2", () => {
    expect(
      prefilledSatellites({
        satelliteSource1: "L8_SR",
        satelliteSource2: "L9_SR",
        years1: [2020, 2020],
        years2: [2025, 2025],
        spatialResolution: "30",
      }),
    ).toEqual({ satelliteSource1: "L8_SR", satelliteSource2: "L9_SR" });

    const second = prefilledSatellites({
      satelliteSource1: "L8_SR",
      satelliteSource2: "",
      years1: [2020, 2020],
      years2: [2025, 2025],
      spatialResolution: "30",
    });
    expect(second.satelliteSource1).toBe("L8_SR");
    expect(satelliteFamily(second.satelliteSource2)).toBe("landsat");
    expect(isSatelliteAvailable(second.satelliteSource2, [2025, 2025], "30")).toBe(true);
  });

  it("replaces a satellite that is not available for its map", () => {
    const moved = prefilledSatellites({
      satelliteSource1: "L8_SR",
      satelliteSource2: "L7_SR",
      years1: [2020, 2020],
      years2: [2025, 2025],
      spatialResolution: "30",
    });
    expect(moved.satelliteSource2).not.toBe("L7_SR");
    expect(satelliteFamily(moved.satelliteSource2)).toBe("landsat");
  });

  it("leaves a map without a period alone and one without imagery empty", () => {
    expect(
      prefilledSatellites({
        satelliteSource1: "",
        satelliteSource2: "",
        years1: null,
        years2: null,
        spatialResolution: "30",
      }),
    ).toEqual({ satelliteSource1: "", satelliteSource2: "" });

    const none = prefilledSatellites({
      satelliteSource1: "",
      satelliteSource2: "",
      years1: [1990, 1990],
      years2: [2025, 2025],
      spatialResolution: "10",
    });
    expect(none.satelliteSource1).toBe("");
    expect(none.satelliteSource2).toBe("S2_SR");
  });
});

describe("period label", () => {
  it("is the year for a whole year and the dates for a custom range", () => {
    expect(periodLabel("1", "2020", "en")).toBe("2020");
    const custom = formatCustomDateRange("2020-02-08", "2020-11-16");
    expect(periodLabel("5", custom, "en")).toBe(
      getTemporalRangeText("5", custom, "en"),
    );
    expect(periodLabel("5", custom, "en")).toContain("2020");
  });

  it("is empty until the period is complete", () => {
    expect(periodLabel("", "", "en")).toBe("");
    expect(periodLabel("1", "", "en")).toBe("");
    expect(periodLabel("5", "2020-02-08 to ", "en")).toBe("");
  });
});

describe("satellite settings that change", () => {
  const saved = {
    satelliteSource1: "L8_SR",
    maximumCloudCover1: 30,
    satelliteSource2: "L9_SR",
    maximumCloudCover2: 30,
  };

  it("are not a change when saved again as they are", () => {
    expect(haveSatelliteSettingsChanged(saved, { ...saved })).toBe(false);
  });

  it("are a change when either map's satellite or cloud cover differs", () => {
    expect(
      haveSatelliteSettingsChanged(saved, { ...saved, satelliteSource1: "L7_SR" }),
    ).toBe(true);
    expect(
      haveSatelliteSettingsChanged(saved, { ...saved, maximumCloudCover1: 20 }),
    ).toBe(true);
    expect(
      haveSatelliteSettingsChanged(saved, { ...saved, satelliteSource2: "L8_SR" }),
    ).toBe(true);
    expect(
      haveSatelliteSettingsChanged(saved, { ...saved, maximumCloudCover2: 10 }),
    ).toBe(true);
  });
});
