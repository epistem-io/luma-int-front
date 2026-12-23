"use client";

import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Field, FieldGroup, FieldSet } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  EyeIcon,
  SquarePenIcon,
} from "lucide-react";
import {
  JSX,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BasicInformationComponent,
  BasicInformationFooter,
} from "./BasicInformationComponent";
import {
  AreaScopingComponent,
  AreaScopingFooter,
} from "./AreaScopingComponent";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import { useWorkflow } from "@/contexts/workflowContext";
import { MapTag } from "./change/MapTag";
import { useMapNames } from "./change/useMapNames";
import { useTranslateOr } from "./useTranslateOr";
import {
  ChangeBasicInformationComponent,
  ChangeBasicInformationFooter,
} from "./change/ChangeBasicInformation";
import {
  ChangeBasicInformationSummaryComponent,
  ChangeBasicInformationSummaryFooter,
} from "./change/ChangeBasicInformationSummary";
import {
  ChangeSampleAutoScore,
  ChangeSampleEditorFooter,
  ChangeSamplesComponent,
  ChangeSamplesFooter,
  useChangeSampleEditorTexts,
} from "./change/ChangeSamples";
import { panelWidthClass } from "@/lib/panelWidth";
import { PANEL_COMPONENT_KEY } from "@/constants";
import {
  BasicInformationSummaryComponent,
  BasicInformationSummaryFooter,
} from "./BasicInformatioSummaryComponent";
import {
  DefineLUCComponent,
  DefineLUCFooter,
  DefineLUCLeaveDialog,
} from "./DefineLUCComponent";
import { set } from "zod";
import { MapContext } from "@/contexts/mapContext";
import {
  DataTrainingComponent,
  DataTrainingFooter,
  DataTrainingScoreBanner,
} from "./DataTrainingComponent";
import {
  DataTrainingSummaryComponent,
  DataTrainingSummaryFooter,
} from "./DataTrainingSummary";
import { OSSComponent, OSSFooter } from "./OSSComponent";
import { LULCParamsComponent, LULCParamsFooter } from "./LULCParamsComponent";
import {
  LULCClassSummaryComponent,
  LULCClassSummaryFooter,
} from "./LULCClassSummaryComponent";
import { YourMapComponent, YourMapFooter } from "./YourMapComponent";
import { useTranslations } from "next-intl";
import { useObservedHeight } from "@/lib/hooks";
import { useStepNavigation } from "./useStepNavigation";
import { ViewOnlyFooter } from "./ViewOnlyFooter";

interface PanelComponent {
  component: JSX.Element;
  title: string;
  subtitle?: string;
  // A tag shown at the right of the title, e.g. "Map 1 & 2" (Identify Change).
  titleTag?: string;
  footer?: JSX.Element;
  onClickBackCallback?: () => void;
}

// const PANEL_COMPONENT_ARRAY: Record<PANEL_COMPONENT_KEY, PanelComponent> = {
//   [PANEL_COMPONENT_KEY.NULL]: {
//     component: <div>Error</div>,
//     title: "Error",
//   },
//   [PANEL_COMPONENT_KEY.BASIC_INFORMATION]: {
//     component: <BasicInformationComponent />,
//     footer: <BasicInformationFooter />,
//     title: t("basicInformation.basicInformationTitle"),
//     subtitle: t("basicInformation.basicInformationCaption"),
//   },
//   [PANEL_COMPONENT_KEY.AREA_SCOPING]: {
//     component: <AreaScopingComponent />,
//     footer: <AreaScopingFooter />,
//     title: t("areaScoping.areaScoping"),
//     onClickBackCallback: () => {
//       setAreaScopingPolygonArea(0);
//       setAreaScopingPolygonFileName("");
//       setAreaScopingPolygonFileSize(0);
//       setAreaScopingPolygonUrl(null);
//       vectorSource?.clear();
//       setPolygonData(null);

//       setStepKey(PANEL_COMPONENT_KEY.BASIC_INFORMATION);
//     },
//   },
//   [PANEL_COMPONENT_KEY.BASIC_INFORMATION_SUMMARY]: {
//     component: <BasicInformationSummaryComponent />,
//     footer: <BasicInformationSummaryFooter />,
//     title: t("basicInformation.basicInformationTitle"),
//     subtitle: t("basicInformation.basicInformationCaption"),
//   },
//   [PANEL_COMPONENT_KEY.DEFINE_LUC]: {
//     component: <DefineLUCComponent />,
//     footer: <DefineLUCFooter />,
//     title: t("defineLUC.defineLUCTitle"),
//     subtitle: t("defineLUC.defineLUCDescription"),
//   },
//   [PANEL_COMPONENT_KEY.DATA_TRAINING]: {
//     component: <DataTrainingComponent />,
//     footer: <DataTrainingFooter />,
//     title: t("dataTraining.dataTrainingTitle"),
//     subtitle: t("dataTraining.dataTrainingDescription"),
//   },
//   [PANEL_COMPONENT_KEY.OSS]: {
//     component: <OSSComponent />,
//     footer: <OSSFooter />,
//     title: t("dataTraining.onScreenSamplingPanel"),
//     subtitle: t("dataTraining.onScreenSamplingPanelDescription"),
//     onClickBackCallback: () => {
//       // removeMarkerCursor()
//       setStepKey(PANEL_COMPONENT_KEY.DATA_TRAINING);
//     },
//   },
//   [PANEL_COMPONENT_KEY.LULC_PARAMS]: {
//     component: <LULCParamsComponent />,
//     footer: <LULCParamsFooter />,
//     title: t("lulcParams.selectLULCListParams"),
//     subtitle: t("lulcParams.selectLULCListParamsDescription"),
//   },
//   [PANEL_COMPONENT_KEY.YOUR_MAP]: {
//     component: <YourMapComponent />,
//     footer: <YourMapFooter />,
//     title: t("yourMap.yourMapPanelTitle"),
//     subtitle: t("yourMap.yourMapPanelDescription"),
//   },
// };

// Navbar (52, NavBar's h-13) + top offset (16) + gap under the progress
// panel (12) + 12px bottom margin + this panel's own vertical chrome (27)
// + the map's own bottom margin (16, its m-4), which the panel sits inside.
const PANEL_RESERVED_HEIGHT = 135;

interface Props {
  progressPanelHeight: number;
}

export const InteractivePanel = ({ progressPanelHeight }: Props) => {
  const {
    stepKey,
    setStepKey,
    progressPanelIndex,
    polygonData,
    setAreaScopingPolygonArea,
    setAreaScopingPolygonFileName,
    setAreaScopingPolygonFileSize,
    setAreaScopingPolygonUrl,
    setAreaScopingRegency,
    setPolygonData,
    setSpatialResolution,
    selectedDefault,
    selectedCustom,
    lucView,
    setLucView,
    lucQuickPhase,
    lucDefaultConfirmed,
    lucQuickRows,
    LUCfile,
    isImprovementMode,
    isGenerationError,
    activeSampleMap,
  } = useContext(MapGenerationContext);

  // Only the Own Classification flow guards back-navigation with the
  // leave-confirmation dialog (DefineLUCLeaveDialog below); the Default
  // Scheme flow keeps its toggles and returns to the picker silently.
  const [isLucLeaveDialogOpen, setIsLucLeaveDialogOpen] = useState(false);
  const hasOwnLucInputs = lucQuickRows.length > 0 || LUCfile !== null;

  // While a step-2 classification flow is open (and not yet confirmed), the
  // panel header becomes the flow header: back button + Hierarchy title.
  // "locked" is the confirmed summary's inline edit mode, which keeps the
  // normal step header like "confirmed" does.
  const isLucFlowView =
    lucView !== "picker" && lucQuickPhase === "editing" && !lucDefaultConfirmed;

  const t = useTranslations("InteractivePanel");
  const workflow = useWorkflow();

  // An earlier step opened from Your Map: footer swapped, note shown.
  const { isViewOnly } = useStepNavigation();

  const { vectorSource, removeMarkerCursor } = useContext(MapContext);

  // Identify Change: step 2's texts say the classes serve both maps.
  const translateOr = useTranslateOr();
  const changeClassesDescription = translateOr(
    "change.classesDescription",
    "Choose the land use and land cover classes to map. The same classes are used for Map 1 and Map 2, so each area can be compared.",
  );
  const { map1And2: bothMapsName } = useMapNames();

  // Identify Change, step 3: "your maps" (both maps' samples) and, from
  // there, one map's editor. Without a map open the editor's panel shows
  // "your maps" too, so no path can land in an editor that holds no map.
  const isChangeSamplesStep =
    workflow === "change" &&
    (stepKey === PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY ||
      stepKey === PANEL_COMPONENT_KEY.DATA_TRAINING ||
      stepKey === PANEL_COMPONENT_KEY.OSS);
  const changeSamplesDescription = selectedDefault
    ? translateOr(
        "change.samplesDescriptionDefault",
        "Luma has placed reference samples for both maps. They are used as they are to classify each map.",
      )
    : translateOr(
        "change.samplesDescription",
        "Each map needs its own sample data, taken on that map's imagery. Luma checks a map's sample quality as soon as its samples are in.",
      );
  const { mapName: sampleMapName, description: sampleEditorDescription } =
    useChangeSampleEditorTexts();

  const PANEL_COMPONENT_ARRAY: Record<PANEL_COMPONENT_KEY, PanelComponent> =
    useMemo(() => {
      // Identify Change, step 3: both maps and their samples.
      const changeMapsPanel: PanelComponent = {
        component: <ChangeSamplesComponent />,
        footer: <ChangeSamplesFooter />,
        title: t("dataTraining.dataTrainingTitle"),
        subtitle: changeSamplesDescription,
        titleTag: bothMapsName,
      };

      return {
        [PANEL_COMPONENT_KEY.NULL]: {
          component: <div>Error</div>,
          title: "Error",
        },
        [PANEL_COMPONENT_KEY.BASIC_INFORMATION]: {
          // Identify Change sets up two maps in step 1.
          component:
            workflow === "change" ? (
              <ChangeBasicInformationComponent />
            ) : (
              <BasicInformationComponent />
            ),
          footer:
            workflow === "change" ? (
              <ChangeBasicInformationFooter />
            ) : (
              <BasicInformationFooter />
            ),
          title: t("basicInformation.basicInformationTitle"),
          subtitle: t("basicInformation.basicInformationCaption"),
        },
        [PANEL_COMPONENT_KEY.AREA_SCOPING]: {
          component: <AreaScopingComponent />,
          footer: <AreaScopingFooter />,
          title: t("areaScoping.areaScoping"),
          onClickBackCallback: () => {
            setAreaScopingPolygonArea(0);
            setAreaScopingPolygonFileName("");
            setAreaScopingPolygonFileSize(0);
            setAreaScopingPolygonUrl(null);
            setAreaScopingRegency(null);
            vectorSource?.clear();
            setPolygonData(null);
            setSpatialResolution("");

            setStepKey(PANEL_COMPONENT_KEY.BASIC_INFORMATION);
          },
        },
        [PANEL_COMPONENT_KEY.BASIC_INFORMATION_SUMMARY]: {
          component:
            workflow === "change" ? (
              <ChangeBasicInformationSummaryComponent />
            ) : (
              <BasicInformationSummaryComponent />
            ),
          footer:
            workflow === "change" ? (
              <ChangeBasicInformationSummaryFooter />
            ) : (
              <BasicInformationSummaryFooter />
            ),
          title: t("basicInformation.basicInformationTitle"),
          subtitle: t("basicInformation.basicInformationCaption"),
        },
        [PANEL_COMPONENT_KEY.DEFINE_LUC]: {
          component: <DefineLUCComponent />,
          footer: <DefineLUCFooter />,
          title: isLucFlowView
            ? t("defineLUC.LUCHierarchy")
            : t("defineLUC.defineLUCTitle"),
          subtitle: isLucFlowView
            ? undefined
            : workflow === "change"
              ? changeClassesDescription
              : t("defineLUC.defineLUCDescription"),
          // One class list serves both maps.
          titleTag:
            workflow === "change" && !isLucFlowView ? bothMapsName : undefined,
          onClickBackCallback: isLucFlowView
            ? () => {
                if (lucView === "own" && hasOwnLucInputs) {
                  setIsLucLeaveDialogOpen(true);
                  return;
                }
                setLucView("picker");
              }
            : undefined,
        },
        [PANEL_COMPONENT_KEY.DATA_TRAINING]:
          workflow === "change"
            ? activeSampleMap === null
              ? changeMapsPanel
              : {
                  // One map's samples, in the editor Generate Map uses.
                  component: <DataTrainingComponent />,
                  footer: <ChangeSampleEditorFooter />,
                  title: t("dataTraining.dataTrainingTitle"),
                  subtitle: sampleEditorDescription,
                  titleTag: sampleMapName,
                }
            : {
                component: <DataTrainingComponent />,
                footer: <DataTrainingFooter />,
                title: t("dataTraining.dataTrainingTitle"),
                subtitle: selectedCustom
                  ? t("dataTraining.dataTrainingDescriptionOWNCLASS")
                  : selectedDefault
                    ? t("dataTraining.dataTrainingDescriptionDEFAULTCLASS")
                    : "Error",
              },
        [PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY]:
          workflow === "change"
            ? changeMapsPanel
            : {
                component: <DataTrainingSummaryComponent />,
                footer: <DataTrainingSummaryFooter />,
                title: t("dataTraining.dataTrainingTitle"),
                subtitle: selectedCustom
                  ? t("dataTraining.dataTrainingDescriptionOWNCLASS")
                  : selectedDefault
                    ? t("dataTraining.dataTrainingDescriptionDEFAULTCLASS")
                    : "Error",
              },
        [PANEL_COMPONENT_KEY.OSS]: {
          component: <OSSComponent />,
          footer: <OSSFooter />,
          title: t("dataTraining.onScreenSamplingPanel"),
          subtitle: t("dataTraining.onScreenSamplingPanelDescription"),
          // Identify Change: the map the points are being placed on.
          titleTag:
            workflow === "change" && sampleMapName ? sampleMapName : undefined,
          onClickBackCallback: () => {
            // removeMarkerCursor()
            setStepKey(PANEL_COMPONENT_KEY.DATA_TRAINING);
          },
        },
        [PANEL_COMPONENT_KEY.LULC_PARAMS]: {
          component: <LULCParamsComponent />,
          footer: <LULCParamsFooter />,
          title: t("lulcParams.selectLULCListParams"),
          subtitle: t("lulcParams.selectLULCListParamsDescription"),
        },
        [PANEL_COMPONENT_KEY.LULC_PARAMS_SUMMARY]: {
          component: <LULCClassSummaryComponent />,
          footer: <LULCClassSummaryFooter />,
          title: t("lulcParams.selectLULCListParams"),
          subtitle: t("lulcParams.selectLULCListParamsDescription"),
        },
        [PANEL_COMPONENT_KEY.YOUR_MAP]: {
          component: <YourMapComponent />,
          footer: <YourMapFooter />,
          title: t("yourMap.yourMapPanelTitle"),
          subtitle: t("yourMap.yourMapPanelDescription"),
        },
      };
    }, [
      selectedCustom,
      selectedDefault,
      isLucFlowView,
      lucView,
      hasOwnLucInputs,
      workflow,
      changeClassesDescription,
      bothMapsName,
      activeSampleMap,
      changeSamplesDescription,
      sampleEditorDescription,
      sampleMapName,
    ]);

  const [isOpen, setIsOpen] = useState(true);
  const [isSubtitleExpanded, setIsSubtitleExpanded] = useState(false);
  const [isSubtitleOverflowing, setIsSubtitleOverflowing] = useState(false);
  const subtitleTextRef = useRef<HTMLParagraphElement>(null);
  const subtitleToggleRef = useRef<HTMLButtonElement>(null);
  const shouldRefocusSubtitleToggle = useRef(false);

  const toggleSubtitle = () => {
    shouldRefocusSubtitleToggle.current = true;
    setIsSubtitleExpanded((prev) => !prev);
  };

  const interactiveComponent = useMemo(() => {
    return PANEL_COMPONENT_ARRAY[stepKey];
  }, [stepKey, PANEL_COMPONENT_ARRAY]);

  useEffect(() => {
    setIsSubtitleExpanded(false);
  }, [stepKey, interactiveComponent.subtitle]);

  useEffect(() => {
    const el = subtitleTextRef.current;
    if (!el) {
      setIsSubtitleOverflowing(false);
      return;
    }
    const measure = () =>
      setIsSubtitleOverflowing(el.scrollHeight > el.clientHeight + 1);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, isSubtitleExpanded, interactiveComponent.subtitle]);

  useEffect(() => {
    if (!shouldRefocusSubtitleToggle.current) return;
    shouldRefocusSubtitleToggle.current = false;
    subtitleToggleRef.current?.focus({ preventScroll: true });
  }, [isSubtitleExpanded]);
  
  // const subtitleRef = useRef<null | HTMLDivElement>(null);
  // const footerRef = useRef<null | HTMLDivElement>(null);

  // useEffect(() => {
  //   console.log("subtitleHeight footerHeight", subtitleHeight, footerHeight);
  //   setSubtitleHeight(subtitleRef.current?.clientHeight || 0);
  //   setFooterHeight(footerRef.current?.clientHeight || 0);
  // }, [subtitleRef.current?.clientHeight, footerRef.current?.clientHeight]);

  // useEffect(() => {
  //   if (!subtitleRef.current) return;

  //   const observer = new ResizeObserver((entries) => {
  //     for (let entry of entries) {
  //       // Use contentRect or borderBoxSize for height
  //       setSubtitleHeight(entry.target.clientHeight);
  //       console.log("subtitleHeight", subtitleHeight);
  //     }
  //   });

  //   observer.observe(subtitleRef.current);

  //   return () => observer.disconnect();
  // }, []);

  // useEffect(() => {
  //   if (!footerRef.current) return;

  //   const observer = new ResizeObserver((entries) => {
  //     for (let entry of entries) {
  //       // Use contentRect or borderBoxSize for height
  //       setFooterHeight(entry.target.clientHeight);
  //       console.log("footerHeight", footerHeight);
  //     }
  //   });

  //   observer.observe(footerRef.current);

  //   return () => observer.disconnect();
  // }, []);

  // useEffect(() => {
  //   setSubtitleHeight(subtitleRef.current?.clientHeight || 0);
  //   setFooterHeight(footerRef.current?.clientHeight || 0);
  //   // console.log(
  //   //   "heightt sub footer",
  //   //   subtitleRef.current?.clientHeight,
  //   //   footerRef.current?.clientHeight,
  //   // );
  //   // setStepKey(PANEL_COMPONENT_KEY.BASIC_INFORMATION);
  // }, []);

  const { ref: subtitleRef, height: subtitleHeight } =
    useObservedHeight<HTMLDivElement>();

  const { ref: footerRef, height: footerHeight } =
    useObservedHeight<HTMLDivElement>();

  const { ref: titleRef, height: titleHeight } =
    useObservedHeight<HTMLDivElement>();

  useEffect(() => {
    console.log(
      "subtitleHeight footerHeight, titleHeight",
      subtitleHeight,
      footerHeight,
      titleHeight,
    );
    // setSubtitleHeight(subtitleRef.current?.clientHeight || 0);
    // setFooterHeight(footerRef.current?.clientHeight || 0);
  }, [subtitleHeight, footerHeight, titleHeight]);

  return (
    <>
      {/* Identify Change has no Check Score banner: each map's analysis
          starts by itself while step 3 is open, panel collapsed or not. */}
      {isChangeSamplesStep && <ChangeSampleAutoScore />}
      <DefineLUCLeaveDialog
        open={isLucLeaveDialogOpen}
        onOpenChange={setIsLucLeaveDialogOpen}
      />
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="relative">
      <div
        className={cn(
          "bg-background-base-main rounded-2xl pt-4 border-[1.5px] border-[#E7E6E6] space-y-0",
          panelWidthClass(workflow, progressPanelIndex),
          !isOpen && "pb-4",
        )}
        style={{
          boxShadow:
            "0 1px 3px 0 rgba(0, 0, 0, 0.10), 0 1px 2px -1px rgba(0, 0, 0, 0.10)",
        }}
      >
        <div
          className={cn(
            "flex flex-col items-center justify-center relative px-4",
          )}
        >
          <div
            ref={titleRef}
            className={cn(
              "w-full",
              // With a tag the title starts at the left, as in the design,
              // and keeps clear of the tag and the collapse button (and of
              // the back button, where the panel has one).
              interactiveComponent.titleTag
                ? interactiveComponent.onClickBackCallback
                  ? "pl-12 pr-36"
                  : "pr-36"
                : "px-10",
            )}
          >
            <p
              className={cn(
                "text-primary-pink text-2xl font-roboto font-bold tracking-[-0.24px]",
                interactiveComponent.titleTag ? "text-left" : "text-center",
              )}
            >
              {interactiveComponent.title}
            </p>
          </div>
          {interactiveComponent.titleTag && (
            <div className="absolute right-14 top-0 flex h-8 items-center">
              <MapTag>{interactiveComponent.titleTag}</MapTag>
            </div>
          )}
          <div className="absolute right-4 top-0">
            <CollapsibleTrigger asChild>
              <Button
                size={"icon-sm"}
                className="rounded-md bg-text-icons-base-fourth hover:bg-text-icons-base-fourth hover:cursor-pointer transition-all duration-200 hover:brightness-90 p-0 aspect-square"
              >
                <ChevronDown
                  className={cn(
                    "text-primary-pink size-7 transition-all duration-300",
                    isOpen ? "rotate-180" : "",
                  )}
                />
              </Button>
            </CollapsibleTrigger>
          </div>
          {interactiveComponent.onClickBackCallback && isOpen && (
            <div className="absolute left-4 top-0">
              <Button
                size={"icon"}
                className="rounded-full bg-transparent hover:bg-text-icons-base-fourth hover:cursor-pointer transition-all duration-200 hover:brightness-90 p-0 aspect-square shadow-none"
                onClick={() => {
                  if (!interactiveComponent.onClickBackCallback) return;

                  interactiveComponent.onClickBackCallback();
                }}
              >
                <ChevronLeft className={cn("text-primary-pink size-8")} />
              </Button>
            </div>
          )}
        </div>
        <CollapsibleContent
          // forceMount={stepKey === PANEL_COMPONENT_KEY.YOUR_MAP}
          className={cn("collapsible-content-primitive relative pt-2", {
            "h-full": isOpen,
          })}
        >
          {interactiveComponent.subtitle && (
            <div ref={subtitleRef} className="">
              <div className="pb-4 px-4">
                {/* The toggle floats at the end of the last visible line: the
                    ::before spacer (paragraph height minus one leading-6 line)
                    pushes it down, and the flex wrapper gives the paragraph a
                    definite height so the spacer's 100% resolves. */}
                <div className="flex">
                  <p
                    ref={subtitleTextRef}
                    className={cn(
                      "w-full text-neutral-700-baru text-center font-aptos text-md font-regular leading-6",
                      !isSubtitleExpanded &&
                        "line-clamp-2 before:float-right before:h-[calc(100%-1.5rem)] before:content-['']",
                    )}
                  >
                    {isSubtitleOverflowing && !isSubtitleExpanded && (
                      <button
                        ref={subtitleToggleRef}
                        type="button"
                        aria-expanded={false}
                        onClick={toggleSubtitle}
                        className="float-right clear-both ml-2 font-aptos text-md font-semibold leading-6 text-primary-red-pink-normal hover:underline cursor-pointer"
                      >
                        {t("common.seeMore")}
                      </button>
                    )}
                    {interactiveComponent.subtitle}
                    {isSubtitleExpanded && (
                      <>
                        {" "}
                        <button
                          ref={subtitleToggleRef}
                          type="button"
                          aria-expanded
                          onClick={toggleSubtitle}
                          className="font-aptos text-md font-semibold leading-6 text-primary-red-pink-normal hover:underline cursor-pointer"
                        >
                          {t("common.seeLess")}
                        </button>
                      </>
                    )}
                  </p>
                </div>
              </div>
              {/* Step-2 summary edit-mode banner: lives at the panel level
                  so it spans the full panel width, border to border. Inside
                  the measured subtitle wrapper so the scroll-area height
                  budget accounts for it. */}
              {stepKey === PANEL_COMPONENT_KEY.DEFINE_LUC &&
                lucQuickPhase === "locked" && (
                  <div
                    className="px-4 py-3 space-y-1 mb-3"
                    style={{
                      background:
                        "linear-gradient(90deg, #FAEDF2 0%, #FFF3F7 100%)",
                    }}
                  >
                    <div className="flex flex-row items-center gap-x-2">
                      <SquarePenIcon className="size-4 text-primary-red-pink-normal" />
                      <p className="font-aptos text-md font-bold leading-6 text-primary-red-pink-normal">
                        {t("defineLUC.editMode")}
                      </p>
                    </div>
                    <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-second">
                      {t("defineLUC.editModeCaption")}
                    </p>
                  </div>
                )}
              {/* Step-4 improvement-mode banner (entered via Improve Accuracy
                  on step 5): same panel-level, edge-to-edge treatment as the
                  step-2 banner above, so it stays out of the scroll area. */}
              {(stepKey === PANEL_COMPONENT_KEY.LULC_PARAMS ||
                stepKey === PANEL_COMPONENT_KEY.LULC_PARAMS_SUMMARY) &&
                isImprovementMode && (
                  <div className="px-4 py-3 space-y-1 mb-3 bg-amber-50">
                    <div className="flex flex-row items-center gap-x-2">
                      <SquarePenIcon className="size-4 text-amber-800" />
                      <p className="font-aptos text-md font-bold leading-6 text-amber-800">
                        {t("lulcParams.improvementMode")}
                      </p>
                    </div>
                    <p className="font-aptos text-sm font-regular leading-5 text-amber-700">
                      {t("lulcParams.improvementModeCaption")}
                    </p>
                  </div>
                )}
              {/* View-only note: an earlier step opened from Your Map. Same
                  panel-level treatment as the banners above. */}
              {isViewOnly && (
                <div className="px-4 py-3 space-y-1 mb-3 bg-text-icons-base-fourth">
                  <div className="flex flex-row items-center gap-x-2">
                    <EyeIcon className="size-4 text-text-icons-base-second" />
                    <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main">
                      {t("common.viewOnly")}
                    </p>
                  </div>
                  <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-second">
                    {isGenerationError
                      ? t("common.viewOnlyFailedCaption")
                      : t("common.viewOnlyCaption")}
                  </p>
                </div>
              )}
              {/* Step-3 score banner: pinned under the description, outside
                  the scroll area, so Check Score is always in view. Only
                  the short header is pinned; the result is inside the
                  scroll area (DataTrainingComponent). */}
              {stepKey === PANEL_COMPONENT_KEY.DATA_TRAINING &&
                workflow !== "change" && (
                  <div className="px-4 pb-3">
                    <DataTrainingScoreBanner />
                  </div>
                )}
            </div>
          )}
          <div
            className="overflow-y-auto overflow-x-hidden px-4 pb-3"
            style={{
              // Space reserved above/around the scroll area (see
              // PANEL_RESERVED_HEIGHT) plus the measured progress panel.
              // No upper cap: on a tall screen the panel grows with its
              // content down to the bottom margin, and only then scrolls.
              maxHeight: `calc(100vh - ${PANEL_RESERVED_HEIGHT + progressPanelHeight}px - ${titleHeight}px - ${footerHeight}px - ${subtitleHeight}px)`,
            }}
          >
            {interactiveComponent.component}
          </div>
          <div ref={footerRef} className="">
            {isViewOnly ? <ViewOnlyFooter /> : interactiveComponent.footer}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
    </>
    // <div className="h-full">
    // </div>
  );
};
