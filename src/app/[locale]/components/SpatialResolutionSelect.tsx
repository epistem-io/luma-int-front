import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useTranslations } from "next-intl";
import { HintBox, hintBold } from "./SummaryField";
import { useContext } from "react";
import { useWorkflow } from "@/contexts/workflowContext";
import { sentinel2StartYear } from "@/lib/changeRules";
import { useTranslateOr } from "./useTranslateOr";

const SPATIAL_RESOLUTION_OPTIONS = [
  {
    id: "spatial-resolution-item-10",
    value: "10",
    labelKey: "areaScoping.10x10m2",
  },
  {
    id: "spatial-resolution-item-1",
    value: "30",
    labelKey: "areaScoping.30x30m2",
  },
  {
    id: "spatial-resolution-item-3",
    value: "100",
    labelKey: "areaScoping.100x100m2",
  },
] as const;

export const SpatialResolutionSelect = () => {
  const t = useTranslations("InteractivePanel");
  const { spatialResolution, setSpatialResolution } =
    useContext(MapGenerationContext);
  const workflow = useWorkflow();
  const translateOr = useTranslateOr();
  const isDisabled = false;
  return (
    <div className="p-0 rounded-xl space-y-2 bg-white">
      <div className="">
        <p className="font-noto-sans text-xl font-bold leading-7 tracking-[-0.2px] text-text-icons-base-main">
          {t("areaScoping.spatialResolution")}:
        </p>
        <p className="text-l-regular text-text-icons-base-third">
          {t("areaScoping.spatialResolutionSubtitle")}
        </p>
      </div>
      <div className="">
        <RadioGroup
          disabled={isDisabled}
          className="flex flex-row flex-wrap justify-between gap-x-6 gap-y-2"
          value={spatialResolution}
          onValueChange={setSpatialResolution}
        >
          {SPATIAL_RESOLUTION_OPTIONS.flat().map((option) => (
            <div key={option.id} className="flex flex-row items-center gap-x-2">
              <RadioGroupItem
                id={option.id}
                value={option.value}
                className="border-text-icons-base-second data-[state=checked]:border-primary-pink data-[state=checked]:text-primary-pink"
                indicatorClassName="fill-primary-pink"
              />
              <Label
                htmlFor={option.id}
                className="font-aptos text-md font-semibold leading-6 text-text-icons-base-main"
              >
                {t(option.labelKey)}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </div>
      {/* Which step 2 classification each resolution allows (the default
          scheme is only offered at 100 m, see DefineLUCComponent). */}
      <HintBox>
        {workflow === "change"
          ? // Two maps share the resolution, so 10 m limits both periods.
            translateOr(
              "change.resolutionHint",
              "Default Classification in Step 2 is only available at 100 m × 100 m. 10 m uses Sentinel-2, which starts in {year}, so both maps then need a year from {year} onward.",
              { year: sentinel2StartYear() },
            )
          : t.rich("areaScoping.resolutionClassificationHint", {
              b: hintBold,
              defaultName: t("defineLUC.useDefaultScheme"),
              ownName: t("defineLUC.classifyOwnTemplate"),
              resolution: t("areaScoping.100x100m2"),
            })}
      </HintBox>
    </div>
  );
};
