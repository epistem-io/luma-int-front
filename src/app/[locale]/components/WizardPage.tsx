import { RestoreProgressBanner } from "@/components/RestoreProgressBanner";
import { SaveStatusIndicator } from "@/components/SaveStatusIndicator";
import { BasemapButton } from "./BasemapButton";
import { MapSwipeDivider } from "./change/MapSwipeDivider";
import { LegendPanelNew } from "./LegendPanelNew";
import { LoginPanel } from "./LoginPanel";
import Map1 from "./Map";
import { NewFloatingPanel } from "./NewFloatingPanel";
import { SignUpPanel } from "./SignUpPanel";
import { ZoomButton } from "./ZoomButton";

// The map with the wizard panel on top. Both pages (Generate Map and
// Identify Change) render this; what differs comes from useWorkflow().
export const WizardPage = () => {
  return (
    <div className="font-sans grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-[calc(100vh-52px)] relative bg-neutral-100">
      <div id="wizard-panel" className="absolute z-20 top-4 left-8 h-fit">
        <NewFloatingPanel />
      </div>
      <Map1 />
      <MapSwipeDivider />
      <div className="absolute z-20 top-8 right-24">
        <SaveStatusIndicator />
      </div>
      <RestoreProgressBanner />
      <div className="flex flex-col gap-y-4 absolute right-10 top-8 ">
        <ZoomButton />
        <BasemapButton />
      </div>
      <LegendPanelNew />
      <LoginPanel />
      <SignUpPanel />
    </div>
  );
};
