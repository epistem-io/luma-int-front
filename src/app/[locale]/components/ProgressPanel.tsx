"use client";

import { Button } from "@/components/ui/button";
import Image from "next/image";
import { StepBar } from "./StepBar";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import { useContext } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { panelWidthClass } from "@/lib/panelWidth";
import { useWorkflow } from "@/contexts/workflowContext";
import { StageTabs } from "./change/StageTabs";

export const ProgressPanel = () => {
  const { progressPanelIndex } = useContext(MapGenerationContext);
  const workflow = useWorkflow();
  const t = useTranslations("InteractivePanel");

  return (
    <div
      className={cn(
        "bg-content-gray rounded-2xl p-4 border-[1.5px] border-[#605E5E]",
        panelWidthClass(workflow, progressPanelIndex),
      )}
      style={{
        boxShadow: "0 0 8px 0 rgba(0, 0, 0, 0.08)",
      }}
    >
      <div className="space-y-7.5">
        {workflow === "change" ? (
          <StageTabs />
        ) : (
        <div
          className="flex flex-row justify-between gap-x-2 p-1.5 rounded-[10px] w-full bg-[#313131]"
          style={{
            boxShadow: "0 0 4px 0 rgba(0, 0, 0, 0.25)",
          }}
        >
          <Button
            disabled
            className="py-1 px-3 flex flex-row gap-2 items-center bg-gray-500 hover:cursor-pointer disabled:bg-gray-500 disabled:opacity-100 rounded-md min-w-0 shrink"
          >
            <Image
              src="/svgs/map.svg"
              alt="map"
              width={24}
              height={24}
              className="h-6 aspect-square text-text-icons-on-color! shrink-0"
            />
            <p className="font-noto-sans text-xl font-semibold leading-7 tracking-[-0.2px] truncate">
              {t("finalSummary.generateLULCMap")}
            </p>
          </Button>
          <Button className="py-1 px-1 aspect-square flex flex-row gap-2 items-center bg-[#313131] hover:cursor-pointer">
            <Image
              src="/svgs/search-map.svg"
              alt="search-map"
              width={24}
              height={24}
              className="size-6 aspect-square text-text-icons-on-color!"
            />
          </Button>
          <Button className="py-1 px-1 aspect-square flex flex-row gap-2 items-center bg-[#313131] hover:cursor-pointer">
            <Image
              src="/svgs/share.svg"
              alt="share"
              width={24}
              height={24}
              className="h-6 aspect-square text-text-icons-on-color!"
            />
          </Button>
        </div>
        )}
        {/* <StepBar stepIndex={progressPanelIndex} /> */}
        <StepBar />
      </div>
    </div>
  );
};
