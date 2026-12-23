// Rules of Identify Change's step 1, where two maps (an earlier and a later
// period) are set up side by side. Pure functions: no React, no map.
import {
  CUSTOM_DATE_RANGE_MAX,
  getAvailableSatelliteOptionsByYearRange,
  SATELLITE_OPTIONS_ARRAY,
  TEMPORAL_COVERAGE_VALUE,
  YEAR_OPTIONS_ARRAY,
} from "@/constants";
import {
  getTemporalRangeDateEnd,
  getTemporalRangeDateStart,
  getTemporalRangeText,
  getTemporalYearRange,
} from "./utils";

export type SatelliteFamily = "landsat" | "sentinel2" | "";

export const satelliteFamily = (value: string): SatelliteFamily => {
  if (value.startsWith("S2")) return "sentinel2";
  if (/^L\d/.test(value)) return "landsat";
  return "";
};

// Mixing families would show sensor differences as land change, so both
// maps must be chosen and of one family.
export const isSameSatelliteFamily = (a: string, b: string): boolean => {
  const family = satelliteFamily(a);
  return family !== "" && family === satelliteFamily(b);
};

export interface SatelliteSettingsPair {
  satelliteSource1: string;
  maximumCloudCover1: number;
  satelliteSource2: string;
  maximumCloudCover2: number;
}

// A composite is made from its map's satellite and cloud limit, so composites
// already on the map are out of date once either map's values change.
export const haveSatelliteSettingsChanged = (
  saved: SatelliteSettingsPair,
  next: SatelliteSettingsPair,
): boolean =>
  saved.satelliteSource1 !== next.satelliteSource1 ||
  saved.maximumCloudCover1 !== next.maximumCloudCover1 ||
  saved.satelliteSource2 !== next.satelliteSource2 ||
  saved.maximumCloudCover2 !== next.maximumCloudCover2;

export const satelliteLabelOf = (value: string): string =>
  SATELLITE_OPTIONS_ARRAY.find((s) => s.value === value)?.label ?? "";

export interface PeriodBounds {
  /** ISO yyyy-mm-dd */
  start: string;
  end: string;
}

export const periodBounds = (
  temporalCoverage: string,
  temporalCoverageUnit: string,
): PeriodBounds | null => {
  if (!getTemporalYearRange(temporalCoverage, temporalCoverageUnit)) return null;
  return {
    start: getTemporalRangeDateStart(temporalCoverage, temporalCoverageUnit),
    end: getTemporalRangeDateEnd(temporalCoverage, temporalCoverageUnit),
  };
};

// Short name of a period, shown beside a map's tag: "2020" for a whole
// year, the dates for a custom range, "" until the period is complete.
export const periodLabel = (
  temporalCoverage: string,
  temporalCoverageUnit: string,
  locale: string,
): string => {
  if (!getTemporalYearRange(temporalCoverage, temporalCoverageUnit)) return "";
  return temporalCoverage === TEMPORAL_COVERAGE_VALUE.BY_YEAR
    ? temporalCoverageUnit
    : getTemporalRangeText(temporalCoverage, temporalCoverageUnit, locale);
};

// Map 2 is the later period: it starts after Map 1's last day.
export const isPeriodOrderValid = (
  map1: PeriodBounds | null,
  map2: PeriodBounds | null,
): boolean => map1 !== null && map2 !== null && map2.start > map1.end;

// One map's period as step 1's form holds it: the interval, then a year or
// a start and end date (ISO yyyy-mm-dd), "" for what is not set.
export interface PeriodDraft {
  temporal_coverage: string;
  scoping_unit: string;
  start_date: string;
  end_date: string;
}

const shiftDay = (isoDate: string, days: number): string => {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days))
    .toISOString()
    .slice(0, 10);
};

export const dayAfter = (isoDate: string): string => shiftDay(isoDate, 1);
export const dayBefore = (isoDate: string): string => shiftDay(isoDate, -1);

// The first year Map 2 can take: the one after Map 1's. null while Map 1
// has no year.
export const map2MinYear = (map1: PeriodDraft): number | null => {
  if (map1.temporal_coverage !== TEMPORAL_COVERAGE_VALUE.BY_YEAR) return null;
  return map1.scoping_unit ? Number(map1.scoping_unit) + 1 : null;
};

// The first day Map 2 can take: the day after Map 1's last chosen day. ""
// while Map 1 has no date.
export const map2MinDate = (map1: PeriodDraft): string => {
  if (map1.temporal_coverage !== TEMPORAL_COVERAGE_VALUE.CUSTOM_DATE) return "";
  const lastDay = map1.end_date || map1.start_date;
  return lastDay ? dayAfter(lastDay) : "";
};

// Map 1 stops short of the last year and day on offer, so that a later
// Map 2 always has something left to pick.
export const MAP1_MAX_YEAR =
  Math.max(...YEAR_OPTIONS_ARRAY.map((item) => Number(item.value))) - 1;
export const MAP1_MAX_DATE = dayBefore(CUSTOM_DATE_RANGE_MAX);

// Map 2 as Map 1 allows it: the same interval, and nothing that is not
// later than Map 1. A year or date Map 1 has caught up with is cleared, so
// it is picked again rather than kept as an invalid value.
export const map2FollowingMap1 = (
  map1: PeriodDraft,
  map2: PeriodDraft,
): PeriodDraft => {
  if (map2.temporal_coverage !== map1.temporal_coverage) {
    return {
      temporal_coverage: map1.temporal_coverage,
      scoping_unit: "",
      start_date: "",
      end_date: "",
    };
  }

  const minYear = map2MinYear(map1);
  const minDate = map2MinDate(map1);
  const isTooEarly = (date: string) =>
    date !== "" && minDate !== "" && date < minDate;

  return {
    ...map2,
    scoping_unit:
      map2.scoping_unit && minYear !== null && Number(map2.scoping_unit) < minYear
        ? ""
        : map2.scoping_unit,
    start_date: isTooEarly(map2.start_date) ? "" : map2.start_date,
    end_date: isTooEarly(map2.end_date) ? "" : map2.end_date,
  };
};

// The satellite Luma fills in for a period: the newest one available,
// optionally within one family. "" when there is none.
export const recommendedSatellite = (
  years: [number, number] | null,
  spatialResolution: string,
  family?: SatelliteFamily,
): string => {
  if (!years) return "";
  const options = getAvailableSatelliteOptionsByYearRange(
    years[0],
    years[1],
    spatialResolution,
  ).filter((s) => !family || satelliteFamily(s.value) === family);
  return options[0]?.value ?? "";
};

// "Use Map 1 settings for Map 2": the same satellite when it exists in Map
// 2's years, otherwise the newest of the same family; never one that is not
// available for Map 2.
export const map2SettingsFromMap1 = (input: {
  satelliteSource1: string;
  maximumCloudCover1: number;
  years2: [number, number] | null;
  spatialResolution: string;
}): { satelliteSource: string; maximumCloudCover: number } => {
  const { satelliteSource1, maximumCloudCover1, years2, spatialResolution } =
    input;
  if (!years2) {
    return { satelliteSource: "", maximumCloudCover: maximumCloudCover1 };
  }
  const isAvailable = getAvailableSatelliteOptionsByYearRange(
    years2[0],
    years2[1],
    spatialResolution,
  ).some((s) => s.value === satelliteSource1);

  return {
    satelliteSource: isAvailable
      ? satelliteSource1
      : recommendedSatellite(
          years2,
          spatialResolution,
          satelliteFamily(satelliteSource1) || undefined,
        ),
    maximumCloudCover: maximumCloudCover1,
  };
};

// idle = nothing shown, loading = a request is running, partial = one map
// has its composite and the other does not, ready = both have theirs.
export type ChangePreviewState = "idle" | "loading" | "partial" | "ready";

export const changePreviewState = (i: {
  isLoading1: boolean;
  isLoading2: boolean;
  isPreviewing1: boolean;
  isPreviewing2: boolean;
}): ChangePreviewState => {
  if (i.isLoading1 || i.isLoading2) return "loading";
  if (i.isPreviewing1 && i.isPreviewing2) return "ready";
  if (i.isPreviewing1 || i.isPreviewing2) return "partial";
  return "idle";
};

// Text of the chip beside the divider: "Map 1 · 2020 · Landsat 8".
export const mapChipLabel = (
  mapName: string,
  periodText: string,
  satelliteLabel: string,
): string => [mapName, periodText, satelliteLabel].filter(Boolean).join(" · ");

export const sentinel2StartYear = (): number =>
  SATELLITE_OPTIONS_ARRAY.find((s) => s.value === "S2_SR")?.startYear ?? 2015;

export const isSatelliteAvailable = (
  value: string,
  years: [number, number] | null,
  spatialResolution: string,
): boolean =>
  !!value &&
  years !== null &&
  getAvailableSatelliteOptionsByYearRange(
    years[0],
    years[1],
    spatialResolution,
  ).some((s) => s.value === value);

// The satellites the form shows before the user picks any: a chosen one
// stays while it is available for its map, otherwise the newest available
// one takes its place. Map 2 follows Map 1's family, so the first thing the
// user sees is never a mixed pair.
export const prefilledSatellites = (i: {
  satelliteSource1: string;
  satelliteSource2: string;
  years1: [number, number] | null;
  years2: [number, number] | null;
  spatialResolution: string;
}): { satelliteSource1: string; satelliteSource2: string } => {
  const { years1, years2, spatialResolution } = i;

  const satelliteSource1 =
    !years1 || isSatelliteAvailable(i.satelliteSource1, years1, spatialResolution)
      ? i.satelliteSource1
      : recommendedSatellite(years1, spatialResolution);

  const satelliteSource2 =
    !years2 || isSatelliteAvailable(i.satelliteSource2, years2, spatialResolution)
      ? i.satelliteSource2
      : recommendedSatellite(
          years2,
          spatialResolution,
          satelliteFamily(satelliteSource1) || undefined,
        ) || recommendedSatellite(years2, spatialResolution);

  return { satelliteSource1, satelliteSource2 };
};

// Whether step 1's form can move on to the confirm screen: an area, two
// periods in order, and for each map a satellite that exists for its years
// and the chosen resolution, both of one family.
export const isChangeStep1Complete = (i: {
  hasArea: boolean;
  temporalCoverage1: string;
  temporalCoverageUnit1: string;
  temporalCoverage2: string;
  temporalCoverageUnit2: string;
  satelliteSource1: string;
  satelliteSource2: string;
  spatialResolution: string;
  isEditingSatellite: boolean;
}): boolean =>
  i.hasArea &&
  isPeriodOrderValid(
    periodBounds(i.temporalCoverage1, i.temporalCoverageUnit1),
    periodBounds(i.temporalCoverage2, i.temporalCoverageUnit2),
  ) &&
  isSatelliteAvailable(
    i.satelliteSource1,
    getTemporalYearRange(i.temporalCoverage1, i.temporalCoverageUnit1),
    i.spatialResolution,
  ) &&
  isSatelliteAvailable(
    i.satelliteSource2,
    getTemporalYearRange(i.temporalCoverage2, i.temporalCoverageUnit2),
    i.spatialResolution,
  ) &&
  isSameSatelliteFamily(i.satelliteSource1, i.satelliteSource2) &&
  !i.isEditingSatellite;
