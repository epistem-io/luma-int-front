import { AREA_SCOPING_TYPE, PANEL_COMPONENT_KEY } from "@/constants";
import type { SampleSet, SampleSets } from "./changeSamples";
import { MAP_PROGRESS_INDEX } from "./stepRules";
import type { Workflow } from "./workflow";

export const CHECKPOINT_VERSION = 2;

export interface CheckpointOwner {
  email: string;
  id?: string | number;
}

export interface CheckpointMarker {
  coordinates: [number, number];
  id: string;
  name: string;
  class_id: number;
  class_color: string;
  source?: "oss";
}

export interface CheckpointUploadedFile {
  name: string;
  size: number;
}

/** Identify Change: one map's sample data (step 3). */
export interface CheckpointSampleSet {
  method: "oss" | "upload";
  /** Stored on the server. False = points placed but not saved yet. */
  saved: boolean;
  markers: CheckpointMarker[];
  uploadedFiles: CheckpointUploadedFile[];
}

export type CheckpointSampleSets = Record<1 | 2, CheckpointSampleSet>;

/** Identify Change: the later period's own step-1 settings. */
export interface CheckpointMap2 {
  temporalCoverage: string;
  temporalCoverageUnit: string;
  satelliteSource: string;
  maximumCloudCover: number;
}

export interface CheckpointDrafts {
  step: 1 | 2 | 3 | 4;
  luc?: {
    lucQuickRows: QuickTableRow[];
    defaultArray: number[];
    lucView: string;
    lucCustomTab: string;
  };
  params?: {
    selectedPredictors: string[];
    numberOfTrees: string;
    splitRatio?: number;
  };
}

export interface SessionCheckpoint {
  version: typeof CHECKPOINT_VERSION;
  savedAt: string; // ISO timestamp, stamped by the writer
  owner: CheckpointOwner | null;
  /** The page this checkpoint belongs to. Absent = Generate Map. */
  workflow?: Workflow;
  sessionId: string;
  lastStepWithData: 1 | 2 | 3 | 4 | 5;
  stepKey: PANEL_COMPONENT_KEY;
  progressPanelIndex: number;
  /** Furthest step reached (progress index). Optional for older checkpoints. */
  furthestProgressIndex?: number;
  basicInfo?: {
    areaScopingType: AREA_SCOPING_TYPE;
    polygonGeoJSON: string | null;
    polygonArea: number;
    polygonFileName: string;
    polygonFileSize: number;
    polygonData: { area_size: number; id: string } | null;
    regency?: RegencyOption | null;
    spatialResolution: string;
    temporalCoverage: string;
    temporalCoverageUnit: string;
    satelliteSource: string;
    maximumCloudCover: number;
    /** Optional so checkpoints saved before the step 1 lock still load. */
    hasLeftStep1?: boolean;
    /** Identify Change only: Map 2's period and satellite. */
    map2?: CheckpointMap2;
  };
  luc?: {
    lucSource: "" | "quick" | "excel" | "default";
    lucView: string;
    lucCustomTab: string;
    lucQuickPhase: "editing" | "locked" | "confirmed";
    lucExcelConfirmed: boolean;
    lucDefaultConfirmed: boolean;
    lucQuickRows: QuickTableRow[];
    defaultArray: number[];
    classArray: LUCClass[];
    LUCfilename: string;
    LUCfilesize: number;
  };
  training?: {
    method: "oss" | "upload";
    // True only when the user confirmed the sample data (step 3 recorded);
    // markers are persisted earlier because the quick/default flow auto-places
    // points on entering step 3.
    confirmed: boolean;
    markers: CheckpointMarker[];
    uploadedFiles: CheckpointUploadedFile[];
    sampleQualityConfirmed: boolean;
  };
  /** Identify Change only, instead of `training`: each map's samples. */
  trainingByMap?: CheckpointSampleSets;
  params?: {
    selectedPredictors: string[];
    numberOfTrees: string;
    minLeafPopulation: string;
    /** Optional so checkpoints saved before this field existed still load. */
    splitRatio?: number;
  };
  mapGenerated?: boolean;
  drafts?: CheckpointDrafts;
}

export interface CheckpointInputs {
  owner: CheckpointOwner | null;
  workflow: Workflow;
  sessionId: string;
  stepKey: PANEL_COMPONENT_KEY;
  progressPanelIndex: number;
  areaScopingType: AREA_SCOPING_TYPE;
  polygonGeoJSON: string | null;
  areaScopingPolygonArea: number;
  areaScopingPolygonFileName: string;
  areaScopingPolygonFileSize: number;
  polygonData: { area_size: number; id: string } | null;
  areaScopingRegency: RegencyOption | null;
  spatialResolution: string;
  temporalCoverage: string;
  temporalCoverageUnit: string;
  satelliteSource: string;
  maximumCloudCover: number;
  /** Map 2's step-1 settings; only read when workflow is "change". */
  map2: CheckpointMap2;
  hasLeftStep1: boolean;
  furthestProgressIndex: number;
  lucSource: "" | "quick" | "excel" | "default";
  lucView: string;
  lucCustomTab: string;
  lucQuickPhase: "editing" | "locked" | "confirmed";
  lucExcelConfirmed: boolean;
  lucDefaultConfirmed: boolean;
  lucQuickRows: QuickTableRow[];
  defaultArray: number[];
  classArray: LUCClass[];
  LUCfilename: string;
  LUCfilesize: number;
  dataTrainingActiveTab: "upload" | "oss";
  markerArray: CheckpointMarker[];
  uploadedFiles: CheckpointUploadedFile[];
  isTrainingDataChanged: boolean;
  sampleQualityConfirmed: boolean;
  /** Each map's samples; only read when workflow is "change". */
  sampleSets?: CheckpointSampleSets | null;
  selectedPredictors: string[];
  numberOfTrees: string;
  minLeafPopulation: string;
  splitRatio: number;
  mapGenerated: boolean;
}

// The page a checkpoint belongs to. Checkpoints saved before Identify Change
// existed carry no workflow: they are Generate Map.
export const checkpointWorkflow = (cp: { workflow?: unknown }): Workflow =>
  cp.workflow === "change" ? "change" : "generate";

// Identify Change needs both periods before step 1 counts as recorded.
export const isStep1Recorded = (i: CheckpointInputs): boolean =>
  i.sessionId !== "" &&
  i.polygonData !== null &&
  i.temporalCoverage !== "" &&
  (i.workflow !== "change" || i.map2.temporalCoverage !== "");

export const isStep2Recorded = (i: CheckpointInputs): boolean =>
  i.lucQuickPhase === "confirmed" || i.lucDefaultConfirmed;

const hasSampleSetData = (set: CheckpointSampleSet): boolean =>
  set.markers.length > 0 || set.uploadedFiles.length > 0;

// Identify Change records step 3 once both maps have stored samples.
export const isStep3Recorded = (i: CheckpointInputs): boolean => {
  if (i.workflow === "change") {
    const sets = i.sampleSets;
    return (
      !!sets &&
      ([1, 2] as const).every(
        (mapIndex) => sets[mapIndex].saved && sets[mapIndex].markers.length > 0,
      )
    );
  }
  return (
    !i.isTrainingDataChanged &&
    (i.markerArray.length > 0 || i.uploadedFiles.length > 0)
  );
};

const toCheckpointSampleSet = (set: SampleSet): CheckpointSampleSet => ({
  method: set.activeTab,
  saved: set.isSaved,
  markers: set.markers.map(
    ({ coordinates, id, name, class_id, class_color, source }) => ({
      coordinates,
      id,
      name,
      class_id,
      class_color,
      source,
    }),
  ),
  uploadedFiles: set.uploadedFiles.map((file) => ({
    name: file.filename || file.file.name,
    size: file.filesize || file.file.size,
  })),
});

export const toCheckpointSampleSets = (
  sets: SampleSets,
): CheckpointSampleSets => ({
  1: toCheckpointSampleSet(sets[1]),
  2: toCheckpointSampleSet(sets[2]),
});

// The score is not kept: it is checked again after a restore.
const fromCheckpointSampleSet = (set: CheckpointSampleSet): SampleSet => ({
  markers: set.markers.map((marker) => ({ ...marker })),
  uploadedFiles: set.uploadedFiles.map((file) => ({
    file: new File([], file.name),
    filename: file.name,
    filesize: file.size,
    training_data: [],
  })),
  activeTab: set.method,
  isSaved: set.saved,
  quality: null,
  qualityError: "",
  qualityComposite: null,
});

export const fromCheckpointSampleSets = (
  sets: CheckpointSampleSets,
): SampleSets => ({
  1: fromCheckpointSampleSet(sets[1]),
  2: fromCheckpointSampleSet(sets[2]),
});

// Progress reaches the map index only after step 4's parameters were
// submitted, so browsing earlier steps from Your Map still counts.
export const isStep4Recorded = (i: CheckpointInputs): boolean =>
  i.stepKey === PANEL_COMPONENT_KEY.LULC_PARAMS_SUMMARY ||
  i.stepKey === PANEL_COMPONENT_KEY.YOUR_MAP ||
  i.progressPanelIndex >= MAP_PROGRESS_INDEX;

export const isStep5Recorded = (i: CheckpointInputs): boolean => i.mapGenerated;

export function computeLastStepWithData(
  i: CheckpointInputs,
): 0 | 1 | 2 | 3 | 4 | 5 {
  if (!isStep1Recorded(i)) return 0;
  if (isStep5Recorded(i)) return 5;
  if (isStep4Recorded(i)) return 4;
  if (isStep3Recorded(i)) return 3;
  if (isStep2Recorded(i)) return 2;
  return 1;
}

// Sub-panels can't be landed on directly after a refresh (they depend on
// transient map interactions); fall back to their parent panel.
export function toResumePanel(
  stepKey: PANEL_COMPONENT_KEY,
  workflow: Workflow = "generate",
): PANEL_COMPONENT_KEY {
  switch (stepKey) {
    case PANEL_COMPONENT_KEY.NULL:
    case PANEL_COMPONENT_KEY.AREA_SCOPING:
      return PANEL_COMPONENT_KEY.BASIC_INFORMATION;
    case PANEL_COMPONENT_KEY.OSS:
    case PANEL_COMPONENT_KEY.DATA_TRAINING:
      // Identify Change resumes step 3 on "your maps": which map's editor
      // was open is not kept.
      return workflow === "change"
        ? PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY
        : PANEL_COMPONENT_KEY.DATA_TRAINING;
    default:
      return stepKey;
  }
}

export function panelToWizardStep(
  stepKey: PANEL_COMPONENT_KEY,
): 1 | 2 | 3 | 4 | 5 {
  switch (stepKey) {
    case PANEL_COMPONENT_KEY.DEFINE_LUC:
      return 2;
    case PANEL_COMPONENT_KEY.DATA_TRAINING:
    case PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY:
    case PANEL_COMPONENT_KEY.OSS:
      return 3;
    case PANEL_COMPONENT_KEY.LULC_PARAMS:
    case PANEL_COMPONENT_KEY.LULC_PARAMS_SUMMARY:
      return 4;
    case PANEL_COMPONENT_KEY.YOUR_MAP:
      return 5;
    default:
      // BASIC_INFORMATION, AREA_SCOPING, BASIC_INFORMATION_SUMMARY, NULL
      return 1;
  }
}

// Sample pins stay hidden past step 3 (same as the step 3 → 4 transition)
// and while an earlier step is viewed from Your Map.
export const shouldHideRestoredMarkers = (cp: SessionCheckpoint): boolean =>
  panelToWizardStep(cp.stepKey) >= 4 ||
  cp.progressPanelIndex >= MAP_PROGRESS_INDEX;

// How far the step bar may jump forward. Older checkpoints infer it from
// where the user was and the last step with recorded data.
export const restoredFurthestProgressIndex = (cp: SessionCheckpoint): number =>
  cp.furthestProgressIndex ??
  Math.max(cp.progressPanelIndex, cp.lastStepWithData - 1);

// Step 1 locks (except the satellite) once the user has moved on to step 2.
// Checkpoints from before the flag existed infer it from how far they got.
export const restoredHasLeftStep1 = (cp: SessionCheckpoint): boolean =>
  cp.basicInfo?.hasLeftStep1 ??
  (cp.lastStepWithData >= 2 || panelToWizardStep(cp.stepKey) >= 2);

export function buildDrafts(i: CheckpointInputs): CheckpointDrafts | undefined {
  if (i.stepKey === PANEL_COMPONENT_KEY.DEFINE_LUC && !isStep2Recorded(i)) {
    return {
      step: 2,
      luc: {
        lucQuickRows: i.lucQuickRows,
        defaultArray: i.defaultArray,
        lucView: i.lucView,
        lucCustomTab: i.lucCustomTab,
      },
    };
  }
  if (i.stepKey === PANEL_COMPONENT_KEY.LULC_PARAMS && !isStep4Recorded(i)) {
    return {
      step: 4,
      params: {
        selectedPredictors: i.selectedPredictors,
        numberOfTrees: i.numberOfTrees,
        splitRatio: i.splitRatio,
      },
    };
  }
  return undefined;
}

export function buildCheckpoint(
  i: CheckpointInputs,
  drafts?: CheckpointDrafts,
): SessionCheckpoint | null {
  const lastStep = computeLastStepWithData(i);
  if (lastStep === 0) return null;

  // Resume where the user actually was, not at the last confirmed step.
  const checkpoint: SessionCheckpoint = {
    version: CHECKPOINT_VERSION,
    savedAt: "",
    owner: i.owner,
    sessionId: i.sessionId,
    lastStepWithData: lastStep,
    stepKey: toResumePanel(i.stepKey, i.workflow),
    progressPanelIndex: i.progressPanelIndex,
    furthestProgressIndex: i.furthestProgressIndex,
    basicInfo: {
      areaScopingType: i.areaScopingType,
      polygonGeoJSON: i.polygonGeoJSON,
      polygonArea: i.areaScopingPolygonArea,
      polygonFileName: i.areaScopingPolygonFileName,
      polygonFileSize: i.areaScopingPolygonFileSize,
      polygonData: i.polygonData,
      regency: i.areaScopingRegency,
      spatialResolution: i.spatialResolution,
      temporalCoverage: i.temporalCoverage,
      temporalCoverageUnit: i.temporalCoverageUnit,
      satelliteSource: i.satelliteSource,
      maximumCloudCover: i.maximumCloudCover,
      hasLeftStep1: i.hasLeftStep1,
    },
  };

  // Generate Map checkpoints keep their old shape: no new keys.
  if (i.workflow === "change" && checkpoint.basicInfo) {
    checkpoint.workflow = "change";
    checkpoint.basicInfo.map2 = { ...i.map2 };
  }

  if (isStep2Recorded(i)) {
    checkpoint.luc = {
      lucSource: i.lucSource,
      lucView: i.lucView,
      lucCustomTab: i.lucCustomTab,
      lucQuickPhase: i.lucQuickPhase,
      lucExcelConfirmed: i.lucExcelConfirmed,
      lucDefaultConfirmed: i.lucDefaultConfirmed,
      lucQuickRows: i.lucQuickRows,
      defaultArray: i.defaultArray,
      classArray: i.classArray,
      LUCfilename: i.LUCfilename,
      LUCfilesize: i.LUCfilesize,
    };
  }

  if (i.workflow === "change") {
    // Each map has its own samples; the single `training` block is not used.
    if (
      i.sampleSets &&
      (hasSampleSetData(i.sampleSets[1]) || hasSampleSetData(i.sampleSets[2]))
    ) {
      checkpoint.trainingByMap = i.sampleSets;
    }
  } else if (i.markerArray.length > 0 || i.uploadedFiles.length > 0) {
    checkpoint.training = {
      method: i.dataTrainingActiveTab === "oss" ? "oss" : "upload",
      confirmed: isStep3Recorded(i),
      markers: i.markerArray,
      uploadedFiles: i.uploadedFiles,
      sampleQualityConfirmed: i.sampleQualityConfirmed,
    };
  }

  if (isStep4Recorded(i)) {
    checkpoint.params = {
      selectedPredictors: i.selectedPredictors,
      numberOfTrees: i.numberOfTrees,
      minLeafPopulation: i.minLeafPopulation,
      splitRatio: i.splitRatio,
    };
  }

  if (isStep5Recorded(i)) {
    checkpoint.mapGenerated = true;
  }

  if (drafts) {
    checkpoint.drafts = drafts;
  }

  return checkpoint;
}

export function isCheckpointOwner(
  cp: SessionCheckpoint,
  user: { email: string } | null | undefined,
): boolean {
  if (!user || !cp.owner) return false;
  return (
    cp.owner.email.trim().toLowerCase() === user.email.trim().toLowerCase()
  );
}

export function shouldOfferResume(
  cp: SessionCheckpoint | null,
  user: { email: string } | null | undefined,
  currentSessionId: string,
): cp is SessionCheckpoint {
  return (
    cp !== null &&
    currentSessionId === "" &&
    cp.lastStepWithData >= 1 &&
    isCheckpointOwner(cp, user)
  );
}
