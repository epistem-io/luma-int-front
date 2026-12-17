"use client";

import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  AREA_SCOPING_POLYGON_AREA_LIMIT,
  PANEL_COMPONENT_KEY,
} from "@/constants";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import { isChangeStep1Complete } from "@/lib/changeRules";
import { useTranslations } from "next-intl";
import { useContext } from "react";
import { AreaScopingAccordion } from "../AreaScopingAccordion";
import { ChangeSatelliteAccordion } from "./ChangeSatelliteAccordion";
import { ChangeTimePeriodAccordion } from "./ChangeTimePeriodAccordion";

// Step 1 of Identify Change: one area, then a period and a satellite for
// each of the two maps.
export const ChangeBasicInformationComponent = () => {
  const { basicInformationOpenAccordion, setBasicInformationOpenAccordion } =
    useContext(MapGenerationContext);

  return (
    <Accordion
      value={basicInformationOpenAccordion}
      onValueChange={setBasicInformationOpenAccordion}
      type="single"
      collapsible
      className="space-y-4"
    >
      <AreaScopingAccordion />
      <ChangeTimePeriodAccordion />
      <ChangeSatelliteAccordion />
    </Accordion>
  );
};

export const ChangeBasicInformationFooter = () => {
  const {
    temporalCoverage,
    temporalCoverageUnit,
    temporalCoverage2,
    temporalCoverageUnit2,
    setStepKey,
    polygonData,
    areaScopingPolygonArea,
    satelliteSource,
    satelliteSource2,
    spatialResolution,
    isEditingSatelliteComposite,
  } = useContext(MapGenerationContext);

  const t = useTranslations("InteractivePanel");

  const isNextDisabled = !isChangeStep1Complete({
    hasArea:
      !!polygonData && areaScopingPolygonArea < AREA_SCOPING_POLYGON_AREA_LIMIT,
    temporalCoverage1: temporalCoverage,
    temporalCoverageUnit1: temporalCoverageUnit,
    temporalCoverage2,
    temporalCoverageUnit2,
    satelliteSource1: satelliteSource,
    satelliteSource2,
    spatialResolution,
    isEditingSatellite: isEditingSatelliteComposite,
  });

  return (
    <div className="flex flex-row justify-end p-3 pt-2">
      <Button
        onClick={() => {
          setStepKey(PANEL_COMPONENT_KEY.BASIC_INFORMATION_SUMMARY);
        }}
        disabled={isNextDisabled}
        variant="primary"
        className="w-39.25"
      >
        {t("common.next")}
      </Button>
    </div>
  );
};
