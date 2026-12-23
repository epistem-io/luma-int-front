"use client";

import { MapContext } from "@/contexts/mapContext";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import { useWorkflow } from "@/contexts/workflowContext";
import {
  mapChipLabel,
  periodLabel,
  satelliteLabelOf,
} from "@/lib/changeRules";
import {
  clampSwipeRatio,
  initialSwipeRatio,
  swipeBounds,
} from "@/lib/mapSwipe";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale } from "next-intl";
import {
  type KeyboardEvent,
  type PointerEvent,
  useContext,
  useEffect,
  useRef,
} from "react";
import { useTranslateOr } from "../useTranslateOr";
import { MapTag } from "./MapTag";
import { useMapNames } from "./useMapNames";

const WIZARD_PANEL_ID = "wizard-panel";
const KEY_STEP = 0.02;

const Chip = ({
  name,
  detail,
  side,
}: {
  name: string;
  detail: string;
  side: "left" | "right" | "center";
}) => (
  <div
    // Map 1's chip ends 8 px left of the bar, Map 2's starts 8 px right of
    // it. A map shown on its own has its chip where the bar would be.
    className={
      side === "left"
        ? "absolute top-3 right-full mr-2"
        : side === "right"
          ? "absolute top-3 left-full ml-2"
          : "absolute top-3 left-0 -translate-x-1/2"
    }
  >
    <div
      className="flex flex-row items-center gap-x-2 rounded-lg bg-white px-2 py-1.5 whitespace-nowrap"
      style={{ boxShadow: "0 1px 6px 0 rgba(0, 0, 0, 0.18)" }}
      title={mapChipLabel(name, detail, "")}
    >
      <MapTag variant="solid">{name}</MapTag>
      {detail && (
        <span className="font-aptos text-sm font-semibold leading-5 text-text-icons-base-main">
          {detail}
        </span>
      )}
    </div>
  </div>
);

const Divider = () => {
  const { swipeRatio, setSwipeRatio, soloMap } = useContext(MapContext);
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
  const translateOr = useTranslateOr();
  const boxRef = useRef<HTMLDivElement>(null);

  // The divider's range, measured when it is needed: the wizard panel's
  // width depends on the screen and the step.
  const measure = () => {
    const box = boxRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return null;
    const panelRight =
      document.getElementById(WIZARD_PANEL_ID)?.getBoundingClientRect().right ??
      box.left;
    return { box, panelRight, bounds: swipeBounds(box.left, box.width, panelRight) };
  };

  const ratioRef = useRef(swipeRatio);
  ratioRef.current = swipeRatio;
  const setSwipeRatioRef = useRef(setSwipeRatio);
  setSwipeRatioRef.current = setSwipeRatio;

  // Start midway between the panel and the map's right edge. Afterwards,
  // whenever the map or the wizard panel changes size (window resize, a step
  // with a wider panel), move out from under the panel: there the handle
  // could not be reached.
  useEffect(() => {
    const place = () => {
      const measured = measure();
      if (!measured) return;
      const { box, panelRight, bounds } = measured;
      const current = ratioRef.current;
      if (current === null) {
        setSwipeRatioRef.current(
          initialSwipeRatio(box.left, box.width, panelRight),
        );
        return;
      }
      const clamped = clampSwipeRatio(current, bounds[0], bounds[1]);
      if (clamped !== current) setSwipeRatioRef.current(clamped);
    };

    place();
    const observer = new ResizeObserver(place);
    if (boxRef.current) observer.observe(boxRef.current);
    const panel = document.getElementById(WIZARD_PANEL_ID);
    if (panel) observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  const ratio = swipeRatio ?? 0.5;

  const moveTo = (clientX: number) => {
    const measured = measure();
    if (!measured) return;
    const { box, bounds } = measured;
    setSwipeRatio(
      clampSwipeRatio((clientX - box.left) / box.width, bounds[0], bounds[1]),
    );
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    moveTo(event.clientX);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const bounds = measure()?.bounds;
    if (!bounds) return;
    const target =
      event.key === "ArrowLeft"
        ? ratio - KEY_STEP
        : event.key === "ArrowRight"
          ? ratio + KEY_STEP
          : event.key === "Home"
            ? bounds[0]
            : event.key === "End"
              ? bounds[1]
              : null;
    if (target === null) return;
    event.preventDefault();
    setSwipeRatio(clampSwipeRatio(target, bounds[0], bounds[1]));
  };

  const chipDetail = (coverage: string, unit: string, satellite: string) =>
    mapChipLabel("", periodLabel(coverage, unit, locale), satelliteLabelOf(satellite));

  // Step 3: one map's samples are being edited and its imagery fills the
  // map. Nothing to drag; only that map's chip stays.
  if (soloMap !== null) {
    return (
      <div
        ref={boxRef}
        className="pointer-events-none absolute inset-0 m-4 mt-0 z-[15] overflow-hidden rounded-2xl"
      >
        <div
          className="absolute inset-y-0 w-0"
          style={{ left: `${ratio * 100}%` }}
        >
          <Chip
            side="center"
            name={soloMap === 1 ? names.map1 : names.map2}
            detail={
              soloMap === 1
                ? chipDetail(
                    temporalCoverage,
                    temporalCoverageUnit,
                    satelliteSource,
                  )
                : chipDetail(
                    temporalCoverage2,
                    temporalCoverageUnit2,
                    satelliteSource2,
                  )
            }
          />
        </div>
      </div>
    );
  }

  return (
    // Same box as the map; clicks pass through everything but the handle.
    <div
      ref={boxRef}
      className="pointer-events-none absolute inset-0 m-4 mt-0 z-[15] overflow-hidden rounded-2xl"
    >
      <div
        className="absolute inset-y-0 w-0"
        style={{ left: `${ratio * 100}%` }}
      >
        <div
          className="absolute inset-y-0 -left-0.5 w-1 bg-white"
          style={{ boxShadow: "0 0 6px 0 rgba(0, 0, 0, 0.25)" }}
        />
        <Chip
          side="left"
          name={names.map1}
          detail={chipDetail(
            temporalCoverage,
            temporalCoverageUnit,
            satelliteSource,
          )}
        />
        <Chip
          side="right"
          name={names.map2}
          detail={chipDetail(
            temporalCoverage2,
            temporalCoverageUnit2,
            satelliteSource2,
          )}
        />
        <div
          role="slider"
          tabIndex={0}
          aria-label={translateOr(
            "change.dividerLabel",
            "Drag to compare Map 1 and Map 2",
          )}
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ratio * 100)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          className="pointer-events-auto absolute top-1/2 left-0 flex h-9 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none select-none flex-row items-center justify-center rounded-lg bg-white text-text-icons-base-second outline-none focus-visible:ring-[3px] focus-visible:ring-primary-pink/40"
          style={{ boxShadow: "0 1px 6px 0 rgba(0, 0, 0, 0.25)" }}
        >
          <ChevronLeft className="size-5 -mr-1" />
          <ChevronRight className="size-5 -ml-1" />
        </div>
      </div>
    </div>
  );
};

// The divider of Identify Change's split map: Map 1's imagery is shown on
// its left and Map 2's on its right. Generate Map has one map and no divider.
export const MapSwipeDivider = () => {
  const workflow = useWorkflow();
  if (workflow !== "change") return null;
  return <Divider />;
};
