// Identify Change, step 3: each map (1 = earlier period, 2 = later period)
// has its own sample data. The step 3 editor works on one map at a time;
// what it produced is kept here per map. Kept free of React so the rules
// can be unit-tested.
import { toLonLat } from "ol/proj";
import type { Marker } from "@/types/marker";
import { type CompositeKey, isScoreStaleForComposite } from "./stepRules";
import type { MapIndex } from "./workflow";

export const MAP_INDEXES: readonly MapIndex[] = [1, 2];

export type SampleTab = "upload" | "oss";

/** One map's sample data, as last stored from its editor. */
export interface SampleSet {
  markers: Marker[];
  uploadedFiles: FileTrainingObject[];
  /** The tab the editor opens on for this map. */
  activeTab: SampleTab;
  /** The server holds exactly these markers for this map. */
  isSaved: boolean;
  /** Separability result of these markers; null until its run has finished. */
  quality: SampleQualityResult | null;
  qualityError: string;
  /** Satellite and cloud cover the result was computed on. */
  qualityComposite: CompositeKey | null;
}

export type SampleSets = Record<MapIndex, SampleSet>;

export const emptySampleSet = (): SampleSet => ({
  markers: [],
  uploadedFiles: [],
  activeTab: "upload",
  isSaved: false,
  quality: null,
  qualityError: "",
  qualityComposite: null,
});

export const emptySampleSets = (): SampleSets => ({
  1: emptySampleSet(),
  2: emptySampleSet(),
});

// The separability analysis compares classes in pairs. Points not yet given
// a class (-1) are not counted.
export const sampledClassCount = (markers: { class_id: number }[]): number =>
  new Set(
    markers.map((item) => item.class_id).filter((classId) => classId !== -1),
  ).size;

/** A map counts as done once its samples are stored. */
export const isMapSampled = (set: SampleSet): boolean =>
  set.isSaved && set.markers.length > 0;

export const areBothMapsSampled = (sets: SampleSets): boolean =>
  MAP_INDEXES.every((mapIndex) => isMapSampled(sets[mapIndex]));

/** The map to point the user at next: the first one without stored samples. */
export const nextMapToSample = (sets: SampleSets): MapIndex | null =>
  MAP_INDEXES.find((mapIndex) => !isMapSampled(sets[mapIndex])) ?? null;

// Why a map's samples cannot be stored yet. "" = they can.
export type SaveBlocker = "" | "empty" | "unclassified";

export const sampleSaveBlocker = (
  markers: { class_id: number }[],
): SaveBlocker =>
  markers.length === 0
    ? "empty"
    : markers.some((item) => item.class_id === -1)
      ? "unclassified"
      : "";

// Same points with the same classes, in any order. Used to tell whether the
// editor changed anything since the map's samples were stored.
export const sameMarkers = (
  a: Pick<Marker, "id" | "class_id" | "coordinates">[],
  b: Pick<Marker, "id" | "class_id" | "coordinates">[],
): boolean => {
  if (a.length !== b.length) return false;
  const byId = new Map(b.map((item) => [item.id, item]));
  return a.every((item) => {
    const other = byId.get(item.id);
    return (
      other !== undefined &&
      other.class_id === item.class_id &&
      other.coordinates[0] === item.coordinates[0] &&
      other.coordinates[1] === item.coordinates[1]
    );
  });
};

/** Whether the editor holds changes that "Save & back" has not stored. */
export const hasUnsavedSamples = (
  saved: SampleSet,
  editorMarkers: Pick<Marker, "id" | "class_id" | "coordinates">[],
): boolean =>
  saved.isSaved
    ? !sameMarkers(saved.markers, editorMarkers)
    : editorMarkers.length > 0;

/** Body of POST /training-data for one map's markers (map → lon/lat). */
export const trainingDataPayload = (
  markers: Pick<Marker, "class_id" | "coordinates">[],
) =>
  markers.map((item) => ({
    class_id: item.class_id,
    geometry: {
      type: "Point",
      coordinates: toLonLat(item.coordinates),
    },
  }));

export type SampleSource =
  | "reference"
  | "uploadAndOss"
  | "upload"
  | "oss"
  | "none";

// What one map's card and summary show. The default scheme's points are
// placed by Luma ("reference"); own classes come from uploaded files,
// on-screen sampling, or both.
export const sampleSetSummary = (
  set: Pick<SampleSet, "markers" | "uploadedFiles">,
  isReferenceSource: boolean,
) => {
  const ossPointCount = set.markers.filter(
    (marker) => marker.source === "oss",
  ).length;
  const hasUpload = set.uploadedFiles.length > 0;
  const source: SampleSource =
    set.markers.length === 0
      ? "none"
      : isReferenceSource
        ? "reference"
        : hasUpload && ossPointCount > 0
          ? "uploadAndOss"
          : hasUpload
            ? "upload"
            : ossPointCount > 0
              ? "oss"
              : "none";

  return {
    source,
    uploadedFileNames: set.uploadedFiles.map((file) => file.filename).join(", "),
    ossPointCount,
    totalPoints: set.markers.length,
    classCount: sampledClassCount(set.markers),
  };
};

export interface ClassPointRow {
  name: string;
  color: string;
  /** Points per map: [Map 1, Map 2]. */
  points: [number, number];
}

/** One row per class with its number of points on each map. */
export const classPointRows = (
  classArray: LUCClass[],
  sets: Record<MapIndex, { markers: { class_id: number }[] }>,
): ClassPointRow[] =>
  classArray.map((item) => ({
    name: item.class_name,
    color: item.class_color,
    points: [
      sets[1].markers.filter((marker) => marker.class_id === item.class_id)
        .length,
      sets[2].markers.filter((marker) => marker.class_id === item.class_id)
        .length,
    ],
  }));

// A score belongs to the samples and the composite it ran on. Changing the
// samples clears it (see storedSampleSet); a new composite makes it stale.
export const currentQuality = (
  set: SampleSet,
  composite: CompositeKey,
): SampleQualityResult | null =>
  set.quality !== null &&
  !isScoreStaleForComposite(set.qualityComposite, composite)
    ? set.quality
    : null;

// The separability analysis runs by itself, per map, on what the server
// holds for it: stored samples in two classes or more.
const canScoreMap = (set: SampleSet): boolean =>
  isMapSampled(set) && sampledClassCount(set.markers) >= 2;

// The maps whose analysis should start now: they can be analysed and have no
// result for the composite on the map. A failed run is left for the user to
// retry, and a map already being analysed is not started twice.
export const mapsAwaitingScore = (
  sets: SampleSets,
  composites: Record<MapIndex, CompositeKey>,
  runningMaps: readonly MapIndex[],
): MapIndex[] =>
  MAP_INDEXES.filter(
    (mapIndex) =>
      canScoreMap(sets[mapIndex]) &&
      currentQuality(sets[mapIndex], composites[mapIndex]) === null &&
      sets[mapIndex].qualityError === "" &&
      !runningMaps.includes(mapIndex),
  );

export type ScoreOutcome =
  | { quality: SampleQualityResult; composite: CompositeKey }
  | { error: string };

// A result is for the samples it ran on. One that comes back after the map's
// samples changed is dropped: the new samples get their own run.
export const withScoreOutcome = (
  set: SampleSet,
  analysedMarkers: Pick<Marker, "id" | "class_id" | "coordinates">[],
  outcome: ScoreOutcome,
): SampleSet => {
  if (!sameMarkers(set.markers, analysedMarkers)) return set;
  return "error" in outcome
    ? {
        ...set,
        quality: null,
        qualityError: outcome.error,
        qualityComposite: null,
      }
    : {
        ...set,
        quality: outcome.quality,
        qualityError: "",
        qualityComposite: outcome.composite,
      };
};

// What a map's score area shows. A stored map that is about to be picked up
// counts as running already, so nothing flickers between store and start.
export type MapScoreView =
  | "none"
  | "needsTwoClasses"
  | "running"
  | "failed"
  | "ready";

export const mapScoreView = (
  set: SampleSet,
  composite: CompositeKey,
  isRunning: boolean,
): MapScoreView => {
  if (!isMapSampled(set)) return "none";
  if (!canScoreMap(set)) return "needsTwoClasses";
  if (isRunning) return "running";
  if (set.qualityError !== "") return "failed";
  return currentQuality(set, composite) !== null ? "ready" : "running";
};

/** The set a map has after its editor content was stored on the server. */
export const storedSampleSet = (
  previous: SampleSet,
  editor: Pick<SampleSet, "markers" | "uploadedFiles" | "activeTab">,
): SampleSet => {
  const isUnchanged =
    previous.isSaved && sameMarkers(previous.markers, editor.markers);
  return {
    markers: editor.markers,
    uploadedFiles: editor.uploadedFiles,
    activeTab: editor.activeTab,
    isSaved: true,
    // The score is kept only when the points are the ones it was run on.
    quality: isUnchanged ? previous.quality : null,
    qualityError: isUnchanged ? previous.qualityError : "",
    qualityComposite: isUnchanged ? previous.qualityComposite : null,
  };
};

// What autosave records: the stored sets, except that the map open in the
// editor is recorded as it is being edited, marked not saved, so a refresh
// does not lose placed points.
export const setsWithEditor = (
  sets: SampleSets,
  activeMap: MapIndex | null,
  editor: Pick<SampleSet, "markers" | "uploadedFiles" | "activeTab">,
): SampleSets => {
  if (activeMap === null) return sets;
  const saved = sets[activeMap];
  if (!hasUnsavedSamples(saved, editor.markers)) return sets;
  return {
    ...sets,
    [activeMap]: {
      ...emptySampleSet(),
      markers: editor.markers,
      uploadedFiles: editor.uploadedFiles,
      activeTab: editor.activeTab,
    },
  };
};

/** The markers the server should hold, for each map that has stored samples. */
export const savedSamples = (
  sets: SampleSets,
): Partial<Record<MapIndex, Marker[]>> =>
  Object.fromEntries(
    MAP_INDEXES.filter((mapIndex) => isMapSampled(sets[mapIndex])).map(
      (mapIndex) => [mapIndex, sets[mapIndex].markers],
    ),
  );

/** Step 3 work the user would lose by changing the classes. */
export const changeSampleWork = (sets: SampleSets) => ({
  uploadedFileCount: MAP_INDEXES.reduce(
    (total, mapIndex) => total + sets[mapIndex].uploadedFiles.length,
    0,
  ),
  ossPointCount: MAP_INDEXES.reduce(
    (total, mapIndex) =>
      total +
      sets[mapIndex].markers.filter((marker) => marker.source === "oss").length,
    0,
  ),
  hasScore: MAP_INDEXES.some((mapIndex) => sets[mapIndex].quality !== null),
});
