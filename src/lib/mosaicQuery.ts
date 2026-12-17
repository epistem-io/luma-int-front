import type { SessionCheckpoint } from "./sessionCheckpoint";
import { getTemporalRangeDateEnd, getTemporalRangeDateStart } from "./utils";
import type { MapIndex, Workflow } from "./workflow";

export interface MosaicParams {
  sessionId: string;
  startDate: string;
  endDate: string;
  landsatVersion: string;
  cloudCover: number;
  spatialResolution: string;
  /** Identify Change only: which of the two maps this composite is for. */
  mapIndex?: MapIndex;
}

// Query of GET /luma/image-mosaic, or null when a value is missing.
// Generate Map sends no map_index, so its requests stay as they were.
export const buildMosaicQuery = (
  p: MosaicParams,
): Record<string, string> | null => {
  if (
    !p.sessionId ||
    !p.startDate ||
    !p.endDate ||
    !p.landsatVersion ||
    Number.isNaN(p.cloudCover)
  ) {
    return null;
  }

  const query: Record<string, string> = {
    session_id: p.sessionId,
    start_date: p.startDate,
    end_date: p.endDate,
    landsat_version: p.landsatVersion,
    cloud_cover: String(p.cloudCover),
    spatial_resolution: String(p.spatialResolution),
  };
  if (p.mapIndex) query.map_index = String(p.mapIndex);
  return query;
};

// The composites a resume asks for again (their tile URLs are never saved):
// one on Generate Map, one per map on Identify Change. A map whose step 1
// values are not complete yet is left out, so the caller never waits for a
// request that is not sent.
export const restoreMosaicRequests = (
  cp: Pick<SessionCheckpoint, "sessionId" | "basicInfo">,
  workflow: Workflow,
): MosaicParams[] => {
  const { basicInfo } = cp;
  if (!basicInfo) return [];

  const requests: MosaicParams[] = [];
  const add = (
    map: {
      temporalCoverage: string;
      temporalCoverageUnit: string;
      satelliteSource: string;
      maximumCloudCover: number;
    },
    mapIndex?: MapIndex,
  ) => {
    if (!map.temporalCoverage) return;
    const params: MosaicParams = {
      sessionId: cp.sessionId,
      startDate: getTemporalRangeDateStart(
        map.temporalCoverage,
        map.temporalCoverageUnit,
      ),
      endDate: getTemporalRangeDateEnd(
        map.temporalCoverage,
        map.temporalCoverageUnit,
      ),
      landsatVersion: map.satelliteSource,
      cloudCover: map.maximumCloudCover,
      spatialResolution: basicInfo.spatialResolution,
      ...(mapIndex ? { mapIndex } : {}),
    };
    if (buildMosaicQuery(params) !== null) requests.push(params);
  };

  if (workflow === "change") {
    add(basicInfo, 1);
    if (basicInfo.map2) add(basicInfo.map2, 2);
  } else {
    add(basicInfo);
  }
  return requests;
};

// Class name of a map's composite layers. Map 2's still contains "mosaic",
// so everything that clears mosaic layers by class name clears both maps.
export const mosaicLayerClassName = (
  mapIndex?: MapIndex,
): "mosaic" | "mosaic-2" => (mapIndex === 2 ? "mosaic-2" : "mosaic");
