import { describe, expect, it } from "vitest";

import { PANEL_COMPONENT_KEY } from "@/constants";
import {
  canJumpForward,
  furthestAfterImprovement,
  getFilledSteps,
  getImprovementBanner,
  getImprovementTarget,
  haveSamplesChanged,
  isImprovementAvailable,
  isViewOnly,
  MAP_PROGRESS_INDEX,
} from "./stepRules";

describe("haveSamplesChanged", () => {
  const samples = [
    { id: "a", class_id: 1 },
    { id: "b", class_id: 2 },
  ];

  it("sees a removed point", () => {
    expect(haveSamplesChanged(samples, [samples[0]])).toBe(true);
  });

  it("sees a point given another class", () => {
    expect(
      haveSamplesChanged(samples, [samples[0], { id: "b", class_id: 1 }]),
    ).toBe(true);
  });

  it("sees no change when a point gets the class it already had", () => {
    expect(
      haveSamplesChanged(samples, [samples[0], { id: "b", class_id: 2 }]),
    ).toBe(false);
  });
});

describe("isImprovementAvailable", () => {
  it("offers a fix of the samples the user made", () => {
    expect(isImprovementAvailable("samples", false)).toBe(true);
  });

  it("offers no fix of the samples the default classification prepared", () => {
    expect(isImprovementAvailable("samples", true)).toBe(false);
  });

  it("keeps the parameters option in both flows", () => {
    expect(isImprovementAvailable("params", false)).toBe(true);
    expect(isImprovementAvailable("params", true)).toBe(true);
  });
});

describe("getImprovementTarget", () => {
  it("reopens step 4 for new parameters", () => {
    expect(getImprovementTarget("params")).toMatchObject({
      stepKey: PANEL_COMPONENT_KEY.LULC_PARAMS,
      progressPanelIndex: 3,
    });
  });

  it("reopens step 3's sample editor for a fix of the samples", () => {
    expect(getImprovementTarget("samples")).toMatchObject({
      stepKey: PANEL_COMPONENT_KEY.DATA_TRAINING,
      progressPanelIndex: 2,
    });
  });

  it("keeps step 4's settings when only the parameters are redone", () => {
    expect(getImprovementTarget("params").resetsStepFour).toBe(false);
  });

  it("starts step 4 over for a fix of the samples", () => {
    expect(getImprovementTarget("samples").resetsStepFour).toBe(true);
  });

  it("leaves a step 4 that was started over out of the step bar's jumps", () => {
    const target = getImprovementTarget("samples");
    const furthestProgressIndex = furthestAfterImprovement(
      target,
      MAP_PROGRESS_INDEX,
    );

    expect(
      getFilledSteps({
        furthestProgressIndex,
        isStep2Confirmed: true,
        hasSamples: true,
      })[4],
    ).toBe(false);
    expect(
      canJumpForward({
        step: 4,
        progressPanelIndex: target.progressPanelIndex,
        furthestProgressIndex,
        dirtySteps: { 1: false, 2: false, 3: false },
      }),
    ).toBe(false);
  });

  it("keeps the step bar's reach when step 4 is not started over", () => {
    expect(
      furthestAfterImprovement(
        getImprovementTarget("params"),
        MAP_PROGRESS_INDEX,
      ),
    ).toBe(MAP_PROGRESS_INDEX);
  });

  it("lands on a step that can be changed again", () => {
    for (const option of ["params", "samples"] as const) {
      const target = getImprovementTarget(option);
      expect(isViewOnly(target.progressPanelIndex, target.stepKey)).toBe(false);
    }
  });
});

describe("getImprovementBanner", () => {
  it("is about the samples on step 3", () => {
    expect(getImprovementBanner(PANEL_COMPONENT_KEY.DATA_TRAINING, true)).toBe(
      "samples",
    );
    expect(
      getImprovementBanner(PANEL_COMPONENT_KEY.DATA_TRAINING_SUMMARY, true),
    ).toBe("samples");
  });

  it("is about the parameters on step 4", () => {
    expect(getImprovementBanner(PANEL_COMPONENT_KEY.LULC_PARAMS, true)).toBe(
      "params",
    );
    expect(
      getImprovementBanner(PANEL_COMPONENT_KEY.LULC_PARAMS_SUMMARY, true),
    ).toBe("params");
  });

  it("stays away while points are placed on the map, and on other steps", () => {
    expect(getImprovementBanner(PANEL_COMPONENT_KEY.OSS, true)).toBeNull();
    expect(
      getImprovementBanner(PANEL_COMPONENT_KEY.DEFINE_LUC, true),
    ).toBeNull();
    expect(getImprovementBanner(PANEL_COMPONENT_KEY.YOUR_MAP, true)).toBeNull();
  });

  it("is not shown outside improvement mode", () => {
    expect(
      getImprovementBanner(PANEL_COMPONENT_KEY.DATA_TRAINING, false),
    ).toBeNull();
    expect(
      getImprovementBanner(PANEL_COMPONENT_KEY.LULC_PARAMS, false),
    ).toBeNull();
  });
});
