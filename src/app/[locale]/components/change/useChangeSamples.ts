"use client";

import { showErrorToast } from "@/components/ui/error-toast";
import { PANEL_COMPONENT_KEY } from "@/constants";
import { GlobalContext } from "@/contexts/globalContext";
import { MapContext } from "@/contexts/mapContext";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import {
  areBothMapsSampled,
  currentQuality,
  hasUnsavedSamples,
  type MapScoreView,
  mapScoreView,
  mapsAwaitingScore,
  nextMapToSample,
  type SampleSet,
  sampleSaveBlocker,
  savedSamples,
  type ScoreOutcome,
  storedSampleSet,
  withScoreOutcome,
} from "@/lib/changeSamples";
import {
  clearSamples,
  fetchMapSampleQuality,
  storeSamples,
} from "@/lib/changeSamplesApi";
import type { CompositeKey } from "@/lib/stepRules";
import type { MapIndex } from "@/lib/workflow";
import type { Marker } from "@/types/marker";
import { useTranslations } from "next-intl";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import { useContext } from "react";

// Sets keep plain markers; the editor gets a map feature per point, as after
// an upload, so recolouring and deleting a point work on what is drawn.
const withoutFeature = ({ map_feature, ...marker }: Marker): Marker => marker;

const withFeature = (marker: Marker): Marker => ({
  ...marker,
  map_feature: new Feature({
    geometry: new Point(marker.coordinates),
    id: marker.id,
    property: { class_name: marker.name },
  }),
});

type EditorContent = Pick<SampleSet, "markers" | "uploadedFiles" | "activeTab">;

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

// Identify Change, step 3. Each map has its own samples, but the editor
// (upload, on-screen sampling) is the one Generate Map uses and works on a
// single set of fields. This hook moves one map's samples into those fields
// when its editor opens, and back into that map's set when sampling ends
// (End Pointing, a finished upload) or on "Save & back". A map's stored
// samples are then analysed without the user asking (see scoreMaps).
export const useChangeSamples = () => {
  const t = useTranslations("InteractivePanel");
  const { sessionId } = useContext(GlobalContext);
  const {
    markerArray,
    setMarkerArray,
    renderArrayToMarkerVector,
    removeMarkerCursor,
    markerVectorLayer,
    overlay,
    setMarkerId,
    setSoloMap,
    showSamplePair,
  } = useContext(MapContext);
  const {
    sampleSets,
    setSampleSets,
    activeSampleMap,
    setActiveSampleMap,
    sampleQualityLoadingMaps,
    setSampleQualityLoadingMaps,
    uploadedFilesArray,
    setUploadedFilesArray,
    dataTrainingActiveTab,
    setDataTrainingActiveTab,
    setTrainingFile,
    setTrainingFilename,
    setTrainingFilesize,
    setTrainingFileError,
    setSampleQuality,
    setSampleQualityError,
    setSelectedClass,
    lucSource,
    classArray,
    isUpdatingTrainingData,
    setIsUpdatingTrainingData,
    isUploadingTrainingFile,
    setStepKey,
    satelliteSource,
    maximumCloudCover,
    satelliteSource2,
    maximumCloudCover2,
  } = useContext(MapGenerationContext);

  const composites: Record<MapIndex, CompositeKey> = {
    1: { satelliteSource, maximumCloudCover },
    2: {
      satelliteSource: satelliteSource2,
      maximumCloudCover: maximumCloudCover2,
    },
  };

  // The default scheme's reference points are placed by Luma for both maps;
  // there is nothing for the user to add or change.
  const canEditSamples = lucSource !== "default";
  // The uploaded-classes flow sends its classes before samples, which clears
  // every map's stored samples on the server: they are then sent again.
  const classesToSync = lucSource === "excel" ? classArray : null;

  // Storing or uploading blocks the step's buttons. A running analysis does
  // not: it works on what is stored, and the user goes on sampling meanwhile.
  const isBusy = isUpdatingTrainingData || isUploadingTrainingFile;
  const isScoring = sampleQualityLoadingMaps.length > 0;

  const clearUploadInput = () => {
    setTrainingFile(null);
    setTrainingFilename("");
    setTrainingFilesize(0);
    setTrainingFileError("");
  };

  /** Opens one map's editor on that map's samples. */
  const openMap = (mapIndex: MapIndex) => {
    const set = sampleSets[mapIndex];
    const markers = set.markers.map(withFeature);

    removeMarkerCursor();
    showSamplePair(null);
    setMarkerArray(markers);
    renderArrayToMarkerVector(markers);
    markerVectorLayer?.setOpacity(1);

    setUploadedFilesArray(set.uploadedFiles);
    setDataTrainingActiveTab(set.activeTab);
    clearUploadInput();
    setSelectedClass("");
    // The single-map score is not used here: each map keeps its own.
    setSampleQuality(null);
    setSampleQualityError("");

    setSoloMap(mapIndex);
    setActiveSampleMap(mapIndex);
    setStepKey(PANEL_COMPONENT_KEY.DATA_TRAINING);
  };

  // Back to "your maps". The editor's fields are emptied; what each map has
  // is in sampleSets, and that screen draws it again.
  const closeEditor = () => {
    removeMarkerCursor();
    overlay?.setPosition(undefined);
    setMarkerId("");
    setMarkerArray([]);
    setUploadedFilesArray([]);
    clearUploadInput();
    setSelectedClass("");
    setSoloMap(null);
    setActiveSampleMap(null);
    setStepKey(PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY);
  };

  const savedSet = activeSampleMap === null ? null : sampleSets[activeSampleMap];
  const isEditorDirty =
    savedSet !== null && hasUnsavedSamples(savedSet, markerArray);
  const saveBlocker = sampleSaveBlocker(markerArray);
  // Removing every point of a stored map is a change too: it clears the map.
  const isClearingMap =
    savedSet !== null && savedSet.isSaved && saveBlocker === "empty";
  const canSaveAndBack =
    savedSet !== null &&
    !isBusy &&
    (isEditorDirty
      ? saveBlocker === "" || isClearingMap
      : // Nothing changed: the button just goes back.
        savedSet.isSaved);

  const editorContent = (): EditorContent => ({
    markers: markerArray.map(withoutFeature),
    uploadedFiles: uploadedFilesArray,
    activeTab: dataTrainingActiveTab,
  });

  // Makes the server hold `editor` as one map's samples, and the map's set
  // with it. Storing new points drops the map's score, which starts its
  // analysis again. Throws when the server refuses.
  const storeMapSamples = async (mapIndex: MapIndex, editor: EditorContent) => {
    if (editor.markers.length === 0) {
      await clearSamples(sessionId, mapIndex);
    } else {
      await storeSamples({
        sessionId,
        classesToSync,
        samples: classesToSync
          ? { ...savedSamples(sampleSets), [mapIndex]: editor.markers }
          : { [mapIndex]: editor.markers },
      });
    }

    setSampleSets((previous) => ({
      ...previous,
      [mapIndex]: {
        ...storedSampleSet(previous[mapIndex], editor),
        // A map with no points left is back to "no samples yet".
        isSaved: editor.markers.length > 0,
      },
    }));
  };

  const reportStoreFailure = (error: unknown, onRetry: () => void) =>
    showErrorToast({
      title: t("common.errors.submitSamplesFailed"),
      description: t("common.errors.submitSamplesHint"),
      error,
      onRetry,
    });

  const saveAndBack = async () => {
    if (activeSampleMap === null || savedSet === null) return;
    if (!isEditorDirty) {
      closeEditor();
      return;
    }

    setIsUpdatingTrainingData(true);
    try {
      await storeMapSamples(activeSampleMap, editorContent());
      closeEditor();
    } catch (error) {
      reportStoreFailure(error, () => void saveAndBack());
    } finally {
      setIsUpdatingTrainingData(false);
    }
  };

  /**
   * Sampling of the open map has ended (End Pointing, a finished upload): its
   * samples are stored right away, which starts the map's analysis. `changes`
   * carries what the caller has just set and this render does not hold yet.
   */
  const storeOnSamplingEnd = async (changes: Partial<EditorContent> = {}) => {
    if (activeSampleMap === null) return;
    const mapIndex = activeSampleMap;
    const editor: EditorContent = {
      ...editorContent(),
      ...changes,
      ...(changes.markers && { markers: changes.markers.map(withoutFeature) }),
    };

    // No points, or points without a class: left for "Save & back", whose
    // hint says what is missing.
    if (sampleSaveBlocker(editor.markers) !== "") return;
    if (!hasUnsavedSamples(sampleSets[mapIndex], editor.markers)) return;

    setIsUpdatingTrainingData(true);
    try {
      await storeMapSamples(mapIndex, editor);
    } catch (error) {
      reportStoreFailure(error, () => void storeOnSamplingEnd(changes));
    } finally {
      setIsUpdatingTrainingData(false);
    }
  };

  // Reference points placed by Luma are used as they are: nothing to analyse.
  const awaitingScore = canEditSamples
    ? mapsAwaitingScore(sampleSets, composites, sampleQualityLoadingMaps)
    : [];

  /**
   * Runs the separability analysis of the given maps, each on its own stored
   * samples and its own composite. Started by ChangeSampleAutoScore for the
   * maps in `awaitingScore`, and by a failed map's Retry.
   */
  const scoreMaps = async (mapIndexes: MapIndex[]) => {
    if (mapIndexes.length === 0) return;
    const analysed: Partial<Record<MapIndex, Marker[]>> = {};
    for (const mapIndex of mapIndexes) {
      analysed[mapIndex] = sampleSets[mapIndex].markers;
    }

    setSampleQualityLoadingMaps((previous) => [
      ...new Set([...previous, ...mapIndexes]),
    ]);
    // A retry starts clean: the earlier failure is not kept beside it.
    setSampleSets((previous) => {
      const next = { ...previous };
      for (const mapIndex of mapIndexes) {
        next[mapIndex] = {
          ...previous[mapIndex],
          quality: null,
          qualityError: "",
          qualityComposite: null,
        };
      }
      return next;
    });

    // One map failing does not hide the other's result. A result for
    // samples that changed meanwhile is dropped (withScoreOutcome); the map
    // is then awaiting its score again and gets a new run.
    const settle = (mapIndex: MapIndex, outcome: ScoreOutcome) => {
      setSampleSets((previous) => ({
        ...previous,
        [mapIndex]: withScoreOutcome(
          previous[mapIndex],
          analysed[mapIndex] ?? [],
          outcome,
        ),
      }));
      setSampleQualityLoadingMaps((previous) =>
        previous.filter((item) => item !== mapIndex),
      );
    };

    if (classesToSync) {
      // An upload in a map's editor sends the classes, which clears the
      // stored samples; make the server hold both maps' sets again first.
      setIsUpdatingTrainingData(true);
      try {
        await storeSamples({
          sessionId,
          classesToSync,
          samples: savedSamples(sampleSets),
        });
      } catch (error) {
        for (const mapIndex of mapIndexes) {
          settle(mapIndex, { error: errorText(error) });
        }
        reportStoreFailure(error, () => void scoreMaps(mapIndexes));
        return;
      } finally {
        setIsUpdatingTrainingData(false);
      }
    }

    await Promise.all(
      mapIndexes.map(async (mapIndex) => {
        try {
          const quality = await fetchMapSampleQuality(sessionId, mapIndex);
          settle(mapIndex, { quality, composite: composites[mapIndex] });
        } catch (error) {
          console.error(`[sample-quality] map ${mapIndex}:`, error);
          settle(mapIndex, { error: errorText(error) });
        }
      }),
    );
  };

  const qualities: Record<MapIndex, SampleQualityResult | null> = {
    1: currentQuality(sampleSets[1], composites[1]),
    2: currentQuality(sampleSets[2], composites[2]),
  };

  const scoreViewOf = (mapIndex: MapIndex): MapScoreView =>
    canEditSamples
      ? mapScoreView(
          sampleSets[mapIndex],
          composites[mapIndex],
          sampleQualityLoadingMaps.includes(mapIndex),
        )
      : "none";
  const scoreViews: Record<MapIndex, MapScoreView> = {
    1: scoreViewOf(1),
    2: scoreViewOf(2),
  };

  return {
    sampleSets,
    activeSampleMap,
    canEditSamples,
    isBusy,
    // Your maps
    nextMap: nextMapToSample(sampleSets),
    areBothMapsSampled: areBothMapsSampled(sampleSets),
    openMap,
    // A map's editor
    isEditorDirty,
    saveBlocker,
    isClearingMap,
    canSaveAndBack,
    saveAndBack,
    storeOnSamplingEnd,
    closeEditor,
    // Score
    isScoring,
    awaitingScore,
    scoreMaps,
    scoreViews,
    qualities,
  };
};
