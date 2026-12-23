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
  formatScore,
  formatScoreDelta,
  latestScore,
  qualityCheckBlocker,
  qualityScores,
  scoreChange,
  splitScoreTileLabel,
  type ScoreDirection,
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

// The amber of this card's design, darker than warning-700 so that the small
// bold text stays readable on the pale yellow.
const AMBER_TEXT = "text-[#CC8022]";

const LEVEL_STYLE: Record<
  SampleQualityOverall,
  { card: string; text: string }
> = {
  good: { card: "bg-success-50", text: "text-success-700" },
  med: { card: "bg-[#FEFADA]", text: AMBER_TEXT },
  poor: { card: "bg-danger-50", text: "text-danger-800" },
};

const DELTA_STYLE: Record<ScoreDirection, string> = {
  up: "bg-success-50 text-success-700",
  same: "bg-neutral-100 text-text-icons-base-second",
  down: "bg-danger-50 text-danger-800",
};

const VERDICT: Record<ScoreDirection, { key: string; fallback: string }> = {
  up: {
    key: "lulcParams.quality.wentUp",
    fallback:
      "Your score went up after selecting predictors. Continue, or try other predictors to push it further.",
  },
  same: {
    key: "lulcParams.quality.noChange",
    fallback:
      "Your score did not change with these predictors. Continue, or try other predictors.",
  },
  down: {
    key: "lulcParams.quality.wentDown",
    fallback:
      "Your score went down with these predictors. Try other predictors, or continue anyway.",
  },
};

// Step 4, second card: the silhouette score of the samples without predictors
// (top) and with the set predictors (below). "Yes, continue" ticks the card
// and turns it into a summary of the accepted score.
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

  // Only a check of the current ticks is compared; otherwise the top
  // section falls back to the samples as checked in step 3.
  const { before, after } = qualityScores(
    sampleQuality,
    state === "result" ? predictorSeparability : null,
  );
  const change = scoreChange(before, after);
  // With both scores in, the question about them is shown.
  const hasVerdict = !!(before && after && change);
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

  const levelLabel = (score: PredictorSeparabilitySilhouette) =>
    tInteractive(sampleQualityOverallKey(score.level));

  const withoutPredictorLabel = translateOr(
    "lulcParams.quality.withoutPredictor",
    { en: "Without Predictor", id: "Tanpa Prediktor" },
  );
  const withPredictorLabel = translateOr("lulcParams.quality.withPredictor", {
    en: "With Predictor",
    id: "Dengan Prediktor",
  });

  const recheckButton = !isViewOnly && (
    <div className="space-y-1.5">
      <Button
        variant="primary"
        size="sm"
        className="px-6 text-sm leading-5"
        disabled={blocker !== null}
        onClick={check}
      >
        {tInteractive("dataTraining.checkScore")}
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

        {/* One text: it ends with what a silhouette score is and why it can
            be lower than step 3's. */}
        <HintBox>
          {translateOr(
            "lulcParams.quality.note",
            "Change your predictors and re-check as often as you like to improve the score. Classification Model Training settings do not affect this score. It is a silhouette score (-1 to 1) and is stricter than the score in Step 3, so a good score here may be lower than the one in Step 3.",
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
        {before && after && change && (
          <div className="space-y-2.5 p-3">
            <div className="flex flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="font-aptos text-base font-bold leading-6 text-text-icons-base-main">
                {translateOr(
                  "lulcParams.quality.happyTitle",
                  "Happy with this score?",
                )}
              </p>
              <div className="flex flex-row items-center gap-x-1.5 font-aptos text-[13px] font-bold leading-5">
                <span className={LEVEL_STYLE[before.level].text}>
                  {levelLabel(before)} {formatScore(before.overall)}
                </span>
                <ArrowRight className="size-3.5 shrink-0 text-text-icons-base-second" />
                <span className={LEVEL_STYLE[after.level].text}>
                  {levelLabel(after)} {formatScore(after.overall)}
                </span>
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-xs leading-4",
                    DELTA_STYLE[change.direction],
                  )}
                >
                  {formatScoreDelta(change.delta)}
                </span>
              </div>
            </div>
            <p className="font-aptos text-sm leading-5 text-text-icons-base-second">
              {translateOr(
                VERDICT[change.direction].key,
                VERDICT[change.direction].fallback,
              )}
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
          {/* The bottom strip is where the sections slide up over the header,
              so their rounded top corners show against it. */}
          <div className="relative overflow-hidden bg-[#313131] pt-4 pb-8">
            {/* Same artwork as the score banner in step 3. */}
            <Image
              src="/images/banner-generate.svg"
              alt=""
              width={248}
              height={107}
              unoptimized
              className="pointer-events-none select-none absolute -top-8 right-0 z-0 h-auto w-[248px]"
            />
            <div className="relative z-10 flex flex-row items-center gap-x-2 px-3">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-white">
                <Star className="size-3 text-white" strokeWidth={2.5} />
              </span>
              {/* The header, the two section labels and the empty-state text
                  use new key names: the earlier ones (compareTitle, fromStep3,
                  fromStep4, emptyText) still hold the previous wording in
                  Tolgee for versions already deployed. */}
              <p className="font-aptos text-lg font-bold leading-6 text-white">
                {translateOr("lulcParams.quality.overviewTitle", {
                  en: "Training Data Quality Overview",
                  id: "Ringkasan Kualitas Data Sampel",
                })}
              </p>
            </div>
          </div>

          <div
            className={cn(
              "relative z-10 -mt-3 overflow-hidden rounded-t-xl",
              // Two scores of the same level have the same background.
              hasVerdict && "divide-y-2 divide-white",
            )}
          >
            {before ? (
              <ScoreSection label={withoutPredictorLabel} result={before} />
            ) : (
              <EmptySection
                label={withoutPredictorLabel}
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
              <ScoreSection label={withPredictorLabel} result={after} />
            )}

            {state === "loading" && (
              <EmptySection
                label={withPredictorLabel}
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
                label={withPredictorLabel}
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
                label={withPredictorLabel}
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
                    : translateOr("lulcParams.quality.checkDescription", {
                        en: "Check the separability of your training data with selected predictors as additional input. Different predictors selection might result in better separability. Consider changing/adding the training data in Step 3 if the quality remains unsatisfactory.",
                        id: "Cek keterpisahan data sampel Anda dengan prediktor terpilih sebagai masukan tambahan. Pilihan prediktor yang berbeda dapat menghasilkan keterpisahan yang lebih baik. Pertimbangkan untuk mengubah atau menambah data sampel di Langkah 3 jika kualitasnya tetap belum memuaskan.",
                      })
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

// Level, silhouette score and the classes note of one score, as summary fields. Used
// by this card once it is ticked and by step 4's last screen.
export const QualityScoreFields = ({
  score,
  action,
}: {
  score: PredictorSeparabilitySilhouette;
  /** Sits at the right of the last row (the "Edit Score" link). */
  action?: ReactNode;
}) => {
  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-x-4">
        <SummaryField
          label={translateOr("lulcParams.quality.score", "Score")}
          value={t(sampleQualityOverallKey(score.level))}
        />
        <SummaryField
          label={translateOr("lulcParams.quality.silhouetteScore", {
            en: "Silhouette score",
            id: "Skor silhouette",
          })}
          value={formatScore(score.overall)}
        />
      </div>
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

// The small heading of a section: which score it is about.
const SectionLabel = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <p className={cn("font-aptos text-xs font-bold leading-4.5", className)}>
    {children}
  </p>
);

// A section without a score: a short message, and what to do about it.
const EmptySection = ({
  label,
  title,
  text,
  children,
}: {
  label: string;
  title?: string;
  text?: string;
  children?: ReactNode;
}) => (
  <div className="space-y-2 bg-[#F7F7F7] p-3">
    <SectionLabel className="text-neutral-700">{label}</SectionLabel>
    <div className="flex flex-col items-center gap-y-4 rounded-lg bg-white px-6 py-5 text-center">
      {title && (
        <p className="font-aptos text-sm font-bold leading-5 text-text-icons-base-main">
          {title}
        </p>
      )}
      {text && (
        <p className="font-aptos text-xs leading-4.5 text-[#828A99]">
          {text}
        </p>
      )}
      {children}
    </div>
  </div>
);

// One score: the level, the classes short of samples and the pair counts.
const ScoreSection = ({
  label,
  result,
}: {
  label: string;
  result: PredictorSeparabilitySilhouette;
}) => {
  const t = useTranslations("InteractivePanel");
  const style = LEVEL_STYLE[result.level];
  const lowSampleClasses = result.low_sample_classes ?? [];

  return (
    <div className={cn("space-y-2 p-3", style.card)}>
      <div className={style.text}>
        <SectionLabel>{label}</SectionLabel>
        <div className="flex flex-row flex-wrap items-baseline gap-x-1.5">
          <p className="font-noto-sans text-3xl font-bold leading-9 tracking-[-0.32px]">
            {t(sampleQualityOverallKey(result.level))}
          </p>
          <p className="font-aptos text-xs font-bold leading-4.5">
            {t("dataTraining.sampleQualityClassesCaption", {
              X: result.classes_good,
              Y: result.classes_analyzed ?? result.classes_total,
            })}
          </p>
        </div>
      </div>

      {lowSampleClasses.length > 0 && (
        <div className="space-y-1.5 rounded-md bg-white px-2.5 py-2 font-aptos text-sm leading-5 text-neutral-700">
          <p className="font-bold">{t("dataTraining.sampleQualityLowSamples")}</p>
          <ul className="list-disc space-y-0.5 pl-6">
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

      <div className="grid grid-cols-3 gap-x-2.5">
        {(
          [
            ["dataTraining.sampleQualityGoodTile", "good", "text-success-700"],
            ["dataTraining.sampleQualityWeakTile", "weak", AMBER_TEXT],
            ["dataTraining.sampleQualityPoorTile", "poor", "text-danger-800"],
          ] as const
        ).map(([labelKey, countKey, countStyle]) => {
          // Only the name: the label's range is step 3's Mean TD scale.
          const [name] = splitScoreTileLabel(t(labelKey));

          return (
            <div
              key={countKey}
              className="flex flex-row items-center justify-center gap-x-3 rounded-md bg-white/60 px-2 py-1"
            >
              <p className="font-aptos text-sm leading-5 text-neutral-700">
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
