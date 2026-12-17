"use client";

import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { useState } from "react";

const LABEL_CLS =
  "font-aptos text-sm font-regular leading-5 text-text-icons-base-main";
const CLOUD_TICKS = [0, 50, 100];

interface Props {
  /** The map's name, read out with each control. */
  mapName: string;
  /** The first column shows the field labels; the second keeps their space. */
  showLabels: boolean;
  options: { value: string; label: string }[];
  satellite: string;
  onSatelliteChange: (value: string) => void;
  cloudCoverage: number;
  onCloudCoverageChange: (value: number) => void;
  /** No period yet, so there is nothing to choose from. */
  isSatelliteDisabled: boolean;
  /** The period and resolution have no imagery at all. */
  hasNoSatellite: boolean;
}

// One map's satellite source and maximum cloud cover. Same controls as
// Generate Map's SateliteCompositeAccordion, one column wide.
export const SatelliteFields = ({
  mapName,
  showLabels,
  options,
  satellite,
  onSatelliteChange,
  cloudCoverage,
  onCloudCoverageChange,
  isSatelliteDisabled,
  hasNoSatellite,
}: Props) => {
  const t = useTranslations("InteractivePanel");
  const [isSliding, setIsSliding] = useState(false);
  const [hasSlid, setHasSlid] = useState(false);

  const isAtMin = cloudCoverage <= 0;
  const isAtMax = cloudCoverage >= 100;
  const tooltipPositionClassName = isAtMin
    ? "translate-x-0"
    : isAtMax
      ? "-translate-x-full"
      : "-translate-x-1/2";
  const sliderColor = hasSlid
    ? "border-primary-pink bg-primary-pink"
    : "border-[#F2D0DD] bg-[#FFE3ED]";
  const satelliteLabel = t("satelliteComposite.satellite");
  const cloudLabel = t("satelliteComposite.cloudCoverage");

  return (
    <div className="min-w-0 space-y-5">
      <Field className="space-y-2">
        <p
          aria-hidden={!showLabels}
          className={cn(LABEL_CLS, !showLabels && "invisible")}
        >
          {satelliteLabel}
        </p>
        <Select
          disabled={isSatelliteDisabled}
          value={satellite}
          onValueChange={onSatelliteChange}
        >
          <SelectTrigger
            aria-label={`${mapName}: ${satelliteLabel}`}
            className="w-full bg-white"
          >
            <SelectValue
              placeholder={t("satelliteComposite.selectSatellitePlaceholder")}
            />
          </SelectTrigger>
          <SelectContent position="item-aligned">
            {options.map((option) => (
              <SelectItem
                key={option.value}
                value={option.value}
                className="capitalize"
              >
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasNoSatellite && (
          <p className="font-aptos text-sm font-regular leading-5 text-danger-600">
            {t("satelliteComposite.noSatelliteForResolution")}
          </p>
        )}
      </Field>
      <Field className="space-y-2.5">
        <p
          aria-hidden={!showLabels}
          className={cn(LABEL_CLS, !showLabels && "invisible")}
        >
          {cloudLabel}
        </p>
        <div className="relative mt-1 px-0">
          {isSliding && (
            <div
              className={`pointer-events-none absolute -top-9 z-10 rounded-md bg-primary px-2 py-1 font-aptos text-xs font-bold leading-4 text-white shadow-sm ${tooltipPositionClassName}`}
              style={{ left: `${cloudCoverage}%` }}
            >
              {cloudCoverage}%
            </div>
          )}
          <Slider
            aria-label={`${mapName}: ${cloudLabel}`}
            step={10}
            value={[cloudCoverage]}
            min={0}
            max={100}
            trackBgColor="bg-neutral-300"
            rangeBgColor={sliderColor}
            thumbBgColor={sliderColor}
            onValueChange={(value) => {
              onCloudCoverageChange(value[0] ?? 0);
              setIsSliding(true);
              setHasSlid(true);
            }}
            onValueCommit={() => setIsSliding(false)}
            onPointerDown={() => setIsSliding(true)}
            onPointerUp={() => setIsSliding(false)}
            onPointerLeave={() => setIsSliding(false)}
          />
        </div>
        <div className="relative mt-1 h-5">
          {CLOUD_TICKS.map((tick) => (
            <p
              key={tick}
              className={`absolute top-0 font-aptos text-sm font-bold leading-5 text-primary-pink ${
                tick === 0
                  ? "translate-x-0"
                  : tick === 100
                    ? "-translate-x-full"
                    : "-translate-x-1/2"
              }`}
              style={{ left: `${tick}%` }}
            >
              {tick}
            </p>
          ))}
        </div>
      </Field>
    </div>
  );
};
