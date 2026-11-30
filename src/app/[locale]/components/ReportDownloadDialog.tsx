"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { showErrorToast } from "@/components/ui/error-toast";
import { GlobalContext } from "@/contexts/globalContext";
import { UnauthorizedError } from "@/lib/fetchWithAuth";
import { type ReportLanguage, requestReport } from "@/lib/reportApi";
import { cn } from "@/lib/utils";
import { Loader2, Mail, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useContext, useEffect, useState } from "react";
import { useTranslateOr } from "./useTranslateOr";

const LANGUAGES: { value: ReportLanguage; key: string; fallback: string }[] = [
  { value: "en", key: "yourMap.reportDialog.english", fallback: "English" },
  {
    value: "id",
    key: "yourMap.reportDialog.indonesian",
    fallback: "Bahasa Indonesia",
  },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Opened from "Download PDF Report" in the Your Map dialog. Building a report
// takes a while, so it is made in the background and emailed: choose the
// report's language, then a confirmation of where it will be sent.
export const ReportDownloadDialog = ({ open, onOpenChange }: Props) => {
  const commonT = useTranslations("InteractivePanel.common");
  const translateOr = useTranslateOr();
  const { sessionId, setIsLoginModalOpen } = useContext(GlobalContext);
  const [language, setLanguage] = useState<ReportLanguage | null>(null);
  const [isSending, setIsSending] = useState(false);
  // Where the report will be sent, once the request is accepted.
  const [sentTo, setSentTo] = useState<string | null>(null);

  // Each opening starts from the language choice.
  useEffect(() => {
    if (open) {
      setLanguage(null);
      setSentTo(null);
    }
  }, [open]);

  const sendRequest = async () => {
    if (!language) return;

    if (!sessionId) {
      showErrorToast({ title: commonT("errors.noSession"), description: null });
      return;
    }

    try {
      setIsSending(true);
      setSentTo(await requestReport(sessionId, language));
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        setIsLoginModalOpen(true);
        return;
      }

      showErrorToast({
        title: commonT("errors.reportRequestFailed"),
        description:
          (error instanceof Error && error.message) ||
          commonT("somethingWrongHappened"),
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        // Stay open while the request is being sent.
        if (!isSending) onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="w-full max-w-[376px] gap-0 overflow-hidden rounded-2xl border-none p-0 font-pjs"
      >
        <div className="relative">
          <ReportPreviewArt />
          <button
            type="button"
            aria-label="Close dialog"
            disabled={isSending}
            onClick={() => onOpenChange(false)}
            className="absolute right-3 top-3 cursor-pointer text-text-icons-base-main transition-opacity hover:opacity-75 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <X className="size-5 stroke-[2.5]" />
          </button>
        </div>

        {sentTo !== null ? (
          <div className="space-y-5 px-5 pb-5 pt-2">
            <div className="space-y-2 text-center" aria-live="polite">
              <span className="mx-auto flex size-10 items-center justify-center rounded-full border-2 border-primary-pink text-primary-pink">
                <Mail className="size-5 stroke-[2.5]" aria-hidden="true" />
              </span>
              <DialogTitle className="text-2xl font-bold leading-8 tracking-[-0.24px] text-primary-pink">
                {translateOr(
                  "yourMap.reportDialog.sentTitle",
                  "Your report is on its way",
                )}
              </DialogTitle>
              <DialogDescription className="text-[13px] leading-5 text-text-icons-base-second">
                {translateOr(
                  "yourMap.reportDialog.sentText",
                  "We are preparing your report and will email the PDF to the address below. It usually takes a few minutes. You can safely close this window.",
                )}
              </DialogDescription>
              <p className="text-xs font-bold leading-5 text-text-icons-base-main [overflow-wrap:anywhere]">
                {sentTo}
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              className="h-9 w-full rounded-lg"
              onClick={() => onOpenChange(false)}
            >
              {translateOr("yourMap.reportDialog.close", "Close")}
            </Button>
          </div>
        ) : (
          <div className="space-y-5 px-5 pb-5 pt-2">
            <div className="space-y-2 text-center">
              <DialogTitle className="text-2xl font-bold leading-8 tracking-[-0.24px] text-primary-pink">
                {translateOr(
                  "yourMap.reportDialog.emailTitle",
                  "Get your PDF report",
                )}
              </DialogTitle>
              <DialogDescription className="text-[13px] leading-5 text-text-icons-base-second">
                {translateOr(
                  "yourMap.reportDialog.emailDescription",
                  "Choose the language your report will be written in. We will email you the PDF when it is ready.",
                )}
              </DialogDescription>
            </div>

            <div role="radiogroup" className="grid grid-cols-2 gap-3">
              {LANGUAGES.map((option) => {
                const isSelected = language === option.value;

                return (
                  <label
                    key={option.value}
                    className={cn(
                      "flex cursor-pointer flex-row items-center gap-x-2 rounded-lg border px-2.5 py-2.5 transition-colors",
                      isSelected
                        ? "border-primary-pink bg-primary-red-pink-light"
                        : "border-neutral-400 bg-white hover:bg-neutral-100",
                      isSending && "cursor-not-allowed opacity-60",
                    )}
                  >
                    <input
                      type="radio"
                      name="report-language"
                      value={option.value}
                      checked={isSelected}
                      disabled={isSending}
                      onChange={() => setLanguage(option.value)}
                      className="size-4 shrink-0 accent-primary-pink"
                    />
                    <span
                      className={cn(
                        "whitespace-nowrap text-[13px] leading-5 text-text-icons-base-main",
                        isSelected && "font-bold",
                      )}
                    >
                      {translateOr(option.key, option.fallback)}
                    </span>
                  </label>
                );
              })}
            </div>

            <Button
              type="button"
              variant="primary"
              className={cn(
                "h-9 w-full rounded-lg",
                // Busy, not switched off: keep the colour while it works.
                isSending &&
                  "disabled:bg-primary-pink disabled:text-text-icons-on-color disabled:opacity-100",
              )}
              disabled={!language || isSending}
              onClick={() => void sendRequest()}
            >
              {isSending && (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              )}
              {translateOr("yourMap.reportDialog.send", "Email me the report")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

// A drawn stand-in for the report preview at the top of the dialog (three
// report pages on pink). Replace it with the real artwork when it exists.
const ReportPreviewArt = () => {
  const page = "absolute rounded-xl border-[5px] border-[#1F1F1F] bg-white";
  const line = "h-1 rounded-full bg-neutrals-300";

  return (
    <div
      aria-hidden="true"
      className="relative h-[236px] overflow-hidden bg-gradient-to-b from-[#FBE6EE] to-[#F6C9DA]"
    >
      {/* a results page with the map */}
      <div className={cn(page, "left-5 top-16 h-44 w-36 p-2")}>
        <div className="h-1.5 w-16 rounded-full bg-primary-pink/70" />
        <div className="mt-2 h-20 rounded-md bg-[linear-gradient(135deg,#6FBF73_0%,#F3D667_38%,#E5795B_68%,#6FA8DC_100%)]" />
        <div className="mt-2 space-y-1">
          <div className={cn(line, "w-full")} />
          <div className={cn(line, "w-4/5")} />
        </div>
      </div>

      {/* the cover */}
      <div className={cn(page, "right-5 top-6 h-60 w-52 p-3")}>
        <div className="h-1 w-12 rounded-full bg-neutrals-400" />
        <div className="mt-2 h-2.5 w-36 rounded-full bg-primary-pink" />
        <div className="mt-1 h-2.5 w-20 rounded-full bg-primary-pink" />
        <div className="mt-3 space-y-1.5">
          <div className={cn(line, "w-full")} />
          <div className={cn(line, "w-11/12")} />
          <div className={cn(line, "w-3/4")} />
          <div className={cn(line, "w-5/6")} />
        </div>
        <div className="mt-3 h-28 rounded-md bg-primary-pink/85" />
      </div>

      {/* a page with a chart */}
      <div className={cn(page, "-bottom-3 left-2 h-24 w-32 space-y-1.5 p-2")}>
        <div className="h-1.5 w-10 rounded-full bg-primary-pink/70" />
        {["w-full", "w-3/4", "w-1/2", "w-2/3"].map((width, index) => (
          <div
            key={width}
            className={cn(
              "h-1.5 rounded-full",
              width,
              ["bg-[#6FBF73]", "bg-[#E5795B]", "bg-[#6FA8DC]", "bg-[#F3D667]"][
                index
              ],
            )}
          />
        ))}
      </div>

      {/* the artwork fades into the white content below */}
      <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-b from-transparent to-white" />
    </div>
  );
};
