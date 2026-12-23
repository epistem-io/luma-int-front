"use client";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AlertCircleIcon, BadgeCheck } from "lucide-react";
import Image from "next/image";

interface Props {
  title: string;
  /** Shown under the title of the full (not compact) banner. */
  caption: string;
  buttonLabel: string;
  onClick: () => void;
  disabled: boolean;
  isBusy: boolean;
  /** One short row: used once a result is shown below. */
  compact: boolean;
  /** Why the score cannot be checked yet, on a strip under the banner. */
  warning?: string;
}

// The dark "Check your Data Training Score" banner of step 3. View only:
// Generate Map and Identify Change each decide what the button does.
export const SampleScoreBanner = ({
  title,
  caption,
  buttonLabel,
  onClick,
  disabled,
  isBusy,
  compact,
  warning,
}: Props) => (
  <div className="rounded-[12px] overflow-hidden border border-neutral-400">
    <div
      className={cn(
        "relative bg-[#313131]",
        compact ? "min-h-[56px]" : "min-h-[120px]",
      )}
    >
      {/* Decorative artwork as background: hugs the card's bottom-right
          corner (the SVG is pre-cropped at 232x84 with the art bleeding
          off its bottom). */}
      {/* Full header uses the tall artwork; the compact (result) header
          uses a wide, short crop of the same art so it fills the single
          row without being scaled down. */}
      {compact ? (
        <Image
          src="/images/banner-generate-compact.svg"
          alt=""
          width={232}
          height={56}
          unoptimized
          className="pointer-events-none select-none absolute top-0 right-0 z-0 h-full w-auto"
        />
      ) : (
        <Image
          src="/images/banner-generate.svg"
          alt=""
          width={232}
          height={84}
          unoptimized
          className="pointer-events-none select-none absolute bottom-0 right-0 z-0 w-[232px] h-auto"
        />
      )}
      <div
        className={cn(
          "relative z-10 p-4 max-w-[calc(100%-150px)]",
          compact ? "py-3.5" : "space-y-1.5",
        )}
      >
        <div className="flex flex-row items-center gap-x-2">
          <BadgeCheck className="size-5 shrink-0 text-white" />
          <p className="font-aptos text-lg font-bold leading-6 text-white">
            {title}
          </p>
        </div>
        {!compact && (
          <p className="font-aptos text-sm font-regular leading-5 text-neutral-400">
            {caption}
          </p>
        )}
      </div>
      <Button
        variant="ghost"
        className={cn(
          // Same look/hover as the secondary button variant (light pink,
          // slightly brighter on hover) instead of going grey.
          "absolute z-10 right-3 h-8 px-4 rounded-[8px] bg-primary-pink-hover text-primary-red-pink-normal font-bold hover:bg-primary-red-pink-light-hover hover:text-primary-red-pink-normal hover:brightness-105 transition-all duration-200",
          compact ? "top-3" : "bottom-3",
          "disabled:opacity-100 disabled:bg-neutral-200 disabled:text-neutral-500",
        )}
        disabled={disabled}
        onClick={onClick}
      >
        {isBusy ? <span className="loader sm"></span> : buttonLabel}
      </Button>
    </div>

    {warning && (
      <div className="flex flex-row items-start gap-x-2 bg-warning-50 px-4 py-3">
        <AlertCircleIcon className="mt-0.5 size-4 shrink-0 text-warning-700" />
        <p className="font-aptos text-sm font-regular leading-5 text-warning-700">
          {warning}
        </p>
      </div>
    )}
  </div>
);
