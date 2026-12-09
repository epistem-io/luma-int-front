"use client";

import {
  AccordionContent,
  AccordionFullTrigger,
  AccordionItem,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { GlobalContext } from "@/contexts/globalContext";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import {
  latestScore,
  qualityCheckBlocker,
  qualityScores,
  scoreVerdict,
  splitScoreTileLabel,
  type SeparabilityVerdict,
} from "@/lib/predictorsApi";
import { cn } from "@/lib/utils";
import { ArrowRight, ChevronDown, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { ReactNode, useContext } from "react";
import {
  HintBox,
  SectionTitle,
  SummaryBox,
  SummaryChangeLink,
  SummaryField,
} from "./SummaryField";
import { sampleQualityOverallKey } from "./useSummaryLabels";
import { useStepFourProgress } from "./useStepFourProgress";
import { useStepNavigation } from "./useStepNavigation";
import { useTranslateOr } from "./useTranslateOr";

const LEVEL_STYLE: Record<
  SampleQualityOverall,
  { card: string; text: string }
> = {
  good: { card: "bg-success-50", text: "text-success-700" },
  med: { card: "bg-warning-50", text: "text-warning-700" },
  poor: { card: "bg-danger-50", text: "text-danger-800" },
};

const VERDICT: Record<
  Exclude<SeparabilityVerdict, "unknown">,
  { key: string; fallback: string }
> = {
  better: {
    key: "lulcParams.quality.wentUp",
    fallback:
      "Your score went up after selecting predictors. Continue, or try other predictors to push it further.",
  },
  same: {
    key: "lulcParams.quality.noChange",
    fallback:
      "Your score did not change with these predictors. Continue, or try other predictors.",
  },
  worse: {
    key: "lulcParams.quality.wentDown",
    fallback:
      "Your score went down with these predictors. Try other predictors, or continue anyway.",
  },
};

// Step 4, second card: the sample score without predictors, and under it
// the score with the set predictors, both TD. The upper one is step 3's
// score and does not change when a check runs. Whether the predictors helped
// is read from the check's silhouette scores (see scoreVerdict). Both are
// shown as their level (Good, Weak, Poor) only, without figures or ranges. "Yes, continue" ticks the card and turns it into a
// summary of the accepted score.
export const PredictorQualityAccordion = () => {
  const tInteractive = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const { sessionId } = useContext(GlobalContext);
  const { isViewOnly } = useStepNavigation();
  const {
    isAutoPointsFlow,
    selectedPredictors,
    sampleQuality,
    predictorSeparability,
    predictorSeparabilityError,
    checkPredictorSeparability,
    isPredictorSelectionSet,
    setIsPredictorSelectionSet,
    setIsReselectingPredictors,
    setIsPredictorQualityAccepted,
    setLULCParamsOpenAccordion,
  } = useContext(MapGenerationContext);
  const { scoreState: state, quality: isDone } = useStepFourProgress();

  // The default classification does not use predictors.
  if (isAutoPointsFlow) return null;

  // Only a check of the current ticks is shown as the score with predictors.
  const currentCheck = state === "result" ? predictorSeparability : null;
  const { before, after } = qualityScores(sampleQuality, currentCheck);
  // Whether the predictors helped. With both scores in, the question about
  // them is shown.
  const verdict = scoreVerdict(currentCheck, before, after);
  const hasVerdict = verdict !== null;
  const blocker = qualityCheckBlocker({
    isSet: isPredictorSelectionSet,
    selected: selectedPredictors,
  });

  // What the ticked card sums up: the accepted score, or the one from step 3
  // when there are no predictors to score.
  const summaryScore = latestScore(
    sampleQuality,
    predictorSeparability,
    selectedPredictors,
  );

  const check = () => checkPredictorSeparability(sessionId, selectedPredictors);

  const tryOtherPredictors = () => {
    setIsPredictorQualityAccepted(false);
    setIsPredictorSelectionSet(false);
    setIsReselectingPredictors(true);
    setLULCParamsOpenAccordion("predictor");
  };

  const acceptScore = () => {
    setIsPredictorQualityAccepted(true);
    setLULCParamsOpenAccordion("random-forest");
  };

  const overallLabel = (result: SampleQualityResult) =>
    tInteractive(sampleQualityOverallKey(result.overall));

  const withoutLabel = translateOr(
    "lulcParams.quality.withoutPredictor",
    "Without Predictor",
  );
  const withLabel = translateOr(
    "lulcParams.quality.withPredictor",
    "With Predictor",
  );

  const recheckButton = !isViewOnly && (
    <div className="space-y-1.5">
      <Button variant="primary" disabled={blocker !== null} onClick={check}>
        {state === "empty"
          ? translateOr("lulcParams.quality.check", "Check Score")
          : translateOr("lulcParams.quality.recheck", "Re-Check Score")}
      </Button>
      {blocker !== null && (
        <p className="font-aptos text-xs leading-4.5 text-text-icons-base-second">
          {blocker === "notSet"
            ? translateOr(
                "lulcParams.quality.needSet",
                "Set your predictors first.",
              )
            : translateOr(
                "lulcParams.quality.needPredictors",
                "Select at least one predictor to compare scores.",
              )}
        </p>
      )}
    </div>
  );

  return (
    <AccordionItem
      value="predictor-quality"
      className="rounded-xl border border-neutral-400 bg-white pb-3 last:border-b"
    >
      <AccordionFullTrigger
        icon={
          <ChevronDown className="h-5 w-5 shrink-0 text-primary-pink transition-transform duration-200" />
        }
        className="hover:no-underline p-3 pb-0"
      >
        <SectionTitle
          title={translateOr(
            "lulcParams.quality.title",
            "Predictor selection quality",
          )}
          isDone={isDone}
        />
      </AccordionFullTrigger>

      {isDone && (
        <AccordionContent className="mt-3 px-3 pb-0">
          <SummaryBox>
            {selectedPredictors.length === 0 && (
              <p className="font-aptos text-[15px] leading-5.5 text-text-icons-base-second">
                {translateOr(
                  "lulcParams.quality.noPredictors",
                  "No predictors are selected, so there is no new score to compare.",
                )}
              </p>
            )}
            {summaryScore && (
              <QualityScoreFields
                score={summaryScore}
                action={
                  !isViewOnly &&
                  selectedPredictors.length > 0 && (
                    <SummaryChangeLink
                      label={translateOr(
                        "lulcParams.quality.editScore",
                        "Edit Score",
                      )}
                      onClick={() => setIsPredictorQualityAccepted(false)}
                    />
                  )
                }
              />
            )}
          </SummaryBox>
        </AccordionContent>
      )}

      {!isDone && (
      <AccordionContent className="mt-2 space-y-4 px-3 pb-0">
        <p className="text-l-medium font-aptos text-base font-normal leading-6 text-neutral-700-baru">
          {tInteractive("dataTraining.sampleQualityDescription")}
        </p>

        <HintBox>
          {translateOr(
            "lulcParams.quality.note",
            "Change your predictors and re-check as often as you like to improve the score. Classification Model Training settings don't affect this score.",
          )}
        </HintBox>

        {/* One panel: the question about the score sits on top of the
            comparison it is about. Before a check there is no question
            and the comparison stands alone. */}
        <div
          className={cn(
            "overflow-hidden rounded-xl",
            hasVerdict &&
              "border border-primary-pink/30 bg-primary-red-pink-light",
          )}
        >
        {before && after && verdict && (
          <div className="space-y-2.5 p-3">
            <div className="flex flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="font-aptos text-base font-bold leading-6 text-text-icons-base-main">
                {translateOr(
                  "lulcParams.quality.happyTitle",
                  "Happy with this score?",
                )}
              </p>
              <div className="flex flex-row items-center gap-x-1.5 font-aptos text-[13px] font-bold leading-5">
                <span className={LEVEL_STYLE[before.overall].text}>
                  {overallLabel(before)}
                </span>
                <ArrowRight className="size-3.5 shrink-0 text-text-icons-base-second" />
                <span className={LEVEL_STYLE[after.overall].text}>
                  {overallLabel(after)}
                </span>
              </div>
            </div>
            <p className="font-aptos text-sm leading-5 text-text-icons-base-second">
              {translateOr(VERDICT[verdict].key, VERDICT[verdict].fallback)}
            </p>
            {!isViewOnly && (
              <div className="grid grid-cols-2 gap-x-3">
                <Button
                  variant="primary"
                  className="bg-primary-pink/60 hover:bg-primary-pink/70"
                  onClick={tryOtherPredictors}
                >
                  {translateOr(
                    "lulcParams.quality.tryOthers",
                    "No, Try other predictors",
                  )}
                </Button>
                <Button variant="primary" onClick={acceptScore}>
                  {translateOr("lulcParams.quality.continue", "Yes, continue")}
                </Button>
              </div>
            )}
          </div>
        )}

        <div className={cn("overflow-hidden", hasVerdict && "rounded-t-xl")}>
          {/* The bottom strip (pb-7) is where the first section slides up
              over the header, so its rounded top corners show against it. */}
          <div className="relative overflow-hidden bg-[#313131] px-3 pt-4 pb-7">
            {/* Same artwork as the score banner in step 3. */}
            <Image
              src="/images/banner-generate.svg"
              alt=""
              width={232}
              height={84}
              unoptimized
              className="pointer-events-none select-none absolute -top-3 right-0 z-0 h-auto w-[232px]"
            />
            <div className="relative z-10 flex flex-row items-center gap-x-2">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-white">
                <Star className="size-3 text-white" strokeWidth={2.5} />
              </span>
              <p className="font-aptos text-lg font-bold leading-6 text-white">
                {translateOr(
                  "lulcParams.quality.overviewTitle",
                  "Training Data Quality Overview",
                )}
              </p>
            </div>
          </div>

          {/* Two sheets, one over the other: the score without predictors,
              then the score with them. */}
          <div className="relative z-10 -mt-3">
            {before ? (
              <ScoreSection place="top" label={withoutLabel} result={before} />
            ) : (
              <EmptySection
                place="top"
                label={withoutLabel}
                title={translateOr(
                  "lulcParams.quality.noStep3Title",
                  "No score from step 3",
                )}
                text={translateOr(
                  "lulcParams.quality.noStep3Text",
                  "You did not check your sample score in step 3. It is filled in when you check the score here.",
                )}
              />
            )}

            {state === "result" && after && (
              <ScoreSection place="bottom" label={withLabel} result={after} />
            )}

            {state === "loading" && (
              <EmptySection
                place="bottom"
                label={withLabel}
                title={translateOr(
                  "lulcParams.quality.loading",
                  "Checking the score with your predictors…",
                )}
              >
                <span className="loader sm"></span>
              </EmptySection>
            )}

            {state === "error" && (
              <EmptySection
                place="bottom"
                label={withLabel}
                title={translateOr(
                  "lulcParams.quality.failed",
                  "The score check failed.",
                )}
                text={predictorSeparabilityError}
              >
                {recheckButton}
              </EmptySection>
            )}

            {(state === "empty" || state === "outdated") && (
              <EmptySection
                place="bottom"
                label={withLabel}
                title={
                  state === "outdated"
                    ? translateOr(
                        "lulcParams.quality.outdatedTitle",
                        "Predictors changed",
                      )
                    : undefined
                }
                text={
                  state === "outdated"
                    ? translateOr(
                        "lulcParams.quality.outdatedText",
                        "Your predictors changed since the last check. Check the score again to compare.",
                      )
                    : translateOr(
                        "lulcParams.quality.checkText",
                        "Check the separability of your training data with selected predictors as additional input. Different predictors selection might result in better separability. Consider changing/adding the training data in Step 3 if the quality remains unsatisfactory.",
                      )
                }
              >
                {recheckButton}
                {/* Two blank sheets: nothing has been scored yet. */}
                <Image
                  src="/images/score-empty.svg"
                  alt=""
                  width={111}
                  height={80}
                  unoptimized
                  className="pointer-events-none h-20 w-auto select-none"
                />
              </EmptySection>
            )}
          </div>
        </div>
        </div>
      </AccordionContent>
      )}
    </AccordionItem>
  );
};

// The level and the classes note of one score, as summary fields. Used by
// this card once it is ticked and by step 4's last screen.
export const QualityScoreFields = ({
  score,
  action,
}: {
  score: SampleQualityResult;
  /** Sits at the right of the last row (the "Edit Score" link). */
  action?: ReactNode;
}) => {
  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();

  return (
    <div className="space-y-2.5">
      <SummaryField
        label={translateOr("lulcParams.quality.score", "Score")}
        value={t(sampleQualityOverallKey(score.overall))}
      />
      <div className="flex flex-row items-end justify-between gap-x-3">
        <SummaryField
          label={translateOr("lulcParams.quality.summaryNote", "Note")}
          value={t("dataTraining.sampleQualityClassesCaption", {
            X: score.classes_good,
            Y: score.classes_analyzed ?? score.classes_total,
          })}
        />
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
};

// Where a section sits in the stack. Each has a rounded top: the upper one
// slides up over the header, and the lower one over the upper one (whose
// extra bottom padding it covers), with a white edge where the two meet.
const SECTION_PLACE = {
  top: "pb-6",
  bottom: "-mt-3 border-t-2 border-white pb-3 shadow-[0_-2px_6px_rgba(0,0,0,0.05)]",
};

type SectionPlace = keyof typeof SECTION_PLACE;

// A section without a score: a short message, and what to do about it.
const EmptySection = ({
  place,
  label,
  title,
  text,
  children,
}: {
  place: SectionPlace;
  label: string;
  title?: string;
  text?: string;
  children?: ReactNode;
}) => (
  <div
    className={cn(
      "relative space-y-2 rounded-t-xl bg-neutral-100 px-3 pt-2.5",
      SECTION_PLACE[place],
    )}
  >
    <p className="font-aptos text-xs font-bold leading-4 text-text-icons-base-second">
      {label}
    </p>
    <div className="flex flex-col items-center gap-y-3 rounded-lg bg-white px-4 py-5 text-center">
      {title && (
        <p className="font-aptos text-sm font-bold leading-5 text-text-icons-base-main">
          {title}
        </p>
      )}
      {text && (
        <p className="font-aptos text-[13px] leading-5 text-text-icons-base-second">
          {text}
        </p>
      )}
      {children}
    </div>
  </div>
);

// One score, across the panel: its level and class caption, the classes
// with too few pixels, and the pair counts.
const ScoreSection = ({
  place,
  label,
  result,
}: {
  place: SectionPlace;
  label: string;
  result: SampleQualityResult;
}) => {
  const t = useTranslations("InteractivePanel");
  const style = LEVEL_STYLE[result.overall];
  const lowSampleClasses = result.low_sample_classes ?? [];

  return (
    <div
      className={cn(
        "relative space-y-2 rounded-t-xl px-3 pt-2.5",
        style.card,
        SECTION_PLACE[place],
      )}
    >
      <div>
        <p className={cn("font-aptos text-xs font-bold leading-4", style.text)}>
          {label}
        </p>
        <div className="flex flex-row flex-wrap items-baseline gap-x-2">
          <p
            className={cn(
              "font-noto-sans text-3xl font-bold leading-9 tracking-[-0.32px]",
              style.text,
            )}
          >
            {t(sampleQualityOverallKey(result.overall))}
          </p>
          <p
            className={cn(
              "font-aptos text-xs font-bold leading-4.5",
              style.text,
            )}
          >
            {t("dataTraining.sampleQualityClassesCaption", {
              X: result.classes_good,
              Y: result.classes_analyzed ?? result.classes_total,
            })}
          </p>
        </div>
      </div>

      {lowSampleClasses.length > 0 && (
        <div className="space-y-1 rounded-md bg-white px-3 py-2 font-aptos text-[13px] leading-5 text-text-icons-base-main">
          <p className="font-bold">{t("dataTraining.sampleQualityLowSamples")}</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {lowSampleClasses.map((item) => (
              <li key={`quality-low-${item.class_id}`}>
                {t("dataTraining.sampleQualityLowSampleItem", {
                  X: item.class_name,
                  Y: item.pixels,
                })}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-3 gap-x-2">
        {(
          [
            ["dataTraining.sampleQualityGoodTile", "good", "text-success-700"],
            ["dataTraining.sampleQualityWeakTile", "weak", "text-warning-700"],
            ["dataTraining.sampleQualityPoorTile", "poor", "text-danger-800"],
          ] as const
        ).map(([labelKey, countKey, countStyle]) => {
          // The label's name alone ("Good"), without its TD range.
          const [name] = splitScoreTileLabel(t(labelKey));

          return (
            <div
              key={countKey}
              className="flex flex-row items-center justify-center gap-x-3 rounded-md bg-white/60 px-2 py-1.5"
            >
              <p className="font-aptos text-xs leading-4 text-text-icons-base-second">
                {name}
              </p>
              <p
                className={cn(
                  "font-noto-sans text-lg font-bold leading-6",
                  countStyle,
                )}
              >
                {result.pair_counts[countKey]}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
