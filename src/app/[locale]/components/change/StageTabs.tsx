"use client";

import { cn } from "@/lib/utils";
import { useTranslateOr } from "../useTranslateOr";

const STAGES = [
  { letter: "A", key: "changeStages.bitemporal", fallback: "Bitemporal Map Generation" },
  { letter: "B", key: "changeStages.consistency", fallback: "Consistency Check" },
  { letter: "C", key: "changeStages.detect", fallback: "Detect Change" },
  { letter: "D", key: "changeStages.analyze", fallback: "Analyze Change" },
] as const;

// The four stages of Identify Change. Only A exists so far; B-D are shown
// so the whole path is visible, and cannot be opened.
export const StageTabs = () => {
  const translateOr = useTranslateOr();
  const comingSoon = translateOr("pageTabs.comingSoon", "Coming soon");

  return (
    <div
      className="flex flex-row gap-x-1.5 p-1.5 rounded-[10px] w-full bg-[#313131]"
      style={{ boxShadow: "0 0 4px 0 rgba(0, 0, 0, 0.25)" }}
    >
      {STAGES.map((stage, index) => {
        const isActive = index === 0;
        const label = translateOr(stage.key, stage.fallback);

        return (
          <div
            key={stage.letter}
            aria-current={isActive ? "step" : undefined}
            aria-disabled={isActive ? undefined : true}
            title={isActive ? label : `${label} — ${comingSoon}`}
            className={cn(
              "flex flex-row items-center gap-2 rounded-md py-1 px-2 min-w-0",
              isActive
                ? "shrink-0 bg-gray-500 text-text-icons-on-color"
                : "flex-1 text-neutrals-400 cursor-not-allowed",
            )}
          >
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded font-roboto text-sm font-semibold leading-none",
                isActive ? "bg-white/15" : "bg-white/10",
              )}
            >
              {stage.letter}
            </span>
            <span className="truncate font-noto-sans text-base font-semibold leading-7 tracking-[-0.16px]">
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
};
