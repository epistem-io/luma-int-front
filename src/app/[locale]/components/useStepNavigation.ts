"use client";

import { PANEL_COMPONENT_KEY } from "@/constants";
import { MapContext } from "@/contexts/mapContext";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import { useIsSavingTransitionPending } from "@/lib/hooks";
import { panelToWizardStep } from "@/lib/sessionCheckpoint";
import { canSkipClassSubmit, getConfirmedClasses } from "@/lib/lucFlow";
import {
  canJumpForward,
  canJumpToStep,
  getDirtySteps,
  getFilledSteps,
  getStepTarget,
  isNavigationBusy,
  isViewOnly as getIsViewOnly,
  MAP_PROGRESS_INDEX,
  type WizardStep,
} from "@/lib/stepRules";
import { useContext } from "react";
import { useWorkflow } from "@/contexts/workflowContext";
import { isStepAvailable } from "@/lib/workflow";
import { areBothMapsSampled } from "@/lib/changeSamples";

// The one place that moves between steps, so the step bar and every Back
// button behave the same (panel, progress index, sample-point visibility).
export const useStepNavigation = () => {
  const {
    stepKey,
    setStepKey,
    progressPanelIndex,
    setProgressPanelIndex,
    isLUCLoading,
    isUploadingTrainingFile,
    isUpdatingTrainingData,
    isSampleQualityLoading,
    isMapGenerationLoading,
    furthestProgressIndex,
    isBasicInformationChangeInput,
    lucQuickPhase,
    lucDefaultConfirmed,
    lucSource,
    defaultArray,
    lucQuickRows,
    classArray,
    isTrainingDataChanged,
    uploadedFilesArray,
    sampleSets,
    activeSampleMap,
    sampleQualityLoadingMaps,
  } = useContext(MapGenerationContext);
  const {
    markerVectorLayer,
    isPreviewingMosaic: isPreviewingMosaic1,
    isPreviewingMosaic2,
    markerArray,
  } = useContext(MapContext);
  // Identify Change's step 1 is only saved once both maps show a composite.
  const workflow = useWorkflow();
  const isPreviewingMosaic =
    workflow === "change"
      ? isPreviewingMosaic1 && isPreviewingMosaic2
      : isPreviewingMosaic1;
  const isSavingTransition = useIsSavingTransitionPending();

  const isMapFlow = progressPanelIndex >= MAP_PROGRESS_INDEX;
  const isViewOnly = getIsViewOnly(progressPanelIndex, stepKey);
  // While browsing from Your Map the viewed step is "current"; otherwise
  // the step the user is working on.
  const activeStepIndex = isViewOnly
    ? panelToWizardStep(stepKey) - 1
    : progressPanelIndex;
  // Identify Change: a map's sample editor is left through its own footer
  // (save, or discard after a warning), not through the step bar.
  const isEditingMapSamples = workflow === "change" && activeSampleMap !== null;
  const isBusy =
    isEditingMapSamples ||
    isNavigationBusy({
      isLUCLoading,
      isUploadingTrainingFile,
      isUpdatingTrainingData,
      isSampleQualityLoading:
        isSampleQualityLoading || sampleQualityLoadingMaps.length > 0,
      isMapGenerationLoading,
      isSavingTransition,
      stepKey,
    });

  // Forward jumps (to a step already reached) must not skip work that only
  // a step's Next does, so every step they pass has to be saved.
  const isStep2Confirmed = lucQuickPhase === "confirmed" || lucDefaultConfirmed;
  // Identify Change needs stored samples for both maps.
  const hasSamples =
    workflow === "change"
      ? areBothMapsSampled(sampleSets)
      : markerArray.length > 0 || uploadedFilesArray.length > 0;
  const dirtySteps = getDirtySteps({
    stepKey,
    isPreviewingMosaic,
    isBasicInformationChangeInput,
    isStep2Confirmed,
    classesMatchSubmitted: canSkipClassSubmit(
      getConfirmedClasses({ lucSource, defaultArray, lucQuickRows }),
      classArray,
    ),
    // Identify Change stores a map's samples when its editor is left, so
    // step 3 is unsaved only while both maps are not yet sampled.
    isTrainingDataChanged: workflow === "change" ? false : isTrainingDataChanged,
    hasSamples,
  });
  const filledSteps = getFilledSteps({
    furthestProgressIndex,
    isStep2Confirmed,
    hasSamples,
  });

  const canJumpTo = (step: WizardStep) =>
    !isBusy &&
    // Identify Change has no step 4 yet.
    isStepAvailable(workflow, step) &&
    step - 1 !== activeStepIndex &&
    (canJumpToStep(step, progressPanelIndex) ||
      canJumpForward({
        step,
        progressPanelIndex,
        furthestProgressIndex,
        dirtySteps,
      }));

  // Sample points are hidden by default; the step 3 summary shows them
  // again itself (except in view-only mode, where the map stays as is).
  const goToStep = (step: WizardStep) => {
    const target = getStepTarget(step);
    markerVectorLayer?.setOpacity(0);
    // Browsing from Your Map keeps the map's progress so it stays view-only.
    if (!isMapFlow) setProgressPanelIndex(target.progressPanelIndex);
    setStepKey(target.stepKey);
  };

  const goToYourMap = () => {
    markerVectorLayer?.setOpacity(0);
    setStepKey(PANEL_COMPONENT_KEY.YOUR_MAP);
  };

  return {
    isViewOnly,
    activeStepIndex,
    filledSteps,
    isBusy,
    canJumpTo,
    goToStep,
    goToYourMap,
  };
};
