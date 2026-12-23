"use client";

import { Button } from "@/components/ui/button";
import { PANEL_COMPONENT_KEY } from "@/constants";
import { MapContext } from "@/contexts/mapContext";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import { useWorkflow } from "@/contexts/workflowContext";
import { periodLabel, satelliteLabelOf } from "@/lib/changeRules";
import {
  classPointRows,
  isMapSampled,
  MAP_INDEXES,
  type SampleSource,
  sampleSetSummary,
} from "@/lib/changeSamples";
import { downloadCsv } from "@/lib/csv";
import { useSavingTransition } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { isStepAvailable, type MapIndex } from "@/lib/workflow";
import {
  ArrowRight,
  ChevronLeft,
  CircleCheck,
  Plus,
  SquarePenIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useContext, useEffect, useRef, useState } from "react";
import { ClassSummaryTable } from "../ClassSummaryTable";
import { ConfirmDialog } from "../ConfirmDialog";
import { SampleQualityResultCard } from "../SampleQualityCard";
import {
  SummaryDownloadButton,
  SummaryEditLink,
  SummaryHeading,
} from "../SummaryField";
import { useStepNavigation } from "../useStepNavigation";
import { useTranslateOr } from "../useTranslateOr";
import { MapTag } from "./MapTag";
import { useChangeSamples } from "./useChangeSamples";
import { useMapNames } from "./useMapNames";

// What each map is: its name, period and satellite, for cards and headings.
const useMapLabels = () => {
  const {
    temporalCoverage,
    temporalCoverageUnit,
    temporalCoverage2,
    temporalCoverageUnit2,
    satelliteSource,
    satelliteSource2,
  } = useContext(MapGenerationContext);
  const locale = useLocale();
  const names = useMapNames();

  const labels: Record<
    MapIndex,
    { name: string; period: string; satellite: string }
  > = {
    1: {
      name: names.map1,
      period: periodLabel(temporalCoverage, temporalCoverageUnit, locale),
      satellite: satelliteLabelOf(satelliteSource) || satelliteSource,
    },
    2: {
      name: names.map2,
      period: periodLabel(temporalCoverage2, temporalCoverageUnit2, locale),
      satellite: satelliteLabelOf(satelliteSource2) || satelliteSource2,
    },
  };
  return labels;
};

// Identify Change has no Check Score button: a map's separability analysis
// starts by itself once its samples are stored, which happens as its
// sampling ends (End Pointing, a finished upload) or on "Save & back".
// Rendered once while step 3 is open; it shows nothing.
export const ChangeSampleAutoScore = () => {
  const { awaitingScore, scoreMaps, isBusy } = useChangeSamples();
  const awaitingKey = awaitingScore.join(",");

  useEffect(() => {
    // Not while samples are on their way to the server.
    if (awaitingScore.length === 0 || isBusy) return;
    void scoreMaps(awaitingScore);
  }, [awaitingKey, isBusy]);

  return null;
};

// One map's separability result as the automatic analysis leaves it:
// running, the result, a failure with its retry, or what is still missing.
const MapScore = ({
  mapIndex,
  mapName,
}: {
  mapIndex: MapIndex;
  mapName: string;
}) => {
  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const { scoreViews, qualities, scoreMaps, isBusy } = useChangeSamples();
  const view = scoreViews[mapIndex];
  const quality = qualities[mapIndex];

  if (view === "running") {
    return (
      <div role="status" className="flex flex-row items-center gap-x-3 py-1">
        <span className="loader sm"></span>
        <p className="font-aptos text-md font-regular leading-6 text-neutral-700">
          {t("dataTraining.sampleQualityLoading")}
        </p>
      </div>
    );
  }

  if (view === "failed") {
    return (
      <div role="alert" className="space-y-3 rounded-[12px] bg-danger-50 p-3">
        <p className="font-aptos text-md font-regular leading-6 text-danger-800">
          {t("dataTraining.sampleQualityErrorCaption")}
        </p>
        <Button
          variant="outline"
          disabled={isBusy}
          onClick={() => void scoreMaps([mapIndex])}
        >
          {t("dataTraining.sampleQualityRetry")}
        </Button>
      </div>
    );
  }

  if (view === "ready" && quality) {
    return <SampleQualityResultCard result={quality} />;
  }

  if (view === "needsTwoClasses") {
    return (
      <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-second">
        {translateOr(
          "change.scoreNeedsTwoClassesForMap",
          "The separability analysis starts once {map} has samples for at least two classes.",
          { map: mapName },
        )}
      </p>
    );
  }

  return null;
};

// The open map's score, first thing in its editor. A run that starts brings
// it into view: it starts by itself, while the user looks at the sampling
// controls further down.
export const ChangeEditorScore = () => {
  const t = useTranslations("InteractivePanel");
  const labels = useMapLabels();
  const { activeSampleMap, scoreViews, isEditorDirty } = useChangeSamples();
  const view = activeSampleMap === null ? "none" : scoreViews[activeSampleMap];
  // The score is for the samples stored for this map. Once the editor
  // differs from them (a point or a file removed) it no longer describes
  // what is on screen, so it is hidden until those changes are stored.
  const isHidden = activeSampleMap === null || view === "none" || isEditorDirty;

  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (view !== "running" || isHidden) return;
    ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [view, isHidden]);

  if (activeSampleMap === null || isHidden) return null;

  return (
    <div
      ref={ref}
      className="space-y-2 rounded-[12px] border border-neutral-400 bg-white p-3"
    >
      <SummaryHeading>{t("dataTraining.sampleQualityTitle")}</SummaryHeading>
      <MapScore
        mapIndex={activeSampleMap}
        mapName={labels[activeSampleMap].name}
      />
    </div>
  );
};

const SOURCE_KEY = {
  reference: "dataTraining.sourceReference",
  uploadAndOss: "dataTraining.sourceUploadAndOss",
  upload: "dataTraining.sourceUpload",
  oss: "dataTraining.sourceOss",
} as const satisfies Record<Exclude<SampleSource, "none">, string>;

// Step 3 of Identify Change, "your maps": one card per map with what it has
// and the way into its editor, then the score of each map and the points
// per class.
export const ChangeSamplesComponent = () => {
  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const names = useMapNames();
  const labels = useMapLabels();
  const { classArray, isAutoPointsFlow } = useContext(MapGenerationContext);
  const { markerVectorLayer, removeMarkerCursor, setSoloMap, showSamplePair } =
    useContext(MapContext);
  const {
    sampleSets,
    canEditSamples,
    isBusy,
    nextMap,
    areBothMapsSampled,
    openMap,
    scoreViews,
  } = useChangeSamples();

  // Each map's stored points are drawn on its own side of the divider. No
  // point can be added or changed here, only in a map's editor.
  const markers1 = sampleSets[1].markers;
  const markers2 = sampleSets[2].markers;
  useEffect(() => {
    removeMarkerCursor();
    setSoloMap(null);
    markerVectorLayer?.setOpacity(1);
    showSamplePair({ 1: markers1, 2: markers2 });
    return () => showSamplePair(null);
  }, [markers1, markers2, markerVectorLayer]);

  const maps = MAP_INDEXES.map((mapIndex) => {
    const set = sampleSets[mapIndex];
    return {
      mapIndex,
      ...labels[mapIndex],
      set,
      summary: sampleSetSummary(set, isAutoPointsFlow),
      isDone: isMapSampled(set),
      // Points kept from an earlier visit that were never stored.
      isDraft: !set.isSaved && set.markers.length > 0,
      scoreView: scoreViews[mapIndex],
    };
  });

  const scoredMaps = maps.filter((map) => map.scoreView !== "none");

  const classRows = classPointRows(classArray, sampleSets);

  const onDownloadCsv = () => {
    downloadCsv(
      "lulc-sample-summary.csv",
      ["ID", "Land Cover Class", "Color", names.map1, names.map2],
      classRows.map((row, index) => [
        index + 1,
        row.name,
        row.color.toUpperCase(),
        row.points[0],
        row.points[1],
      ]),
    );
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <SummaryHeading>
          {translateOr("change.yourMaps", "Your maps")}
        </SummaryHeading>
        <div className="grid grid-cols-2 items-stretch gap-x-3">
          {maps.map((map) => {
            const isNext = canEditSamples && nextMap === map.mapIndex;
            return (
              <div
                key={map.mapIndex}
                className={cn(
                  "flex min-w-0 flex-col gap-y-3 rounded-xl border bg-white p-3",
                  isNext
                    ? "border-primary-red-pink-normal ring-2 ring-primary-red-pink-normal/15"
                    : "border-neutral-400",
                )}
              >
                <div className="space-y-1">
                  <div className="flex min-w-0 flex-row items-center gap-x-2">
                    <MapTag>{map.name}</MapTag>
                    <span className="truncate font-aptos text-md font-semibold leading-6 text-text-icons-base-main">
                      {map.period}
                    </span>
                    {map.isDone && (
                      <CircleCheck
                        aria-label={translateOr(
                          "change.samplesSaved",
                          "Samples saved",
                        )}
                        className="ml-auto size-5 shrink-0 text-success-700"
                      />
                    )}
                  </div>
                  <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-second">
                    {map.satellite}
                  </p>
                </div>

                <div className="min-h-11">
                  {map.isDone && (
                    <>
                      <p className="font-noto-sans text-md font-bold leading-6 text-primary-red-pink-normal-active">
                        {t("dataTraining.pointCount", {
                          X: map.summary.totalPoints,
                        })}
                        {" · "}
                        {t("defineLUC.classCount", {
                          X: map.summary.classCount,
                        })}
                      </p>
                      {map.summary.source !== "none" && (
                        <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-second">
                          {t(SOURCE_KEY[map.summary.source])}
                        </p>
                      )}
                    </>
                  )}
                  {map.isDraft && (
                    <p className="font-aptos text-sm font-semibold leading-5 text-warning-700">
                      {translateOr(
                        "change.samplesNotSaved",
                        "{points} not saved yet",
                        {
                          points: t("dataTraining.pointCount", {
                            X: map.summary.totalPoints,
                          }),
                        },
                      )}
                    </p>
                  )}
                  {!map.isDone && !map.isDraft && (
                    <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-second">
                      {translateOr("change.noSamplesYet", "No samples yet")}
                    </p>
                  )}
                </div>

                {canEditSamples && (
                  <Button
                    variant={isNext ? "primary" : "secondary"}
                    className="mt-auto w-full gap-1.5"
                    disabled={isBusy}
                    onClick={() => openMap(map.mapIndex)}
                  >
                    {map.isDone ? (
                      <>
                        <SquarePenIcon className="size-4" />
                        {t("dataTraining.editSamples")}
                      </>
                    ) : (
                      <>
                        <Plus className="size-4" />
                        {map.isDraft
                          ? translateOr(
                              "change.continueSampling",
                              "Continue sampling",
                            )
                          : translateOr("change.addSamples", "Add samples")}
                      </>
                    )}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
        {canEditSamples && !areBothMapsSampled && (
          <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-second">
            {maps.some((map) => map.isDone) && nextMap !== null
              ? translateOr(
                  "change.samplesNeededFor",
                  "{map} still needs samples before you can continue.",
                  { map: labels[nextMap].name },
                )
              : translateOr(
                  "change.samplesNeededBoth",
                  "Both maps need samples before you can continue. Start with either one.",
                )}
          </p>
        )}
      </div>

      {scoredMaps.length > 0 && (
        <div className="space-y-2">
          <SummaryHeading>{t("dataTraining.sampleQualityTitle")}</SummaryHeading>
          {scoredMaps.map((map) => (
            <div
              key={map.mapIndex}
              className="space-y-2 rounded-xl border border-neutral-400 bg-white p-3"
            >
              <div className="flex flex-row items-center justify-between gap-x-3">
                <span className="flex min-w-0 flex-row items-center gap-x-2">
                  <MapTag>{map.name}</MapTag>
                  <span className="truncate font-aptos text-md font-semibold leading-6 text-text-icons-base-main">
                    {map.period}
                  </span>
                </span>
                <SummaryEditLink
                  label={t("dataTraining.editSamples")}
                  disabled={isBusy}
                  onClick={() => openMap(map.mapIndex)}
                />
              </div>

              <MapScore mapIndex={map.mapIndex} mapName={map.name} />
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-row items-center justify-between gap-x-3">
          <SummaryHeading>{t("defineLUC.recordedClasses")}</SummaryHeading>
          <SummaryDownloadButton
            label={t("defineLUC.downloadCsv")}
            onClick={onDownloadCsv}
          />
        </div>
        <ClassSummaryTable
          rows={classRows.map((row) => ({
            name: row.name,
            color: row.color,
            pointList: row.points,
          }))}
          pointColumns={[names.map1, names.map2]}
        />
      </div>
    </div>
  );
};

export const ChangeSamplesFooter = () => {
  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const { setStepKey, setProgressPanelIndex } = useContext(MapGenerationContext);
  const { markerVectorLayer, showSamplePair } = useContext(MapContext);
  const { isSaving, runWithSaving } = useSavingTransition();
  const { goToStep } = useStepNavigation();
  const { isBusy: isStoring, isScoring, areBothMapsSampled } =
    useChangeSamples();
  // Moving on waits for the analyses that are still running.
  const isBusy = isStoring || isScoring;
  // Step 4 still works on one map, so Identify Change ends here for now.
  const isNextStepAvailable = isStepAvailable(useWorkflow(), 4);

  const onClickNext = () => {
    markerVectorLayer?.setOpacity(0);
    showSamplePair(null);
    setProgressPanelIndex(3);
    setStepKey(PANEL_COMPONENT_KEY.LULC_PARAMS);
  };

  return (
    <>
      {!isNextStepAvailable && areBothMapsSampled && (
        <p className="px-3 pt-3 text-right font-aptos text-sm leading-5 text-neutral-500">
          {translateOr(
            "change.step4ComingNext",
            "Classifying the two maps is coming next.",
          )}
        </p>
      )}
      <div className="p-3 pt-4 gap-x-2 flex flex-row">
        <Button
          disabled={isBusy || isSaving}
          onClick={() => goToStep(2)}
          variant={"outline"}
          size={"icon"}
          className="shrink-0"
        >
          <ChevronLeft className="text-primary-pink size-4" />
        </Button>
        <Button
          onClick={() => runWithSaving(onClickNext)}
          disabled={
            !areBothMapsSampled || !isNextStepAvailable || isBusy || isSaving
          }
          variant="primary"
          className="flex-1"
        >
          {isSaving ? (
            <>
              <span className="loader sm"></span>
              {t("common.saving")}
            </>
          ) : (
            <>
              {t("common.next")}
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </div>
    </>
  );
};

// Footer of one map's editor: the way back to "your maps", with or without
// storing what was changed.
export const ChangeSampleEditorFooter = () => {
  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const labels = useMapLabels();
  const { isUpdatingTrainingData } = useContext(MapGenerationContext);
  const {
    sampleSets,
    activeSampleMap,
    isBusy,
    isEditorDirty,
    saveBlocker,
    isClearingMap,
    canSaveAndBack,
    saveAndBack,
    closeEditor,
  } = useChangeSamples();
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);

  const mapName = activeSampleMap === null ? "" : labels[activeSampleMap].name;
  // Sampling that ended (End Pointing, an upload) is stored already, so
  // there is nothing left to save: the button only goes back.
  const isAllStored =
    activeSampleMap !== null &&
    sampleSets[activeSampleMap].isSaved &&
    !isEditorDirty;

  const onClickBack = () => {
    if (isEditorDirty) {
      setIsDiscardDialogOpen(true);
      return;
    }
    closeEditor();
  };

  const hint =
    isEditorDirty && saveBlocker === "unclassified"
      ? translateOr(
          "change.unclassifiedPoints",
          "Give every point a class before saving.",
        )
      : isEditorDirty && isClearingMap
        ? translateOr(
            "change.clearMapSamples",
            "Saving now removes all samples of {map}.",
            { map: mapName },
          )
        : "";

  return (
    <>
      <ConfirmDialog
        isVisible={isDiscardDialogOpen}
        onCancel={() => setIsDiscardDialogOpen(false)}
        onConfirm={() => {
          setIsDiscardDialogOpen(false);
          closeEditor();
        }}
        title={translateOr(
          "change.discardSamplesTitle",
          "Discard changes to {map}?",
          { map: mapName },
        )}
        subtitle={translateOr(
          "change.discardSamplesDescription",
          "The samples you added or changed for {map} since it was last saved will be lost.",
          { map: mapName },
        )}
        confirmButtonCaption={translateOr(
          "change.discardSamplesConfirm",
          "Discard changes",
        )}
        cancelButtonCaption={translateOr("change.keepEditing", "Keep editing")}
      />
      {hint && (
        <p className="px-3 pt-3 text-right font-aptos text-sm leading-5 text-neutral-500">
          {hint}
        </p>
      )}
      <div className="p-3 pt-4 gap-x-2 flex flex-row">
        <Button
          disabled={isBusy}
          onClick={onClickBack}
          variant={"outline"}
          size={"icon"}
          className="shrink-0"
          aria-label={translateOr("change.backToMaps", "Back to your maps")}
          title={translateOr("change.backToMaps", "Back to your maps")}
        >
          <ChevronLeft className="text-primary-pink size-4" />
        </Button>
        <Button
          onClick={() => void saveAndBack()}
          disabled={!canSaveAndBack}
          variant="primary"
          className="flex-1"
        >
          {isUpdatingTrainingData ? (
            <>
              <span className="loader sm"></span>
              {t("common.saving")}
            </>
          ) : isAllStored ? (
            translateOr("change.backToMaps", "Back to your maps")
          ) : (
            translateOr("change.saveAndBack", "Save & back to your maps")
          )}
        </Button>
      </div>
    </>
  );
};

/** Subtitle and tag of one map's editor panel. */
export const useChangeSampleEditorTexts = () => {
  const translateOr = useTranslateOr();
  const labels = useMapLabels();
  const { activeSampleMap } = useContext(MapGenerationContext);

  if (activeSampleMap === null) return { mapName: "", description: "" };

  const { name, period } = labels[activeSampleMap];
  return {
    mapName: name,
    description: translateOr(
      "change.sampleEditorDescription",
      "Upload sample data or add points on the map for {map} ({period}). These samples are used for this map only.",
      { map: name, period },
    ),
  };
};
