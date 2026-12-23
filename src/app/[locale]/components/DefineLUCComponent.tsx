"use client";

import { ComingSoon } from "@/components/ComingSoon";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSavingTransition } from "@/lib/hooks";
import { cn, shortenKiloByte, svgWithColor } from "@/lib/utils";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  FileTextIcon,
  List,
  PlusIcon,
  SquarePenIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { ChangeEvent, useContext, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  LucCustomTab,
  MapGenerationContext,
} from "@/contexts/mapGenerationContext";
import {
  DEFAULT_LUC,
  LUC_TEMPLATE_FILE_SIZE_LIMIT,
  LUC_TEMPLATE_FILENAME,
  LUC_UPDATE_URL,
  LUC_UPLOAD_URL,
  LULC_CLASS_COLOR_PALETTE,
  PANEL_COMPONENT_KEY,
  POINTING_TYPE
} from "@/constants";
import { Label } from "@/components/ui/label";
import { GlobalContext } from "@/contexts/globalContext";
import { showErrorToast } from "@/components/ui/error-toast";
import { Marker } from "@/types/marker";
import Feature from "ol/Feature";
import { Point } from "ol/geom";
import Style from "ol/style/Style";
import Icon from "ol/style/Icon";
import { MapContext } from "@/contexts/mapContext";
import { fromLonLat } from "ol/proj";
import {
  HintBox,
  hintBold,
  SummaryDownloadButton,
  SummaryEditLink,
  SummaryField,
  SummaryHeading,
} from "./SummaryField";
import { ClassSummaryTable } from "./ClassSummaryTable";
import { useClassificationSchemeLabels } from "./useSummaryLabels";
import { downloadCsv } from "@/lib/csv";
import {
  canSkipClassSubmit,
  getConfirmedClasses,
  toSubmittedClass,
} from "@/lib/lucFlow";
import { useStepNavigation } from "./useStepNavigation";
import { useWorkflow } from "@/contexts/workflowContext";
import { isStepAvailable } from "@/lib/workflow";
import { MapTag } from "./change/MapTag";
import { useMapNames } from "./change/useMapNames";
import { useTranslateOr } from "./useTranslateOr";
import { hasUserSampleWork } from "@/lib/stepRules";
import { changeSampleWork, emptySampleSet } from "@/lib/changeSamples";
import {
  resetClassificationInputs,
  resetSampleData,
} from "@/lib/interactivePanelFlowHelper";
import { ConfirmDialog } from "./ConfirmDialog";

// const TreeBorderContainer = ({ children }: { children: React.ReactNode }) => {
//   return (
//     <div className="flex flex-row border-l pt-4  gap-x-[5px]">
//       <TreeBorder />
//       {children}
//     </div>
//   );
// };

// const TreeBorder = () => {
//   return (
//     <div className="grid grid-rows-2 w-[20px]">
//       <div className="border-b"></div>
//       <div className=""></div>
//     </div>
//   );
// };

// Fallback palette for auto-assigning a color to a new Quick Table row.
// Auto-assigned colors for new rows, cycled in order.
const QUICK_TABLE_COLORS = [
  "#EFC6D5",
  "#CC4778",
  "#FB7C54",
  "#FBC12D",
  "#A2A9F1",
  "#8E9231",
  "#00DF82",
  "#015F4D",
  "#043DCD",
  "#0372FF",
];

// Shared by the Reset link and the leave-confirmation dialog: wipes every
// step-2 classification input and returns the panel to the picker.
export const useResetDefineLUCInputs = () => {
  const mapGenerationContext = useContext(MapGenerationContext);
  const mapContext = useContext(MapContext);

  return () => resetClassificationInputs({ mapContext, mapGenerationContext });
};

// Confirmation shown when the panel-header back button would leave a flow
// that already has inputs; discarding runs the same reset as the Reset link.
export const DefineLUCLeaveDialog = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const t = useTranslations("InteractivePanel");
  const resetInputs = useResetDefineLUCInputs();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[720px] p-6">
        <DialogHeader className="space-y-2">
          <DialogTitle className="font-noto-sans text-2xl font-bold text-primary-red-pink-normal text-center">
            {t("defineLUC.leaveDialogTitle")}
          </DialogTitle>
          <DialogDescription className="font-aptos text-sm font-regular leading-5 text-text-icons-base-main text-center whitespace-pre-line">
            {t("defineLUC.leaveDialogDescription")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-x-4 pt-4">
          <Button
            variant="ghost"
            className="bg-primary-pink-hover text-primary-red-pink-normal hover:brightness-95 transition-all duration-200"
            onClick={() => {
              resetInputs();
              onOpenChange(false);
            }}
          >
            {t("defineLUC.leaveDialogDiscard")}
          </Button>
          <Button variant="primary" onClick={() => onOpenChange(false)}>
            {t("defineLUC.leaveDialogContinue")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export const DefineLUCComponent = () => {
  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const mapNames = useMapNames();
  const isChange = useWorkflow() === "change";

  const {
    defaultArray,
    selectedDefault,
    selectedCustom,
    lucQuickRows,
    lucCustomTab,
    lucQuickPhase,
    lucDefaultConfirmed,
    lucView,
    lucSource,
    setLucDefaultConfirmed,
    setLucView,
    isLUCLoading,
    setLucQuickRows,
    setLucCustomTab,
    setLucQuickPhase,
    setLucExcelConfirmed,
    setIsLUCLoading,
    LUCfile,
    spatialResolution,
    LUCfilename,
    LUCfilesize,
    setDefaultArray,
    setLUCFile,
    setLUCFilename,
    setLUCFilesize,
    haveDownloadedFile,
    setHaveDownloadedFile,
    setIsDefineLULCChanged,
    setClassArray,
    setPointingType,
    setSelectedClass,
    setQuickManualSampling
  } = useContext(MapGenerationContext);

  const {
    markerArray,
    setMarkerArray,
    markerLayerVisibilityArray,
    setMarkerLayerVisibilityArray,
    markerVectorSource,
    setPointingType: setMapPointingType,
  } = useContext(MapContext);

  const { sessionId } = useContext(GlobalContext);

  const [aiSectionOpen, setAISectionOpen] = useState(false);
  const [aiPrompt, setAIPrompt] = useState("");
  const [fileEnter, setFileEnter] = useState(false);
  const isQuickConfirmed = lucQuickPhase === "confirmed";
  const isSummaryEditing = lucQuickPhase === "locked";
  const [isQuickTableEditing, setIsQuickTableEditing] = useState(false);
  const canEditQuickRows = isQuickTableEditing;
  const [colorPopoverRowId, setColorPopoverRowId] = useState<string | null>(
    null,
  );
  const isConfirmed = isQuickConfirmed || lucDefaultConfirmed;
  const isSummaryShown = isConfirmed || isSummaryEditing;
  const isFlowView = lucView !== "picker" && !isSummaryShown;
  const summaryRows: { classId: string; name: string; color: string }[] =
    lucDefaultConfirmed
      ? DEFAULT_LUC.filter((item) => defaultArray.includes(item.id)).map(
          (item) => ({
            classId: String(item.id),
            name: item.name,
            color: item.color,
          }),
        )
      : lucQuickRows.map((r) => ({
          classId: r.classId,
          name: r.name,
          color: r.color,
        }));
  const { schemeLabel, inputMethodLabel } = useClassificationSchemeLabels();
  const summaryFileName = lucSource === "excel" ? LUCfilename : "";
  const rerenderMarkers = (hiddenClassNames: string[]) => {
    if (!markerVectorSource) return;
    markerVectorSource.clear();

    markerArray.forEach((item) => {
      if (hiddenClassNames.includes(item.name)) return;
      const markerFeature = new Feature({
        geometry: new Point(item.coordinates),
        id: item.id,
      });
      markerFeature.setStyle(
        new Style({
          image: new Icon({
            anchor: [0.5, 1],
            src: svgWithColor(item.class_color),
            size: [92, 117],
            height: 30,
          }),
        }),
      );
      markerVectorSource.addFeature(markerFeature);
    });
    markerVectorSource.changed();
  };

  const quickDuplicateNames = (() => {
    const counts = new Map<string, number>();
    lucQuickRows.forEach((r) => {
      const key = r.name.trim().toLowerCase();
      if (!key) return;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return counts;
  })();

  const isQuickRowDuplicate = (name: string) => {
    const key = name.trim().toLowerCase();
    return key !== "" && (quickDuplicateNames.get(key) ?? 0) > 1;
  };

  const hasQuickDuplicates = Array.from(quickDuplicateNames.values()).some(
    (count) => count > 1,
  );
  const canLockQuick =
    lucQuickRows.some((r) => r.name.trim() !== "") && !hasQuickDuplicates;

  const addQuickRow = () => {
    setIsDefineLULCChanged(true);
    setLucQuickRows((prev) => {
      const nextId =
        prev.reduce((acc, r) => {
          const n = parseInt(r.classId, 10);
          return Number.isFinite(n) && n > acc ? n : acc;
        }, 0) + 1;

      return [
        ...prev,
        {
          id: crypto.randomUUID(),
          classId: String(nextId),
          name: "",
          color: QUICK_TABLE_COLORS[prev.length % QUICK_TABLE_COLORS.length],
          origin: "manual",
        },
      ];
    });
  };

  const updateQuickRow = (id: string, patch: Partial<QuickTableRow>) => {
    setIsDefineLULCChanged(true);
    setLucQuickRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    );
  };

  const removeQuickRow = (id: string) => {
    setIsDefineLULCChanged(true);
    setLucQuickRows((prev) => prev.filter((r) => r.id !== id));
  };

  const importExcel = (file: File) => {
    setIsDefineLULCChanged(true);
    setIsLUCLoading(true);

    const body = new FormData();
    body.append("file", file);
    body.append("session_id", sessionId);

    fetch(LUC_UPLOAD_URL, {
      method: "POST",
      body,
    })
      .then(async (response) => {
        const json: LUCUploadRes = await response.json();

        if (!response.ok) {
          throw new Error(
            JSON.stringify(
              `${json?.error?.message || response.text}. Trace: ${json?.trace}`,
            ),
          );
        }

        setLucQuickRows((prev) => {
          const uploadedIds = new Set(json.classes.map((c) => c.class_id));
          let nextFallbackId = Math.max(
            0,
            ...uploadedIds,
            ...prev
              .map((r) => parseInt(r.classId, 10))
              .filter((n) => Number.isFinite(n)),
          );

          // Rows already in the table keep their origin; ones saved before
          // origins were tracked were typed unless a file was already loaded.
          const priorOrigin = LUCfile ? "upload" : "manual";
          const adjustedPrev = prev.map((r) => {
            const tagged = { ...r, origin: r.origin ?? priorOrigin };
            const n = parseInt(r.classId, 10);
            if (Number.isFinite(n) && !uploadedIds.has(n)) return tagged;
            nextFallbackId += 1;
            return { ...tagged, classId: String(nextFallbackId) };
          });

          const uploadedRows: QuickTableRow[] = json.classes.map((item) => ({
            id: crypto.randomUUID(),
            classId: String(item.class_id),
            name: item.class_name,
            color: item.class_color,
            origin: "upload",
          }));

          return [...adjustedPrev, ...uploadedRows];
        });
        setLucQuickPhase("editing");
        setLUCFile(file);
        setLUCFilename(file.name);
        setLUCFilesize(file.size);
      })
      .catch((e) => {
        showErrorToast({
          title: t("common.errors.readFileFailed"),
          description: t("common.errors.uploadHint"),
          error: e,
          onRetry: () => importExcel(file),
        });
      })
      .finally(() => {
        setIsLUCLoading(false);
      });
  };

  const onClickDownloadFile = () => {
    const link = document.createElement("a");
    link.href = "/csvs/" + LUC_TEMPLATE_FILENAME;
    // Set the download attribute with the desired filename
    link.download = LUC_TEMPLATE_FILENAME;

    // Append link to body, click it, and remove it
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setHaveDownloadedFile(true);
  };

  const onToggleSwitch = (num: number, checked: boolean) => {
    setIsDefineLULCChanged(true);
    // Any change after confirming invalidates the confirmation, disabling
    // Next until the user re-confirms.
    setLucDefaultConfirmed(false);

    if (!checked) {
      setDefaultArray(defaultArray.filter((item) => item !== num));
      return;
    }

    setDefaultArray([...defaultArray, num]);
  };

  const onResetInput = useResetDefineLUCInputs();

  const onDownloadClassesCsv = () => {
    downloadCsv(
      "lulc-classes.csv",
      ["ID", "Land Cover Class", "Color"],
      summaryRows.map((row, index) => [
        row.classId.trim() || String(index + 1),
        row.name,
        row.color.toUpperCase(),
      ]),
    );
  };

  // Default classes are fixed, so editing returns to the default picker;
  // own classes switch the summary into its inline edit mode. Either way
  // Next stays disabled until the classes are confirmed again.
  const onClickEditClasses = () => {
    if (lucDefaultConfirmed) {
      setLucDefaultConfirmed(false);
      setLucView("default");
      return;
    }
    setLucQuickPhase("locked");
    setLucExcelConfirmed(false);
  };

  const onUploadFile = (e: ChangeEvent<HTMLInputElement>) => {
    const target = e.target;
    const files = target?.files;

    if (!files) return;

    const file = files[0];
    if (!file) return;

    importExcel(file);

    // Allow re-selecting the same file later (onChange won't fire otherwise).
    target.value = "";
  };

  const submitFile = () => {};

  const clearUploadedTemplate = () => {
    setIsDefineLULCChanged(true);
    setLUCFile(null);
    setLUCFilename("");
    setLUCFilesize(0);
    setLucQuickRows([]);
    setLucQuickPhase("editing");
    setLucExcelConfirmed(false);

    setMarkerLayerVisibilityArray([]);
    setMarkerArray([]);
    markerVectorSource?.clear();

    const doc = document.getElementById(
      "luc-template-file-upload",
    ) as HTMLInputElement;
    if (doc) doc.value = "";
  };

  const renderQuickTable = () => (
    <>
      <div className="space-y-2">
        {lucQuickRows.length > 0 && (
          <div className="flex flex-row items-center justify-between">
            <p className="font-aptos text-md font-semibold leading-6 text-text-icons-base-second">
              {t("defineLUC.classRecordedCount", { X: lucQuickRows.length })}
            </p>
            <Button
              variant={"ghost"}
              size={"icon"}
              className={cn(
                "p-0 hover:brightness-95 cursor-pointer size-7 rounded-md",
                isQuickTableEditing && "bg-primary-pink-hover",
              )}
              onClick={() => setIsQuickTableEditing((prev) => !prev)}
            >
              <SquarePenIcon className="text-primary-red-pink-normal size-4" />
            </Button>
          </div>
        )}
      <div className="rounded-[12px] border border-neutral-400 overflow-hidden">
        <div className="flex bg-[#FAEDF2] border-b border-neutral-300 text-xs">
          <div className="w-[75px] shrink-0 px-1 py-0.5 flex items-center justify-center">
            <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main text-center">
              {t("defineLUC.idClassHeader")}
            </p>
          </div>
          <div className="w-[160px] flex-1 px-1 py-0.5 border-l border-neutral-300 flex items-center justify-center">
            <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main text-center">
              {t("defineLUC.lulcClassHeader")}
            </p>
          </div>
          <div className="w-[160px] shrink-0 px-1 py-0.5 border-l border-neutral-300 flex items-center justify-center">
            <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main text-center whitespace-nowrap">
              {t("defineLUC.colorClassHeader")}
            </p>
          </div>
          {canEditQuickRows && (
            <div className="w-6 shrink-0 border-l border-neutral-300" />
          )}
        </div>

        {lucQuickRows.length === 0 && (
          <div className="px-3 py-4 space-y-3">
            <p className="font-aptos text-md font-regular leading-6 text-neutral-500 text-center text-sm">
              {t("defineLUC.quickTableEmptyHint")}
            </p>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  // First row: drop straight into edit mode.
                  setIsQuickTableEditing(true);
                  addQuickRow();
                }}
                className="flex flex-row items-center justify-center gap-x-1.5 w-[200px] py-1.5 rounded-full bg-primary-pink-hover hover:bg-neutral-100 transition-all duration-200 cursor-pointer"
              >
                <PlusIcon className="size-4 text-primary-red-pink-normal" />
                <p className="font-aptos text-[13px] font-semibold leading-4.5 text-primary-red-pink-normal">
                  {t("defineLUC.addClass")}
                </p>
              </button>
            </div>
          </div>
        )}

        {lucQuickRows.map((row, index) => {
          const duplicate = isQuickRowDuplicate(row.name);
          return (
            <div
              key={row.id}
              className={cn(
                "flex border-b border-neutral-200 last:border-b-0",
                // Read-only rows get a hover highlight; edit mode keeps the
                // flat background so the inputs stay the focus.
                !canEditQuickRows &&
                  "hover:bg-neutral-100 transition-colors duration-150",
              )}
            >
              <div className="w-[75px] shrink-0 px-1 py-0.5 flex items-center justify-center">
                {/* Display-only row number; the real class id lives hidden
                    in row.classId. */}
                <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-main text-center">
                  {index + 1}
                </p>
              </div>
              <div className="w-[160px] flex-1 px-1 py-0.5 border-l border-neutral-200 flex flex-col justify-center">
                <Input
                  value={row.name}
                  aria-invalid={duplicate}
                  readOnly={!canEditQuickRows}
                  className="max-w-[231px] h-7"
                  onChange={(e) =>
                    updateQuickRow(row.id, { name: e.target.value })
                  }
                />
                {duplicate && (
                  <p className="mt-1 font-aptos text-xs font-regular leading-4 text-danger-600">
                    {t("defineLUC.duplicateClassError")}
                  </p>
                )}
              </div>
              <div className="w-[160px] shrink-0 px-1 py-0.5 border-l border-neutral-200 flex items-center justify-start pl-6 gap-x-2">
                <Popover
                  open={colorPopoverRowId === row.id}
                  onOpenChange={(isOpen) => {
                    setColorPopoverRowId(isOpen ? row.id : null);
                  }}
                >
                  <PopoverTrigger asChild disabled={!canEditQuickRows}>
                    <button
                      type="button"
                      className={cn(
                        "size-7 shrink-0 rounded-md border border-neutral-300",
                        !canEditQuickRows
                          ? "cursor-default"
                          : "cursor-pointer hover:brightness-95 transition-all duration-200",
                      )}
                      style={{ backgroundColor: row.color }}
                    />
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    className="w-auto p-4 space-y-3 rounded-[12px]"
                  >
                    <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main">
                      {t("defineLUC.selectClassColor")}
                    </p>
                    <div className="grid grid-cols-7 gap-2">
                      {LULC_CLASS_COLOR_PALETTE.map((color) => (
                        <button
                          key={`palette-${row.id}-${color}`}
                          type="button"
                          className={cn(
                            "size-9 rounded-md cursor-pointer hover:brightness-95 transition-all duration-200",
                            row.color.toLowerCase() === color.toLowerCase()
                              ? "ring-2 ring-primary-pink ring-offset-1"
                              : "border border-neutral-200",
                          )}
                          style={{ backgroundColor: color }}
                          onClick={() => {
                            updateQuickRow(row.id, { color });
                            setColorPopoverRowId(null);
                          }}
                        />
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
                <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-main uppercase">
                  {row.color.replace(/^#/, "")}
                </p>
              </div>
              {canEditQuickRows && (
                <div className="w-6 shrink-0 border-l border-neutral-200 flex items-center justify-center">
                  <Button
                    variant={"ghost"}
                    size={"icon"}
                    className="p-0 hover:brightness-95 cursor-pointer size-7 rounded-full"
                    onClick={() => removeQuickRow(row.id)}
                  >
                    <Trash2Icon className="text-text-icons-base-third size-4" />
                  </Button>
                </div>
              )}
            </div>
          );
        })}

        {lucQuickRows.length > 0 && canEditQuickRows && (
          <button
            type="button"
            onClick={addQuickRow}
            className="w-full flex flex-row items-center justify-center gap-x-1.5 py-2.5 border-t border-neutral-200 hover:bg-neutral-100 transition-all duration-200 cursor-pointer"
          >
            <PlusIcon className="size-4 text-primary-red-pink-normal" />
            <p className="font-aptos text-[13px] font-semibold leading-4.5 text-primary-red-pink-normal">
              {t("defineLUC.addClass")}
            </p>
          </button>
        )}
      </div>
      </div>

    </>
  );

  // Compact file-preview card shown atop the parsed table after a successful
  // upload. On the editable Excel tab it's removable (trash clears the file +
  // parsed rows); on the read-only confirmed summary it's display-only.
  const renderUploadedTemplateCard = ({ removable = true } = {}) => (
    <div className="px-3 py-3 rounded-[12px] border-2 border-dashed border-primary-pink/40 grid grid-cols-12 gap-x-4 items-center bg-primary-red-pink-light">
      <div
        className={cn(
          "flex flex-row items-center gap-x-4",
          removable ? "col-span-10" : "col-span-12",
        )}
      >
        <div className="rounded-[12px] bg-primary-red-pink-light-hover aspect-square size-18 flex justify-center items-center">
          <FileTextIcon className="text-primary-red-pink-normal size-12 aspect-square" />
        </div>
        <div className="min-w-0">
          <p className="overflow-hidden text-ellipsis whitespace-nowrap font-aptos text-lg font-bold leading-7 text-primary-red-pink-normal-active">
            {LUCfilename}
          </p>
          <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-second">
            {shortenKiloByte(LUCfilesize)}
          </p>
        </div>
      </div>

      {removable && (
        <div className="col-span-2 flex flex-row justify-end">
          <Button
            variant={"ghost"}
            className="hover:brightness-95 cursor-pointer size-7 rounded-full"
            onClick={clearUploadedTemplate}
          >
            <Trash2Icon className="text-primary-red-pink-normal size-5" />
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
        {/* Every view (scheme picker, the flows, the summary) renders flat
            under the panel title. */}
        <div>
          <div className="space-y-6">
            {isSummaryEditing ? (
              <div className="space-y-4">
                {/* The edit-mode banner renders at the panel level (in
                    InteractivePanel) so it can span the full panel width. */}
                <div className="space-y-2">
                  <div className="flex flex-row items-center justify-between">
                    <p className="font-aptos text-md font-semibold leading-6 text-text-icons-base-second">
                      {t("defineLUC.classRecordedCount", { X: summaryRows.length })}
                    </p>
                    <Button
                      variant={"primary"}
                      disabled={!canLockQuick}
                      className="h-7 px-4"
                      onClick={() => {
                        setLucQuickPhase("confirmed");
                        setLucExcelConfirmed(true);
                      }}
                    >
                      {t("defineLUC.done")}
                    </Button>
                  </div>
                  <div className="rounded-[12px] border border-neutral-400 overflow-hidden">
                    <div className="flex bg-[#FAEDF2] border-b border-neutral-300">
                      <div className="w-[75px] shrink-0 px-1 py-2 flex items-center justify-center">
                        <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main text-center">
                          {t("defineLUC.noColumnHeader")}
                        </p>
                      </div>
                      <div className="flex-1 px-1 py-2 border-l border-neutral-300 flex items-center justify-center">
                        <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main text-center">
                          {t("defineLUC.lulcClassHeader")}
                        </p>
                      </div>
                      <div className="w-[160px] shrink-0 px-1 py-2 border-l border-neutral-300 flex items-center justify-center">
                        <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main text-center whitespace-nowrap">
                          {t("defineLUC.colorClassHeader")}
                        </p>
                      </div>
                      <div className="w-8 shrink-0 border-l border-neutral-300" />
                    </div>
                    {lucQuickRows.map((row, index) => {
                      const duplicate = isQuickRowDuplicate(row.name);
                      return (
                        <div
                          key={row.id}
                          className="flex border-b border-neutral-200 last:border-b-0"
                        >
                          <div className="w-[75px] shrink-0 px-1 py-2 flex items-center justify-center">
                            <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-main text-center">
                              {index + 1}
                            </p>
                          </div>
                          <div className="flex-1 px-1 py-1 border-l border-neutral-200 flex flex-col justify-center">
                            <Input
                              value={row.name}
                              aria-invalid={duplicate}
                              className="h-7 text-center"
                              onChange={(e) =>
                                updateQuickRow(row.id, { name: e.target.value })
                              }
                            />
                            {duplicate && (
                              <p className="mt-1 font-aptos text-xs font-regular leading-4 text-danger-600 text-center">
                                {t("defineLUC.duplicateClassError")}
                              </p>
                            )}
                          </div>
                          <div className="w-[160px] shrink-0 px-1 py-2 border-l border-neutral-200 flex items-center justify-start pl-6 gap-x-2">
                            <Popover
                              open={colorPopoverRowId === `summary-${row.id}`}
                              onOpenChange={(isOpen) => {
                                setColorPopoverRowId(
                                  isOpen ? `summary-${row.id}` : null,
                                );
                              }}
                            >
                              <PopoverTrigger asChild>
                                <button
                                  type="button"
                                  className="size-7 shrink-0 rounded-md border border-neutral-300 cursor-pointer hover:brightness-95 transition-all duration-200"
                                  style={{ backgroundColor: row.color }}
                                />
                              </PopoverTrigger>
                              <PopoverContent
                                align="start"
                                className="w-auto p-4 space-y-3 rounded-[12px]"
                              >
                                <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main">
                                  {t("defineLUC.selectClassColor")}
                                </p>
                                <div className="grid grid-cols-7 gap-2">
                                  {LULC_CLASS_COLOR_PALETTE.map((color) => (
                                    <button
                                      key={`summary-palette-${row.id}-${color}`}
                                      type="button"
                                      className={cn(
                                        "size-9 rounded-md cursor-pointer hover:brightness-95 transition-all duration-200",
                                        row.color.toLowerCase() ===
                                          color.toLowerCase()
                                          ? "ring-2 ring-primary-pink ring-offset-1"
                                          : "border border-neutral-200",
                                      )}
                                      style={{ backgroundColor: color }}
                                      onClick={() => {
                                        updateQuickRow(row.id, { color });
                                        setColorPopoverRowId(null);
                                      }}
                                    />
                                  ))}
                                </div>
                              </PopoverContent>
                            </Popover>
                            <p className="font-aptos text-sm font-regular leading-5 text-text-icons-base-main uppercase">
                              {row.color.replace(/^#/, "")}
                            </p>
                          </div>
                          <div className="w-8 shrink-0 border-l border-neutral-200 flex items-center justify-center">
                            <Button
                              variant={"ghost"}
                              size={"icon"}
                              className="p-0 hover:brightness-95 cursor-pointer size-7 rounded-full"
                              onClick={() => {
                                // Deleting the last row leaves nothing to
                                // confirm, so fall back to the own flow's
                                // empty table instead of a stuck edit mode.
                                if (lucQuickRows.length === 1) {
                                  setLucQuickPhase("editing");
                                  setLucView("own");
                                }
                                removeQuickRow(row.id);
                              }}
                            >
                              <Trash2Icon className="text-text-icons-base-third size-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={addQuickRow}
                      className="w-full flex flex-row items-center justify-center gap-x-1.5 py-2.5 border-t border-neutral-200 hover:bg-neutral-100 transition-all duration-200 cursor-pointer"
                    >
                      <PlusIcon className="size-4 text-primary-red-pink-normal" />
                      <p className="font-aptos text-[13px] font-semibold leading-4.5 text-primary-red-pink-normal">
                        {t("defineLUC.addClass")}
                      </p>
                    </button>
                  </div>
                </div>
                {/* In edit mode the file card is removable (trash button). */}
                {LUCfilename && renderUploadedTemplateCard()}
              </div>
            ) : isSummaryShown ? (
              <div className="space-y-4">
                <div className="p-3 rounded-xl border-[1.5px] border-dashed border-primary-pink/40 bg-primary-red-pink-light space-y-3">
                  <div className="flex flex-row items-center justify-between gap-x-3">
                    <SummaryHeading>{t("defineLUC.classificationScheme")}</SummaryHeading>
                    {/* Identify Change: one class list for both maps. */}
                    {isChange && <MapTag>{mapNames.map1And2}</MapTag>}
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                    <SummaryField label={t("defineLUC.scheme")} value={schemeLabel} />
                    {inputMethodLabel && (
                      <SummaryField
                        label={t("basicInformation.inputMethod")}
                        value={inputMethodLabel}
                      />
                    )}
                    {summaryFileName && (
                      <SummaryField label={t("defineLUC.file")} value={summaryFileName} />
                    )}
                    <SummaryField
                      label={t("defineLUC.totalClasses")}
                      value={t("defineLUC.classCount", { X: summaryRows.length })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-row items-center justify-between gap-x-3">
                    <p className="font-aptos text-md font-bold leading-6 text-text-icons-base-main">
                      {t("defineLUC.classRecordedCount", {
                        X: summaryRows.length,
                      })}
                    </p>
                    <div className="flex flex-row items-center gap-x-4">
                      <SummaryDownloadButton
                        label={t("defineLUC.downloadCsv")}
                        onClick={onDownloadClassesCsv}
                      />
                      <SummaryEditLink
                        label={t("defineLUC.editClasses")}
                        disabled={isLUCLoading}
                        onClick={onClickEditClasses}
                      />
                    </div>
                  </div>
                  <ClassSummaryTable rows={summaryRows} />
                </div>
              </div>
            ) : lucView === "picker" ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-x-4">
                  <button
                    type="button"
                    disabled={selectedDefault}
                    onClick={() => setLucView("own")}
                    className="rounded-[12px] border border-primary-red-pink-normal p-4 text-left space-y-4 hover:bg-primary-pink-hover transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                  >
                    <div className="flex flex-row items-start justify-between">
                      <CirclePlus className="size-8 text-primary-red-pink-normal" />
                      <ChevronRight className="size-5 text-text-icons-base-main" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-aptos text-lg font-bold leading-6 text-text-icons-base-main">
                        {t("defineLUC.classifyOwnTemplate")}
                      </p>
                      <p className="font-aptos text-sm font-regular leading-5 text-neutral-500">
                        {t("defineLUC.classifyOwnCardCaption")}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={selectedCustom || spatialResolution !== "100"}
                    onClick={() => setLucView("default")}
                    className="rounded-[12px] border border-primary-red-pink-normal p-4 text-left space-y-4 hover:bg-primary-pink-hover transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                  >
                    <div className="flex flex-row items-start justify-between">
                      <List className="size-8 text-primary-red-pink-normal" />
                      <ChevronRight className="size-5 text-text-icons-base-main" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-aptos text-lg font-bold leading-6 text-text-icons-base-main">
                        {t("defineLUC.useDefaultScheme")}
                      </p>
                      <p className="font-aptos text-sm font-regular leading-5 text-neutral-500">
                        {t("defineLUC.useDefaultCardCaption")}
                      </p>
                    </div>
                  </button>
                </div>
                {isChange && (
                  <HintBox>
                    {translateOr(
                      "change.defaultOnly100Hint",
                      "Default Classification is only available when both maps use 100 m × 100 m resolution.",
                    )}
                  </HintBox>
                )}
                {/* What choosing the default scheme gives up later: step 3 uses
                    Luma's reference samples and step 4's settings are fixed
                    (isAutoPointsFlow in the step 3/4 components). */}
                <HintBox>
                  {t.rich("defineLUC.defaultSchemeHint", {
                    b: hintBold,
                    defaultName: t("defineLUC.useDefaultScheme"),
                  })}
                </HintBox>
              </div>
            ) : lucView === "own" ? (
              <div className="space-y-6">
                <div className="flex flex-row items-center gap-x-4">
                  <CirclePlus
                    className="size-12 shrink-0 text-primary-red-pink-normal"
                    strokeWidth={1.5}
                  />
                  <div>
                    <p className="font-aptos text-lg font-bold leading-6 text-text-icons-base-main">
                      {t("defineLUC.classifyOwnTemplate")}
                    </p>
                    <p className="font-aptos text-sm font-regular leading-5 text-neutral-500">
                      {t("defineLUC.classifyOwnCardCaption")}
                    </p>
                  </div>
                </div>
                <Tabs
                  value={lucCustomTab}
                  onValueChange={(value) => setLucCustomTab(value as LucCustomTab)}
                  className="gap-y-6 mb-0"
                >
                  <div className="px-0 py-0">
                    <TabsList className="w-full">
                      <TabsTrigger value="quick">
                        {t("defineLUC.quickTableTab")}
                      </TabsTrigger>
                      <TabsTrigger value="excel">
                        {t("defineLUC.excelTemplateTab")}
                      </TabsTrigger>
                    </TabsList>
                  </div>

                  <TabsContent value="quick">
                    <div className="space-y-6">
                      <p className="font-aptos text-md font-regular leading-6 text-neutral-700-baru">
                        {t("defineLUC.quickTableDescription")}
                      </p>
                      {renderQuickTable()}
                    </div>
                  </TabsContent>

                  <TabsContent value="excel">
                <div className="space-y-6">
                  <p className="font-aptos text-md font-regular leading-6 text-neutral-700-baru">
                    {t("defineLUC.classifyOwnTemplateDescription")}
                  </p>
                  {haveDownloadedFile &&
                    (LUCfile ? (
                      renderUploadedTemplateCard()
                    ) : (
                        <div
                          className={cn(
                            "p-4 border-2 border-dashed border-secondary-purple-light-hover rounded-[12px] space-y-4 transition-all duration-200 relative",
                            "min-h-40.5",
                            fileEnter && "border-primary-red-pink-normal",
                          )}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setFileEnter(true);
                          }}
                          onDragLeave={(e) => {
                            setFileEnter(false);
                          }}
                          onDragEnd={(e) => {
                            e.preventDefault();
                            setFileEnter(false);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            setFileEnter(false);
                            if (e.dataTransfer.items) {
                              [...e.dataTransfer.items].forEach((item, i) => {
                                if (item.kind === "file") {
                                  const file = item.getAsFile();
                                  if (file) {
                                    importExcel(file);
                                  }
                                  // console.log(`items file[${i}].name = ${file?.name}`);
                                }
                              });
                            } else {
                              // [...e.dataTransfer.files].forEach((file, i) => {
                              //   console.log(`… file[${i}].name = ${file.name}`);
                              // });
                            }
                          }}
                        >
                          {!fileEnter && (
                            <>
                              <div className="space-y-3">
                                <UploadIcon className="size-8 aspect-square text-text-icons-base-third mx-auto" />
                                <p className="font-aptos text-[13px] font-regular leading-4.5 text-neutrals-600 text-center">
                                  {/* Drag & drop your file here to upload. <br />
                                  Accepted format .csv, .xls, .xlsx */}
                                  {t("defineLUC.dragAndDrop")} <br />
                                  {t("defineLUC.acceptedFormat", {
                                    X: ".csv, .xls, .xlsx",
                                  })}
                                </p>
                              </div>
                              <Label
                                htmlFor="luc-template-file-upload"
                                className="w-50 mx-auto flex flex-row justify-center mb-0"
                              >
                                <div className="rounded-[12px] bg-primary-pink-hover hover:bg-primary-pink-hover hover:brightness-95 cursor-pointer w-full py-1.5 px-2 transition-all duration-200">
                                  <p className="font-aptos text-[13px] font-semibold leading-4.5 text-primary-red-pink-normal text-center">
                                    {t("defineLUC.browseFile")}
                                  </p>
                                </div>
                              </Label>
                            </>
                          )}

                          {fileEnter && (
                            <>
                              <div className="absolute flex flex-col items-center justify-center gap-y-3 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                                <UploadIcon className="size-8 aspect-square text-primary-pink mx-auto" />
                                <p className="font-aptos text-[13px] font-regular leading-4.5 text-primary-pink text-center">
                                  {t("defineLUC.useDefaultSchemeDescription")}
                                </p>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                  {!haveDownloadedFile && !LUCfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onClickDownloadFile();
                      }}
                      className="w-full py-2 rounded-[8px] bg-primary-pink-hover hover:bg-neutral-100 transition-all duration-200 cursor-pointer"
                    >
                      <p className="font-aptos text-[13px] font-semibold leading-4.5 text-primary-red-pink-normal text-center">
                        {t("defineLUC.downloadFile")}
                      </p>
                    </button>
                  )}
                  {isLUCLoading && (
                    <div className="w-full flex flex-row justify-center items-center py-2">
                      <span className="loader md"></span>
                    </div>
                  )}
                  {/* The class table is shared with Manual Input; keep it visible
                      here whenever it already has rows so switching tabs never
                      hides classes entered on the other tab. */}
                  {(LUCfile !== null || lucQuickRows.length > 0) &&
                    renderQuickTable()}
                </div>
                  </TabsContent>
                </Tabs>
                <div className="flex flex-row justify-end mt-3">
                  <Button
                    variant={"primary"}
                    disabled={!canLockQuick}
                    onClick={() => {
                      // Single-step confirm replaces the old Lock -> Confirm
                      // two-phase flow; lucExcelConfirmed keeps gating the excel
                      // path in the footer.
                      setLucQuickPhase("confirmed");
                      setIsQuickTableEditing(false);
                      setLucExcelConfirmed(true);
                    }}
                  >
                    {t("defineLUC.confirmLULCClass")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-row items-center gap-x-4">
                  <List
                    className="size-12 shrink-0 text-primary-red-pink-normal"
                    strokeWidth={1.5}
                  />
                  <div>
                    <p className="font-aptos text-lg font-bold leading-6 text-text-icons-base-main">
                      {t("defineLUC.useDefaultScheme")}
                    </p>
                    <p className="font-aptos text-sm font-regular leading-5 text-neutral-500">
                      {t("defineLUC.useDefaultCardCaption")}
                    </p>
                  </div>
                </div>
                <p className="font-aptos text-md font-regular leading-6 text-neutral-700-baru">
                  {t("defineLUC.useDefaultSchemeDescription")}
                </p>
                <div className="space-y-5">
                    <Accordion type="multiple">
                      <AccordionItem value="vegetation-acc">
                        <div className="flex flex-row items-center justify-between">
                          <div className="flex flex-row items-center space-x-2.5">
                            {/* <Switch /> */}
                            <p className="text-l-semibold text-muted-foreground">
                              {t("defineLUC.vegetation")}
                            </p>
                          </div>
                          <AccordionTrigger className="p-2"></AccordionTrigger>
                        </div>
                        <AccordionContent className="pl-[25px] mt-0 pb-0 pt-4 space-y-5">
                          <Accordion type="multiple">
                            <AccordionItem value="tree-based-system-acc">
                              <div className="flex flex-row items-center justify-between">
                                <div className="flex flex-row items-center space-x-2.5">
                                  {/* <Switch /> */}
                                  <p className="text-l-medium text-muted-foreground">
                                    {t("defineLUC.treeBasedSystem")}
                                  </p>
                                </div>
                                <AccordionTrigger className="p-2"></AccordionTrigger>
                              </div>
                              <AccordionContent className="pl-[25px] mt-0 pb-0 pt-4 space-y-5">
                                {/* <div className="flex flex-row items-center space-x-2.5">
                                  <Switch
                                    onCheckedChange={(checked) => {
                                      onToggleSwitch(9, checked);
                                    }}
                                    checked={defaultArray.includes(9)}
                                  />
                                  <p className="text-l-medium text-muted-foreground">
                                    {t("defineLUC.monoculturePlantation")}
                                  </p>
                                </div> */}

                                <Accordion type="multiple">
                                  <AccordionItem value="tree-based-system-acc">
                                    <div className="flex flex-row items-center justify-between">
                                      <div className="flex flex-row items-center space-x-2.5">
                                        {/* <Switch /> */}
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.naturalForest")}
                                          {/* {t("TBS")} */}
                                        </p>
                                      </div>
                                      <AccordionTrigger className="p-2"></AccordionTrigger>
                                    </div>
                                    <AccordionContent className="pl-[25px] mt-0 pb-0 pt-4 space-y-5">
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(1, checked);
                                          }}
                                          checked={defaultArray.includes(1)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.undisturbedDryLandForest")}
                                        </p>
                                      </div>
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(2, checked);
                                          }}
                                          checked={defaultArray.includes(2)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.loggedOverDryLandForest")}
                                        </p>
                                      </div>
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(3, checked);
                                          }}
                                          checked={defaultArray.includes(3)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.undisturbedMangroveForest")}
                                        </p>
                                      </div>
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(4, checked);
                                          }}
                                          checked={defaultArray.includes(4)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.loggedOverMangroveForest")}
                                        </p>
                                      </div>
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(5, checked);
                                          }}
                                          checked={defaultArray.includes(5)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.undisturbedSwampForest")}
                                        </p>
                                      </div>
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(6, checked);
                                          }}
                                          checked={defaultArray.includes(6)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.loggedOverSwampForest")}
                                        </p>
                                      </div>
                                    </AccordionContent>
                                  </AccordionItem>
                                </Accordion>

                                <Accordion type="multiple">
                                  <AccordionItem value="tree-based-system-acc">
                                    <div className="flex flex-row items-center justify-between">
                                      <div className="flex flex-row items-center space-x-2.5">
                                        {/* <Switch /> */}
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.monoculturePlantation")}
                                          {/* {t("TBS")} */}
                                        </p>
                                      </div>
                                      <AccordionTrigger className="p-2"></AccordionTrigger>
                                    </div>
                                    <AccordionContent className="pl-[25px] mt-0 pb-0 pt-4 space-y-5">
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(8, checked);
                                          }}
                                          checked={defaultArray.includes(8)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.treePlantation")}
                                        </p>
                                      </div>
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(9, checked);
                                          }}
                                          checked={defaultArray.includes(9)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.rubberPlantation")}
                                        </p>
                                      </div>
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(10, checked);
                                          }}
                                          checked={defaultArray.includes(10)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.oilPalmPlantation")}
                                        </p>
                                      </div>
                                      <div className="flex flex-row items-center space-x-2.5">
                                        <Switch
                                          onCheckedChange={(checked) => {
                                            onToggleSwitch(11, checked);
                                          }}
                                          checked={defaultArray.includes(11)}
                                        />
                                        <p className="text-l-medium text-muted-foreground">
                                          {t("defineLUC.otherPlantation")}
                                        </p>
                                      </div>
                                    </AccordionContent>
                                  </AccordionItem>
                                </Accordion>

                                <div className="flex flex-row items-center space-x-2.5">
                                  <Switch
                                    onCheckedChange={(checked) => {
                                      onToggleSwitch(7, checked);
                                    }}
                                    checked={defaultArray.includes(7)}
                                  />
                                  <p className="text-l-medium text-muted-foreground">
                                    {t("defineLUC.agroforestry")}
                                  </p>
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                          <Accordion type="multiple">
                            <AccordionItem value="non-tree-based-system-acc">
                              <div className="flex flex-row items-center justify-between">
                                <div className="flex flex-row items-center space-x-2.5">
                                  {/* <Switch /> */}
                                  <p className="text-l-medium text-muted-foreground">
                                    {t("defineLUC.nonTreeBasedSystem")}
                                  </p>
                                </div>
                                <AccordionTrigger className="p-2"></AccordionTrigger>
                              </div>
                              <AccordionContent className="pl-[25px] mt-0 pb-0 pt-4 space-y-5">
                                <div className="flex flex-row items-center space-x-2.5">
                                  <Switch
                                    onCheckedChange={(checked) => {
                                      onToggleSwitch(12, checked);
                                    }}
                                    checked={defaultArray.includes(12)}
                                  />
                                  <p className="text-l-medium text-muted-foreground">
                                    {t("defineLUC.grassSavanna")}
                                  </p>
                                </div>
                                <div className="flex flex-row items-center space-x-2.5">
                                  <Switch
                                    onCheckedChange={(checked) => {
                                      onToggleSwitch(13, checked);
                                    }}
                                    checked={defaultArray.includes(13)}
                                  />
                                  <p className="text-l-medium text-muted-foreground">
                                    {t("defineLUC.shrub")}
                                  </p>
                                </div>
                                <div className="flex flex-row items-center space-x-2.5">
                                  <Switch
                                    onCheckedChange={(checked) => {
                                      onToggleSwitch(14, checked);
                                    }}
                                    checked={defaultArray.includes(14)}
                                  />
                                  <p className="text-l-medium text-muted-foreground">
                                    {t("defineLUC.cropland")}
                                  </p>
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>

                    <Accordion type="multiple">
                      <AccordionItem value="non-vegetation-acc">
                        <div className="flex flex-row items-center justify-between">
                          <div className="flex flex-row items-center space-x-2.5">
                            {/* <Switch /> */}
                            <p className="text-l-semibold text-muted-foreground">
                              {t("defineLUC.nonVegetation")}
                            </p>
                          </div>
                          <AccordionTrigger className="p-2"></AccordionTrigger>
                        </div>
                        <AccordionContent className="pl-[25px] pt-5 space-y-5">
                          <div className="flex flex-row items-center space-x-2.5">
                            <Switch
                              onCheckedChange={(checked) => {
                                onToggleSwitch(15, checked);
                              }}
                              checked={defaultArray.includes(15)}
                            />
                            <p className="text-l-medium text-muted-foreground">
                              {t("defineLUC.settlement")}
                            </p>
                          </div>
                          <div className="flex flex-row items-center space-x-2.5">
                            <Switch
                              onCheckedChange={(checked) => {
                                onToggleSwitch(16, checked);
                              }}
                              checked={defaultArray.includes(16)}
                            />
                            <p className="text-l-medium text-muted-foreground">
                              {t("defineLUC.clearedLand")}
                            </p>
                          </div>
                          <div className="flex flex-row items-center space-x-2.5">
                            <Switch
                              onCheckedChange={(checked) => {
                                onToggleSwitch(17, checked);
                              }}
                              checked={defaultArray.includes(17)}
                            />
                            <p className="text-l-medium text-muted-foreground">
                              {t("defineLUC.water")}
                            </p>
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  </div>
                  <div className="flex flex-row justify-end mt-3">
                    <Button
                      variant={"primary"}
                      disabled={defaultArray.length === 0}
                      onClick={() => setLucDefaultConfirmed(true)}
                    >
                      {t("defineLUC.confirmLULCClass")}
                    </Button>
                  </div>
                </div>
            )}
          </div>

          <input
            id="luc-template-file-upload"
            type="file"
            className="hidden"
            accept=".csv,.xls,.xlsx"
            multiple={false}
            onChange={onUploadFile}
          />
        </div>
    </div>
  );
};

export const DefineLUCFooter = () => {
  const mapGenerationContext = useContext(MapGenerationContext);
  const mapContext = useContext(MapContext);
  const {
    uploadedFilesArray,
    sampleQuality,
    setStepKey,
    setProgressPanelIndex,
    defaultArray,
    selectedDefault,
    selectedCustom,
    lucSource,
    lucQuickRows,
    lucQuickPhase,
    lucExcelConfirmed,
    lucDefaultConfirmed,
    lucView,
    LUCfilesize,
    isLUCLoading,
    setIsLUCLoading,
    setClassArray,
    setLUCFile,
    setLUCFilename,
    setLUCFilesize,
    setDefaultArray,
    setIsDefineLULCChanged,
    setDataTrainingActiveTab,
    classArray,
    setQuickManualSampling,
    sampleSets,
    setSampleSets,
  } = mapGenerationContext;

  const { markerArray, setMarkerArray, renderArrayToMarkerVector } =
    mapContext;

  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const workflow = useWorkflow();
  const isChange = workflow === "change";
  // A page whose next step is not built yet sends nothing on from here.
  const isNextStepAvailable = isStepAvailable(workflow, 3);
  // Identify Change opens step 3 on "your maps": samples are added per map.
  const samplesPanel = isChange
    ? PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY
    : PANEL_COMPONENT_KEY.DATA_TRAINING;
  const { isSaving, runWithSaving } = useSavingTransition();
  const [isResetSamplesDialogOpen, setIsResetSamplesDialogOpen] =
    useState(false);

  const { sessionId } = useContext(GlobalContext);

  const validQuickRows = lucQuickRows.filter((r) => r.name.trim() !== "");

  const hasDuplicateQuickNames = (() => {
    const seen = new Set<string>();
    for (const r of validQuickRows) {
      const key = r.name.trim().toLowerCase();
      if (seen.has(key)) return true;
      seen.add(key);
    }
    return false;
  })();

  const isNextDisabled =
    (!selectedCustom && !selectedDefault) ||
    isLUCLoading ||
    (lucSource === "excel" &&
      (LUCfilesize > LUC_TEMPLATE_FILE_SIZE_LIMIT || !lucExcelConfirmed)) ||
    (lucSource === "quick" &&
      (hasDuplicateQuickNames || lucQuickPhase !== "confirmed")) ||
    (lucSource === "default" && !lucDefaultConfirmed);

  const isBackDisabled = isLUCLoading;

  // The step-back button only appears before a classification method is
  // chosen (picker) and after classes are confirmed; while a flow (or the
  // summary's edit mode) is open, the panel-header back handles navigation.
  const showBackButton =
    lucView === "picker" || lucQuickPhase === "confirmed" || lucDefaultConfirmed;

  // Next acts on step 2's final panel, the confirmed summary. The scheme
  // picker shows it too, disabled, so the way forward is visible there.
  const isFinalPanel = lucQuickPhase === "confirmed" || lucDefaultConfirmed;
  const isPickerPanel = lucView === "picker" && !isFinalPanel;
  const showNextButton = isFinalPanel || isPickerPanel;

  // The classes step 2 would hand to step 3, in submit order.
  const confirmedClasses = getConfirmedClasses({
    lucSource,
    defaultArray,
    lucQuickRows,
  });

  const onClickNext = async ({ confirmedReset = false } = {}) => {
    if (canSkipClassSubmit(confirmedClasses, classArray)) {
      setDataTrainingActiveTab("upload");
      setStepKey(samplesPanel);
      // WIP NEED CONFIRM
      setProgressPanelIndex(2);
      return;
    }

    // New classes invalidate step 3. Warn first when that throws away work
    // the user did (files, on-screen points, a score); auto-placed
    // reference points are simply placed again.
    const hasSampleWork = hasUserSampleWork(
      isChange
        ? changeSampleWork(sampleSets)
        : {
            uploadedFileCount: uploadedFilesArray.length,
            ossPointCount: markerArray.filter((m) => m.source === "oss").length,
            hasScore: sampleQuality !== null,
          },
    );
    if (hasSampleWork && !confirmedReset) {
      setIsResetSamplesDialogOpen(true);
      return;
    }

    if (lucSource === "excel") {
      // The file was already uploaded + parsed when it was selected, so Next
      // just advances to the Data Training step. Seed classArray from the
      // confirmed rows the way main seeds it from the upload response — the
      // Data Training step and On-Screen Sampling read it for the class list.
      // No LUC_UPDATE_URL call here: that endpoint auto-places training
      // points, and the excel flow places them manually.
      resetSampleData({ mapContext, mapGenerationContext });
      setClassArray(confirmedClasses.map(toSubmittedClass));

      setIsDefineLULCChanged(false);
      setProgressPanelIndex(2);
      setDataTrainingActiveTab("upload");
      setStepKey(samplesPanel);
      return;
    }

    setIsLUCLoading(true);

    // Quick table and default scheme both submit as JSON. The backend only
    // auto-places reference training points when the classes match the
    // default scheme; quick-table classes come back with no points and the
    // user samples them manually on step 3.
    const classes = confirmedClasses.map((item) => ({
      id: typeof item.id === "string" ? item.id.trim() : item.id,
      name: item.name.trim(),
      color: item.color,
    }));

    fetch(LUC_UPDATE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        session_id: sessionId,
        classes: classes.map((item) => ({
          id: item.id,
          class: item.name,
          color: item.color,
        })),
      }),
    })
      .then(async (response) => {
        const json: LUCUpdateRes = await response.json();

        if (!response.ok) {
          throw new Error(
            JSON.stringify(
              `${json?.error?.message || response.text}. Trace: ${json?.trace}`,
            ),
          );
        }

        // Clear step 3 only once the new classes are saved, so a failed
        // request leaves the old samples in place.
        resetSampleData({ mapContext, mapGenerationContext });
        setClassArray(confirmedClasses.map(toSubmittedClass));

        const markerArr: Marker[] = json.training_data.map((item) => {
          const uuid = crypto.randomUUID();
          const coord = [
            fromLonLat(item.geom.coordinates)[0],
            fromLonLat(item.geom.coordinates)[1],
          ] as [number, number];
          return {
            class_color: item.class_color,
            class_id: item.class_id,
            coordinates: coord,
            name: item.class_name,
            id: uuid,
            map_feature: new Feature({
              geometry: new Point(coord),
              id: uuid,
              property: {
                class_name: item.class_name,
              },
            }),
          };
        });

        markerArr.forEach((item) => {
          if (!item.map_feature) return;
          item.map_feature.setStyle(
            new Style({
              image: new Icon({
                anchor: [0.5, 1], // Anchor the bottom center of the icon
                src: svgWithColor(item.class_color),
                // src: "/images/marker.webp", // Use your own icon URL
                size: [92, 117],
                height: 30,
              }),
            }),
          );
        });

        if (isChange) {
          // Identify Change: each map has its own samples. Reference points
          // come back for both maps and are already stored for both; own
          // classes come back empty and are sampled map by map.
          const plainMarkers = (
            items: LUCUpdateRes["training_data"],
          ): Marker[] =>
            items.map((item) => ({
              class_color: item.class_color,
              class_id: item.class_id,
              coordinates: [
                fromLonLat(item.geom.coordinates)[0],
                fromLonLat(item.geom.coordinates)[1],
              ],
              name: item.class_name,
              id: crypto.randomUUID(),
            }));
          const markers1 = plainMarkers(json.training_data);
          const markers2 = plainMarkers(json.training_data_2 ?? []);
          setSampleSets({
            1: {
              ...emptySampleSet(),
              markers: markers1,
              isSaved: markers1.length > 0,
            },
            2: {
              ...emptySampleSet(),
              markers: markers2,
              isSaved: markers2.length > 0,
            },
          });
        } else {
          setMarkerArray(markerArr);

          renderArrayToMarkerVector(markerArr);
        }

        setQuickManualSampling(lucSource === "quick" && markerArr.length === 0);

        setIsDefineLULCChanged(false);
        setProgressPanelIndex(2);
        setDataTrainingActiveTab("upload");
        setStepKey(samplesPanel);
      })
      .catch((e) => {
        showErrorToast({
          title: t("common.errors.submitClassesFailed"),
          error: e,
          onRetry: () => void onClickNext(),
        });
      })
      .finally(() => {
        setIsLUCLoading(false);
      });

    return;
  };

  const clearFile = () => {
    setLUCFile(null);
    setLUCFilename("");
    setLUCFilesize(0);

    const doc = document.getElementById(
      "luc-template-file-upload",
    ) as HTMLInputElement;
    if (!doc) return;

    doc.value = "";
  };

  const { goToStep } = useStepNavigation();
  const onClickBack = () => goToStep(1);

  return (
    <>
    <ConfirmDialog
      isVisible={isResetSamplesDialogOpen}
      onCancel={() => setIsResetSamplesDialogOpen(false)}
      onConfirm={() => {
        setIsResetSamplesDialogOpen(false);
        runWithSaving(() => onClickNext({ confirmedReset: true }));
      }}
      title={t("defineLUC.resetSamplesTitle")}
      subtitle={t("defineLUC.resetSamplesDescription")}
      confirmButtonCaption={t("defineLUC.resetSamplesConfirm")}
      cancelButtonCaption={t("common.cancel")}
    />
    {!isNextStepAvailable && showNextButton && !isPickerPanel && (
      <p className="px-3 pt-3 text-right font-aptos text-sm leading-5 text-neutral-500">
        {translateOr(
          "change.step3ComingNext",
          "Samples for two maps are coming next.",
        )}
      </p>
    )}
    <div className="p-3 pt-4 gap-x-2 flex flex-row">
      {showBackButton && (
        <Button
          disabled={isBackDisabled}
          onClick={onClickBack}
          variant={"outline"}
          size={"icon"}
          className="shrink-0"
        >
          <ChevronLeft className="text-primary-pink size-4" />
        </Button>
      )}
      {showNextButton && isLUCLoading && (
        <div className="flex-1 h-10 flex flex-row justify-center items-center">
          <span className="loader md"></span>
        </div>
      )}
      {showNextButton && !isLUCLoading && (
        <Button
          onClick={() => runWithSaving(onClickNext)}
          disabled={
            isNextDisabled || isSaving || isPickerPanel || !isNextStepAvailable
          }
          variant="primary"
          // On the picker it sits at the right, as in steps 1 and 4.
          className={isPickerPanel ? "ml-auto w-1/2" : "flex-1"}
        >
          {isSaving ? (
            <>
              <span className="loader sm"></span>
              {t("common.saving")}
            </>
          ) : (
            <>
              {t("common.next")}
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      )}
    </div>
    </>
  );
};
