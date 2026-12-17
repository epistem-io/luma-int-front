"use client";

import { Button } from "@/components/ui/button";
import { PANEL_COMPONENT_KEY, TEMPORAL_COVERAGE_ARRAY } from "@/constants";
import { GlobalContext } from "@/contexts/globalContext";
import { MapContext } from "@/contexts/mapContext";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import type { TFunction } from "@/i18n/types";
import {
  changePreviewState,
  periodLabel,
  satelliteLabelOf,
} from "@/lib/changeRules";
import { useSavingTransition } from "@/lib/hooks";
import {
  goToChangeCompositeEditFlow,
  resetAreaScopingData,
  resetChangeTimePeriodData,
} from "@/lib/interactivePanelFlowHelper";
import {
  getTemporalPeriodText,
  getTemporalRangeDateEnd,
  getTemporalRangeDateStart,
  getTemporalRangeText,
  numberThousandSeparator,
} from "@/lib/utils";
import type { MapIndex } from "@/lib/workflow";
import { ArrowRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { type ReactNode, useContext, useState } from "react";
import { AreaScopingSummary } from "../AreaScopingSummary";
import { ConfirmDialog } from "../ConfirmDialog";
import { MosaicSummary } from "../MosaicSummary";
import { SummaryHeading } from "../SummaryField";
import { useStepNavigation } from "../useStepNavigation";
import { useBasicInformationLabels } from "../useSummaryLabels";
import { useTranslateOr } from "../useTranslateOr";
import { MapSummaryColumn, MapSummaryColumns } from "./MapColumns";
import { MapTag } from "./MapTag";
import { useMapNames } from "./useMapNames";

// A summary part with the edit pencil and its "are you sure" dialog, as on
// Generate Map's confirm screen.
const EditableBlock = ({
  heading,
  isEditing,
  onClickEdit,
  children,
}: {
  heading: ReactNode;
  isEditing: boolean;
  onClickEdit: () => void;
  children: ReactNode;
}) => {
  const t = useTranslations("InteractivePanel");
  const [isConfirmModalVisible, setIsConfirmModalVisible] = useState(false);

  return (
    <>
      <div className="space-y-3 relative">
        <SummaryHeading>{heading}</SummaryHeading>
        {children}
        {isEditing && (
          <Button
            variant={"ghost"}
            className="absolute top-0 right-0 p-1 rounded-full cursor-pointer"
            size={"icon"}
            onClick={() => setIsConfirmModalVisible(true)}
          >
            <Image
              src="/svgs/fa-edit.svg"
              alt="edit"
              width={18}
              height={16}
              className="h-4 w-4.5"
            />
          </Button>
        )}
      </div>

      <ConfirmDialog
        isVisible={isConfirmModalVisible}
        onCancel={() => setIsConfirmModalVisible(false)}
        onConfirm={() => {
          setIsConfirmModalVisible(false);
          onClickEdit();
        }}
        title={t("common.changeInput")}
        subtitle={t("common.confirmSubtitle")}
        confirmButtonCaption={t("common.changeInput")}
        cancelButtonCaption={t("common.cancelChangeInput")}
      />
    </>
  );
};

// Step 1's confirm screen for Identify Change: the shared area, then the
// period and the satellite of each map side by side, then one composite
// card per map once the composites are shown.
export const ChangeBasicInformationSummaryComponent = () => {
  const mapContext = useContext(MapContext);
  const {
    isPreviewingMosaic,
    isPreviewingMosaic2,
    mosaicFailedMaps,
    resetMosaicLayer,
  } = mapContext;

  const mapGenerationContext = useContext(MapGenerationContext);
  const {
    areaScopingPolygonArea,
    temporalCoverage,
    temporalCoverageUnit,
    temporalCoverage2,
    temporalCoverageUnit2,
    satelliteSource,
    satelliteSource2,
    maximumCloudCover,
    maximumCloudCover2,
    isBasicInformationChangeInput,
    hasLeftStep1,
  } = mapGenerationContext;

  // Nothing is editable while viewed from Your Map; after the first Next to
  // step 2 only the satellite part stays editable.
  const { isViewOnly } = useStepNavigation();
  const canEditSatellite = isBasicInformationChangeInput && !isViewOnly;
  const canEditAreaAndPeriod = canEditSatellite && !hasLeftStep1;

  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const locale = useLocale();
  const names = useMapNames();
  const { spatialResolutionLabel, inputMethodLabel, locationLabel } =
    useBasicInformationLabels();

  const periodFields = (coverage: string, unit: string) => [
    {
      label: t("basicInformation.temporalResolution"),
      value:
        TEMPORAL_COVERAGE_ARRAY.find((item) => item.value === coverage)
          ?.labelFunction(t as TFunction) || "Error",
    },
    {
      label: t("basicInformation.specificPeriod"),
      value: getTemporalPeriodText(coverage, unit),
    },
    {
      label: t("basicInformation.satelliteInputDateRange"),
      value: getTemporalRangeText(coverage, unit, locale),
      wide: true,
    },
  ];

  const satelliteFields = (satellite: string, cloud: number) => [
    {
      label: t("basicInformation.satellite"),
      value: satelliteLabelOf(satellite) || satellite,
    },
    { label: t("basicInformation.cloudCoverage"), value: `${cloud}%` },
  ];

  const maps: {
    mapIndex: MapIndex;
    name: string;
    period: string;
    hasComposite: boolean;
  }[] = [
    {
      mapIndex: 1,
      name: names.map1,
      period: periodLabel(temporalCoverage, temporalCoverageUnit, locale),
      hasComposite: isPreviewingMosaic,
    },
    {
      mapIndex: 2,
      name: names.map2,
      period: periodLabel(temporalCoverage2, temporalCoverageUnit2, locale),
      hasComposite: isPreviewingMosaic2,
    },
  ];
  const hasCompositeResult =
    isPreviewingMosaic || isPreviewingMosaic2 || mosaicFailedMaps.length > 0;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <p className="font-noto-sans text-xl font-bold leading-7 tracking-[-0.2px] text-text-icons-base-main">
          {t("basicInformation.summaryOfBasicInformation")}
        </p>
        <div className="p-3 rounded-xl border-[1.5px] border-dashed border-primary-pink/40 bg-primary-red-pink-light space-y-4">
          <AreaScopingSummary
            heading={
              <span className="flex flex-row flex-wrap items-center gap-x-2">
                {t("basicInformation.areaOfInterest")}
                <MapTag>{names.map1And2}</MapTag>
              </span>
            }
            areaSizeString={`${numberThousandSeparator(areaScopingPolygonArea.toFixed(0))} Ha`}
            spatialResolutionString={spatialResolutionLabel}
            inputMethodString={inputMethodLabel}
            locationString={locationLabel}
            accordion={false}
            isEditing={canEditAreaAndPeriod}
            onClickEdit={() => {
              resetAreaScopingData({ mapContext, mapGenerationContext });
              resetMosaicLayer();
            }}
          />
          <div className="h-px w-full bg-primary-pink/25" />
          <EditableBlock
            heading={t("basicInformation.yourSelectedTimePeriod")}
            isEditing={canEditAreaAndPeriod}
            onClickEdit={() => {
              resetChangeTimePeriodData({ mapContext, mapGenerationContext });
              resetMosaicLayer();
            }}
          >
            <MapSummaryColumns
              left={
                <MapSummaryColumn
                  tag={names.map1}
                  fields={periodFields(temporalCoverage, temporalCoverageUnit)}
                />
              }
              right={
                <MapSummaryColumn
                  tag={names.map2}
                  fields={periodFields(
                    temporalCoverage2,
                    temporalCoverageUnit2,
                  )}
                />
              }
            />
          </EditableBlock>
          <div className="h-px w-full bg-primary-pink/25" />
          <EditableBlock
            heading={t("basicInformation.satelliteComposite")}
            isEditing={canEditSatellite}
            onClickEdit={() => {
              goToChangeCompositeEditFlow({ mapContext, mapGenerationContext });
              resetMosaicLayer();
            }}
          >
            <MapSummaryColumns
              left={
                <MapSummaryColumn
                  tag={names.map1}
                  fields={satelliteFields(satelliteSource, maximumCloudCover)}
                />
              }
              right={
                <MapSummaryColumn
                  tag={names.map2}
                  fields={satelliteFields(satelliteSource2, maximumCloudCover2)}
                />
              }
            />
          </EditableBlock>
        </div>
      </div>
      {hasCompositeResult && !isBasicInformationChangeInput && (
        <div className="space-y-2">
          <p className="font-noto-sans text-xl font-semibold leading-7 tracking-[-0.2px] text-text-icons-base-main">
            {t("basicInformation.compositeSummaryTitle")}
          </p>
          <div className="grid grid-cols-2 items-start gap-x-3">
            {maps.map((map) => (
              <div
                key={map.mapIndex}
                className="min-w-0 rounded-xl border border-neutral-400 bg-white p-3"
              >
                {map.hasComposite ? (
                  <MosaicSummary
                    mapIndex={map.mapIndex}
                    compact
                    title={
                      <span className="flex min-w-0 flex-row items-center gap-x-2">
                        <MapTag>{map.name}</MapTag>
                        <span className="truncate font-aptos text-md font-semibold leading-6 text-text-icons-base-main">
                          {map.period}
                        </span>
                      </span>
                    }
                  />
                ) : (
                  <div className="space-y-2">
                    <MapTag>{map.name}</MapTag>
                    {mosaicFailedMaps.includes(map.mapIndex) && (
                      <p
                        role="alert"
                        className="font-aptos text-sm font-regular leading-5 text-danger-600"
                      >
                        {translateOr(
                          "change.mosaicFailedForMap",
                          "The composite for {map} could not be loaded. Change its period or cloud cover and preview again.",
                          { map: map.name },
                        )}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const ChangeBasicInformationSummaryFooter = () => {
  const {
    setStepKey,
    isBasicInformationChangeInput,
    setIsBasicInformationChangeInput,
    setProgressPanelIndex,
    temporalCoverage,
    temporalCoverageUnit,
    temporalCoverage2,
    temporalCoverageUnit2,
    spatialResolution,
    satelliteSource,
    satelliteSource2,
    maximumCloudCover,
    maximumCloudCover2,
    setHasLeftStep1,
  } = useContext(MapGenerationContext);

  const {
    isPreviewingMosaic,
    isPreviewingMosaic2,
    isMosaicLoading,
    isMosaicLoading2,
    getMosaicMap,
  } = useContext(MapContext);

  const { sessionId } = useContext(GlobalContext);

  const t = useTranslations("InteractivePanel");
  const { isSaving, runWithSaving } = useSavingTransition();

  const previewState = changePreviewState({
    isLoading1: isMosaicLoading,
    isLoading2: isMosaicLoading2,
    isPreviewing1: isPreviewingMosaic,
    isPreviewing2: isPreviewingMosaic2,
  });
  const isLoading = previewState === "loading";
  const isReady = previewState === "ready";
  const isNextDisabled = isBasicInformationChangeInput || isLoading || isSaving;

  const onCancelClick = () => {
    setIsBasicInformationChangeInput(!isBasicInformationChangeInput);
  };

  const onNextClick = () => {
    // Step 2 opens only once both maps have their composite.
    if (isReady) {
      runWithSaving(() => {
        setHasLeftStep1(true);
        setStepKey(PANEL_COMPONENT_KEY.DEFINE_LUC);
        setProgressPanelIndex(1);
      });
      return;
    }

    // Both maps are requested at the same time. A map that already shows
    // its composite (the other one failed) is not requested again.
    if (!isPreviewingMosaic) {
      void getMosaicMap({
        sessionId,
        startDate: getTemporalRangeDateStart(
          temporalCoverage,
          temporalCoverageUnit,
        ),
        endDate: getTemporalRangeDateEnd(temporalCoverage, temporalCoverageUnit),
        landsatVersion: satelliteSource,
        cloudCover: maximumCloudCover,
        spatialResolution,
        mapIndex: 1,
      });
    }
    if (!isPreviewingMosaic2) {
      void getMosaicMap({
        sessionId,
        startDate: getTemporalRangeDateStart(
          temporalCoverage2,
          temporalCoverageUnit2,
        ),
        endDate: getTemporalRangeDateEnd(
          temporalCoverage2,
          temporalCoverageUnit2,
        ),
        landsatVersion: satelliteSource2,
        cloudCover: maximumCloudCover2,
        spatialResolution,
        mapIndex: 2,
      });
    }
  };

  return (
    <div className="grid grid-cols-2 p-3 pt-4 gap-x-4">
      <Button
        onClick={onCancelClick}
        disabled={isLoading}
        variant="secondary"
      >
        {isBasicInformationChangeInput
          ? t("common.changeInputCancelFooter")
          : t("common.changeInput")}
      </Button>
      <Button onClick={onNextClick} disabled={isNextDisabled} variant="primary">
        {isReady && isSaving && (
          <>
            <span className="loader sm"></span>
            {t("common.saving")}
          </>
        )}
        {isReady && !isSaving && (
          <>
            {t("common.next")}
            <ArrowRight className="size-4" />
          </>
        )}
        {!isReady && isLoading && (
          <div className="w-full h-10 flex flex-row justify-center items-center">
            <span className="loader sm"></span>
          </div>
        )}
        {!isReady && !isLoading && t("basicInformation.previewMosaicMap")}
      </Button>
    </div>
  );
};
