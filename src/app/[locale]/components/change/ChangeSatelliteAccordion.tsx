"use client";

import {
  AccordionContent,
  AccordionFullTrigger,
  AccordionItem,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  BASIC_INFORMATION_ACCORDION_TYPE,
  getAvailableSatelliteOptionsByYearRange,
} from "@/constants";
import { MapContext } from "@/contexts/mapContext";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import {
  haveSatelliteSettingsChanged,
  isSameSatelliteFamily,
  isSatelliteAvailable,
  map2SettingsFromMap1,
  periodLabel,
  prefilledSatellites,
  satelliteLabelOf,
} from "@/lib/changeRules";
import { getTemporalYearRange } from "@/lib/utils";
import { ChevronDown, Copy, Lightbulb } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useContext, useEffect, useState } from "react";
import {
  HintBox,
  SectionTitle,
  SummaryBox,
  SummaryChangeLink,
} from "../SummaryField";
import { useTranslateOr } from "../useTranslateOr";
import {
  MapPairHeader,
  MapSummaryColumn,
  MapSummaryColumns,
} from "./MapColumns";
import { SatelliteFields } from "./SatelliteFields";
import { useMapNames } from "./useMapNames";

// Identify Change's satellite imagery: a source and a cloud limit per map,
// set together. Both maps have to use one satellite family, otherwise the
// difference between sensors would show up as land change.
export const ChangeSatelliteAccordion = () => {
  const {
    isEditingSatelliteComposite,
    setIsEditingSatelliteComposite,
    temporalCoverage,
    temporalCoverageUnit,
    temporalCoverage2,
    temporalCoverageUnit2,
    satelliteSource,
    setSatelliteSource,
    maximumCloudCover,
    setMaximumCloudCover,
    satelliteSource2,
    setSatelliteSource2,
    maximumCloudCover2,
    setMaximumCloudCover2,
    spatialResolution,
  } = useContext(MapGenerationContext);

  const { resetMosaicLayer } = useContext(MapContext);

  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const locale = useLocale();
  const names = useMapNames();

  const years1 = getTemporalYearRange(temporalCoverage, temporalCoverageUnit);
  const years2 = getTemporalYearRange(temporalCoverage2, temporalCoverageUnit2);
  const options1 = years1
    ? getAvailableSatelliteOptionsByYearRange(
        years1[0],
        years1[1],
        spatialResolution,
      )
    : [];
  const options2 = years2
    ? getAvailableSatelliteOptionsByYearRange(
        years2[0],
        years2[1],
        spatialResolution,
      )
    : [];

  // Saved: the section shows its summary instead of the form. A saved
  // satellite that no longer fits its map's period or the resolution (both
  // can change after it was saved) puts the form back.
  const isDone =
    !isEditingSatelliteComposite &&
    isSatelliteAvailable(satelliteSource, years1, spatialResolution) &&
    isSatelliteAvailable(satelliteSource2, years2, spatialResolution) &&
    isSameSatelliteFamily(satelliteSource, satelliteSource2);

  const [satellite1, setSatellite1] = useState(satelliteSource);
  const [cloud1, setCloud1] = useState(maximumCloudCover);
  const [satellite2, setSatellite2] = useState(satelliteSource2);
  const [cloud2, setCloud2] = useState(maximumCloudCover2);

  useEffect(() => {
    setSatellite1(satelliteSource);
    setCloud1(maximumCloudCover);
    setSatellite2(satelliteSource2);
    setCloud2(maximumCloudCover2);
  }, [
    satelliteSource,
    maximumCloudCover,
    satelliteSource2,
    maximumCloudCover2,
    isEditingSatelliteComposite,
  ]);

  // Luma fills in a recommended satellite for each map, and replaces one
  // that its map's period does not have.
  const periodsKey = `${years1?.join("-")}|${years2?.join("-")}|${spatialResolution}`;
  useEffect(() => {
    const filled = prefilledSatellites({
      satelliteSource1: satellite1,
      satelliteSource2: satellite2,
      years1,
      years2,
      spatialResolution,
    });
    if (filled.satelliteSource1 !== satellite1) {
      setSatellite1(filled.satelliteSource1);
    }
    if (filled.satelliteSource2 !== satellite2) {
      setSatellite2(filled.satelliteSource2);
    }
  }, [periodsKey, satellite1, satellite2]);

  const areBothChosen = !!satellite1 && !!satellite2;
  const isFamilyMixed =
    areBothChosen && !isSameSatelliteFamily(satellite1, satellite2);
  const isSubmitDisabled = !areBothChosen || isFamilyMixed;

  const onUseMap1Settings = () => {
    const copied = map2SettingsFromMap1({
      satelliteSource1: satellite1,
      maximumCloudCover1: cloud1,
      years2,
      spatialResolution,
    });
    setSatellite2(copied.satelliteSource);
    setCloud2(copied.maximumCloudCover);
  };

  const onSave = () => {
    // Composites made from other satellite settings (they are back on the
    // map after a resume) no longer show what is saved here.
    const next = {
      satelliteSource1: satellite1,
      maximumCloudCover1: cloud1,
      satelliteSource2: satellite2,
      maximumCloudCover2: cloud2,
    };
    const saved = {
      satelliteSource1: satelliteSource,
      maximumCloudCover1: maximumCloudCover,
      satelliteSource2,
      maximumCloudCover2,
    };
    if (haveSatelliteSettingsChanged(saved, next)) resetMosaicLayer();
    setSatelliteSource(satellite1);
    setMaximumCloudCover(cloud1);
    setSatelliteSource2(satellite2);
    setMaximumCloudCover2(cloud2);
    setIsEditingSatelliteComposite(false);
  };

  const sameFamilyHint = translateOr(
    "change.sameFamilyHint",
    "Both maps must use the same type of satellite. If Map 1 uses Landsat, Map 2 can't use Sentinel-2, and the other way around. This stops differences between satellites from showing up as land change.",
  );

  const summaryFields = (satellite: string, cloud: number) => [
    {
      label: t("satelliteComposite.satellite"),
      value: satelliteLabelOf(satellite) || satellite,
    },
    { label: t("satelliteComposite.cloudCoverage"), value: `${cloud}%` },
  ];

  return (
    <AccordionItem
      value={BASIC_INFORMATION_ACCORDION_TYPE.COMPOSITE}
      className="rounded-xl border border-neutral-400 bg-white pb-3 last:border-b "
    >
      <AccordionFullTrigger
        icon={
          <ChevronDown className="h-5 w-5 shrink-0 text-primary-pink transition-transform duration-200" />
        }
        className="hover:no-underline p-3 pb-0"
      >
        <SectionTitle
          title={t("satelliteComposite.satelliteComposite")}
          isDone={isDone}
        />
      </AccordionFullTrigger>
      <AccordionContent className="mt-2 space-y-4 px-3 pb-0">
        {isDone ? (
          <SummaryBox className="mt-3">
            <MapSummaryColumns
              left={
                <MapSummaryColumn
                  tag={names.map1}
                  fields={summaryFields(satelliteSource, maximumCloudCover)}
                />
              }
              right={
                <MapSummaryColumn
                  tag={names.map2}
                  fields={summaryFields(satelliteSource2, maximumCloudCover2)}
                />
              }
            />
            {/* Reopens the form with the saved values. */}
            <SummaryChangeLink
              label={t("common.changeInput")}
              onClick={() => setIsEditingSatelliteComposite(true)}
            />
          </SummaryBox>
        ) : (
          <>
            <p className="font-aptos text-md font-regular leading-6 text-neutral-700">
              {translateOr(
                "change.satelliteDescription",
                "Choose the satellite imagery and maximum cloud cover for each map. Luma has filled in recommended settings for each year, and you can change them if needed.",
              )}
            </p>
            {isFamilyMixed ? (
              <div
                role="alert"
                className="flex flex-row gap-x-2 rounded-r-md border-l-2 border-danger-600 bg-red-50 px-3 py-2"
              >
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-danger-600" />
                <p className="font-aptos text-xs leading-4.5 text-danger-600">
                  {sameFamilyHint}
                </p>
              </div>
            ) : (
              <HintBox>{sameFamilyHint}</HintBox>
            )}
            <MapPairHeader
              items={[
                {
                  tag: names.map1,
                  text: periodLabel(
                    temporalCoverage,
                    temporalCoverageUnit,
                    locale,
                  ),
                },
                {
                  tag: names.map2,
                  text: periodLabel(
                    temporalCoverage2,
                    temporalCoverageUnit2,
                    locale,
                  ),
                },
              ]}
            />
            <div className="grid grid-cols-2 items-start gap-x-4">
              <SatelliteFields
                mapName={names.map1}
                showLabels
                options={options1}
                satellite={satellite1}
                onSatelliteChange={setSatellite1}
                cloudCoverage={cloud1}
                onCloudCoverageChange={setCloud1}
                isSatelliteDisabled={years1 === null}
                hasNoSatellite={years1 !== null && options1.length === 0}
              />
              <SatelliteFields
                mapName={names.map2}
                showLabels={false}
                options={options2}
                satellite={satellite2}
                onSatelliteChange={setSatellite2}
                cloudCoverage={cloud2}
                onCloudCoverageChange={setCloud2}
                isSatelliteDisabled={years2 === null}
                hasNoSatellite={years2 !== null && options2.length === 0}
              />
            </div>
            <button
              type="button"
              disabled={!satellite1 || years2 === null}
              onClick={onUseMap1Settings}
              className="flex cursor-pointer flex-row items-center gap-x-1.5 font-aptos text-sm font-semibold leading-5 text-primary-red-pink-normal hover:text-primary-red-pink-normal-active disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Copy className="size-4" />
              {translateOr(
                "change.useMap1Settings",
                "Use Map 1 settings for Map 2",
              )}
            </button>
            <Button
              type="button"
              disabled={isSubmitDisabled}
              variant={"primary"}
              onClick={onSave}
            >
              {translateOr(
                "change.setSatelliteBoth",
                "Set satellite imagery for both maps",
              )}
            </Button>
          </>
        )}
      </AccordionContent>
    </AccordionItem>
  );
};
