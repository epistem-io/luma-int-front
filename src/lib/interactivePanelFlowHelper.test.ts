import { describe, expect, it, vi } from "vitest";
import type { MapContextType } from "@/contexts/mapContext";
import type { MapGenerationContextType } from "@/contexts/mapGenerationContext";
import {
  goToChangeCompositeEditFlow,
  goToCompositeEditFlow,
  resetAreaScopingData,
  resetChangeAreaScopingData,
  resetChangeTimePeriodData,
  resetTimePeriodData,
} from "./interactivePanelFlowHelper";

// Stand-ins for the two contexts: every setter is recorded by name.
const contexts = () => {
  const setters = new Map<string, ReturnType<typeof vi.fn>>();
  const mapGenerationContext = new Proxy(
    {},
    {
      get: (_target, name: string) => {
        if (!setters.has(name)) setters.set(name, vi.fn());
        return setters.get(name);
      },
    },
  ) as MapGenerationContextType;
  const resetMosaicLayer = vi.fn();
  const mapContext = {
    resetMosaicLayer,
    vectorSource: { clear: vi.fn() },
  } as unknown as MapContextType;
  return { params: { mapContext, mapGenerationContext }, resetMosaicLayer, setters };
};

// After a resume both composites are back on the map while step 1's form is
// open. Changing a value there must not leave the old imagery under the new
// settings (and Next on offer without a new preview).
describe("Identify Change: editing step 1 clears the composites", () => {
  it("when the periods are changed", () => {
    const { params, resetMosaicLayer, setters } = contexts();
    resetChangeTimePeriodData(params);
    expect(resetMosaicLayer).toHaveBeenCalledTimes(1);
    expect(setters.get("setTemporalCoverage")).toHaveBeenCalledWith("");
    expect(setters.get("setTemporalCoverage2")).toHaveBeenCalledWith("");
  });

  it("when the satellites are changed", () => {
    const { params, resetMosaicLayer, setters } = contexts();
    goToChangeCompositeEditFlow(params);
    expect(resetMosaicLayer).toHaveBeenCalledTimes(1);
    expect(setters.get("setSatelliteSource2")).toHaveBeenCalledWith("");
  });

  it("when the area is changed", () => {
    const { params, resetMosaicLayer, setters } = contexts();
    resetChangeAreaScopingData(params);
    expect(resetMosaicLayer).toHaveBeenCalledTimes(1);
    expect(setters.get("setPolygonData")).toHaveBeenCalledWith(null);
  });
});

describe("Generate Map: the same edits behave as before", () => {
  it("leave the composite alone", () => {
    const { params, resetMosaicLayer } = contexts();
    resetTimePeriodData(params);
    goToCompositeEditFlow(params);
    resetAreaScopingData(params);
    expect(resetMosaicLayer).not.toHaveBeenCalled();
  });
});
