"use client";

import {
  AccordionContent,
  AccordionFullTrigger,
  AccordionItem,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  BASIC_INFORMATION_ACCORDION_TYPE,
  CUSTOM_DATE_RANGE_MAX,
  CUSTOM_DATE_RANGE_MIN,
  TEMPORAL_COVERAGE_ARRAY,
  TEMPORAL_COVERAGE_VALUE,
} from "@/constants";
import { MapContext } from "@/contexts/mapContext";
import { MapGenerationContext } from "@/contexts/mapGenerationContext";
import type { TFunction } from "@/i18n/types";
import {
  isPeriodOrderValid,
  MAP1_MAX_DATE,
  MAP1_MAX_YEAR,
  map2FollowingMap1,
  map2MinDate,
  map2MinYear,
  type PeriodDraft,
  periodBounds,
  periodLabel,
} from "@/lib/changeRules";
import { resetChangeTimePeriodData } from "@/lib/interactivePanelFlowHelper";
import {
  formatCustomDateRange,
  getTemporalPeriodText,
  getTemporalRangeText,
  parseCustomDateRange,
} from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useContext, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  SectionTitle,
  SummaryBox,
  SummaryChangeLink,
} from "../SummaryField";
import { useTranslateOr } from "../useTranslateOr";
import {
  MapPairHeader,
  MapSummaryColumn,
  MapSummaryColumns,
} from "./MapColumns";
import {
  type ChangePeriodForm,
  PeriodFields,
  type PeriodPrefix,
  type PeriodValues,
} from "./PeriodFields";
import { useMapNames } from "./useMapNames";

const PERIOD_KEYS = [
  "temporal_coverage",
  "scoping_unit",
  "start_date",
  "end_date",
] as const satisfies readonly (keyof PeriodDraft)[];

const periodSchema = z.object({
  temporal_coverage: z.string(),
  scoping_unit: z.string(),
  start_date: z.string(),
  end_date: z.string(),
});

// The stored form of a period: (interval, year) or (interval, "start to end").
const toStored = (values: PeriodValues) => ({
  temporalCoverage: values.temporal_coverage,
  temporalCoverageUnit:
    values.temporal_coverage === TEMPORAL_COVERAGE_VALUE.CUSTOM_DATE
      ? formatCustomDateRange(values.start_date, values.end_date)
      : values.scoping_unit,
});

const toFormValues = (
  temporalCoverage: string,
  temporalCoverageUnit: string,
): PeriodValues => {
  const isCustom = temporalCoverage === TEMPORAL_COVERAGE_VALUE.CUSTOM_DATE;
  const { startDate, endDate } = parseCustomDateRange(temporalCoverageUnit);

  return {
    temporal_coverage: temporalCoverage,
    scoping_unit: isCustom ? "" : temporalCoverageUnit,
    start_date: isCustom ? startDate : "",
    end_date: isCustom ? endDate : "",
  };
};

// Identify Change's time period: one period per map, set together. Map 1 is
// the earlier one and decides the interval; Map 2 uses the same interval and
// has to start after Map 1 ends.
export const ChangeTimePeriodAccordion = () => {
  const mapContext = useContext(MapContext);
  const mapGenerationContext = useContext(MapGenerationContext);
  const {
    temporalCoverage,
    setTemporalCoverage,
    temporalCoverageUnit,
    setTemporalCoverageUnit,
    temporalCoverage2,
    setTemporalCoverage2,
    temporalCoverageUnit2,
    setTemporalCoverageUnit2,
    isEditingTemporalCoverage,
    setisEditingTemporalCoverage,
    hasLeftStep1,
  } = mapGenerationContext;

  const t = useTranslations("InteractivePanel");
  const translateOr = useTranslateOr();
  const locale = useLocale();
  const names = useMapNames();

  // Each map is checked the way Generate Map checks its single period.
  const addPeriodIssues = (
    data: PeriodValues,
    prefix: PeriodPrefix,
    ctx: z.RefinementCtx,
  ) => {
    if (!data.temporal_coverage) {
      ctx.addIssue({
        code: "custom",
        path: [prefix, "temporal_coverage"],
        message: "Please select a temporal coverage.",
      });
      return;
    }

    if (data.temporal_coverage === TEMPORAL_COVERAGE_VALUE.BY_YEAR) {
      if (!data.scoping_unit) {
        ctx.addIssue({
          code: "custom",
          path: [prefix, "scoping_unit"],
          message: t("timePeriod.yearRequired"),
        });
      }
      return;
    }

    if (data.temporal_coverage !== TEMPORAL_COVERAGE_VALUE.CUSTOM_DATE) return;

    if (!data.start_date) {
      ctx.addIssue({
        code: "custom",
        path: [prefix, "start_date"],
        message: t("timePeriod.startDateRequired"),
      });
    }
    if (!data.end_date) {
      ctx.addIssue({
        code: "custom",
        path: [prefix, "end_date"],
        message: t("timePeriod.endDateRequired"),
      });
    }
    if (data.start_date && data.end_date && data.start_date > data.end_date) {
      ctx.addIssue({
        code: "custom",
        path: [prefix, "end_date"],
        message: t("timePeriod.endDateBeforeStartDate"),
      });
    }
    // ISO strings compare lexicographically — safe for bounds checks.
    const outOfBounds = [data.start_date, data.end_date].some(
      (date) =>
        date && (date < CUSTOM_DATE_RANGE_MIN || date > CUSTOM_DATE_RANGE_MAX),
    );
    if (outOfBounds) {
      ctx.addIssue({
        code: "custom",
        path: [prefix, "start_date"],
        message: t("timePeriod.dateOutOfRange", {
          min: CUSTOM_DATE_RANGE_MIN,
          max: CUSTOM_DATE_RANGE_MAX,
        }),
      });
    }
  };

  const formSchema = z
    .object({ map1: periodSchema, map2: periodSchema })
    .superRefine((data, ctx) => {
      addPeriodIssues(data.map1, "map1", ctx);
      addPeriodIssues(data.map2, "map2", ctx);
    });

  const form = useForm<ChangePeriodForm>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      map1: toFormValues(temporalCoverage, temporalCoverageUnit),
      map2: toFormValues(temporalCoverage2, temporalCoverageUnit2),
    },
  });

  // Shown once a submit was refused for the order, until the order is right.
  const [wasOrderRefused, setWasOrderRefused] = useState(false);

  const drafts = form.watch();
  const stored1 = toStored(drafts.map1);
  const stored2 = toStored(drafts.map2);
  const bounds1 = periodBounds(
    stored1.temporalCoverage,
    stored1.temporalCoverageUnit,
  );
  const bounds2 = periodBounds(
    stored2.temporalCoverage,
    stored2.temporalCoverageUnit,
  );
  const isOrderWrong =
    bounds1 !== null && bounds2 !== null && !isPeriodOrderValid(bounds1, bounds2);

  const onSubmit = (data: ChangePeriodForm) => {
    const map1 = toStored(data.map1);
    const map2 = toStored(data.map2);
    const isOrdered = isPeriodOrderValid(
      periodBounds(map1.temporalCoverage, map1.temporalCoverageUnit),
      periodBounds(map2.temporalCoverage, map2.temporalCoverageUnit),
    );
    if (!isOrdered) {
      setWasOrderRefused(true);
      return;
    }

    setWasOrderRefused(false);
    setTemporalCoverage(map1.temporalCoverage);
    setTemporalCoverageUnit(map1.temporalCoverageUnit);
    setTemporalCoverage2(map2.temporalCoverage);
    setTemporalCoverageUnit2(map2.temporalCoverageUnit);
    setisEditingTemporalCoverage(false);
  };

  const hydrateForm = () => {
    form.reset({
      map1: toFormValues(temporalCoverage, temporalCoverageUnit),
      map2: toFormValues(temporalCoverage2, temporalCoverageUnit2),
    });
    setWasOrderRefused(false);
  };

  useEffect(() => {
    if (!isEditingTemporalCoverage) return;
    hydrateForm();
  }, [isEditingTemporalCoverage]);

  // A resumed session fills the periods in after this form was created.
  useEffect(() => {
    if (isEditingTemporalCoverage) return;
    hydrateForm();
  }, [
    temporalCoverage,
    temporalCoverageUnit,
    temporalCoverage2,
    temporalCoverageUnit2,
  ]);

  // Map 2 follows Map 1: the same interval, and no year or date that is not
  // later than Map 1's. Whatever Map 1 has caught up with is cleared.
  const { map1: draft1, map2: draft2 } = drafts;
  useEffect(() => {
    const followed = map2FollowingMap1(draft1, draft2);
    PERIOD_KEYS.forEach((key) => {
      if (followed[key] !== draft2[key]) {
        form.setValue(`map2.${key}`, followed[key]);
      }
    });
  }, [
    draft1.temporal_coverage,
    draft1.scoping_unit,
    draft1.start_date,
    draft1.end_date,
    draft2.temporal_coverage,
    draft2.scoping_unit,
    draft2.start_date,
    draft2.end_date,
  ]);

  // Clear whichever branch (year or dates) a map is not using.
  const coverage1 = drafts.map1.temporal_coverage;
  const coverage2 = drafts.map2.temporal_coverage;
  useEffect(() => {
    (
      [
        ["map1", coverage1],
        ["map2", coverage2],
      ] as const
    ).forEach(([prefix, coverage]) => {
      if (coverage === TEMPORAL_COVERAGE_VALUE.CUSTOM_DATE) {
        form.setValue(`${prefix}.scoping_unit`, "");
      } else {
        form.setValue(`${prefix}.start_date`, "");
        form.setValue(`${prefix}.end_date`, "");
      }
    });
  }, [coverage1, coverage2]);

  const isDone =
    !isEditingTemporalCoverage &&
    temporalCoverage !== "" &&
    temporalCoverage2 !== "";

  const intervalLabel = (coverage: string) =>
    TEMPORAL_COVERAGE_ARRAY.find((item) => item.value === coverage)
      ?.labelFunction(t as TFunction) || "Error";

  const summaryFields = (coverage: string, unit: string) => [
    {
      label: t("timePeriod.temporalResolution"),
      value: intervalLabel(coverage),
    },
    {
      label: t("timePeriod.specificPeriod"),
      value: getTemporalPeriodText(coverage, unit),
    },
    {
      label: t("timePeriod.satelliteInputDateRange"),
      value: getTemporalRangeText(coverage, unit, locale),
      wide: true,
    },
  ];

  return (
    <AccordionItem
      value={BASIC_INFORMATION_ACCORDION_TYPE.PERIOD}
      className="rounded-xl border border-neutral-400 bg-white pb-3 last:border-b"
    >
      <AccordionFullTrigger
        icon={
          <ChevronDown className="h-5 w-5 shrink-0 text-primary-pink transition-transform duration-200" />
        }
        className="hover:no-underline p-3 pb-0"
      >
        <SectionTitle title={t("timePeriod.timePeriod")} isDone={isDone} />
      </AccordionFullTrigger>
      <AccordionContent className="mt-5 px-3 pb-0 space-y-4">
        {!isDone && (
          <>
            <p className="font-aptos text-md font-regular leading-5 text-text-icons-base-main">
              {translateOr(
                "change.timePeriodDescription",
                "Set a time period for each map. Map 1 is the earlier period and Map 2 is the later one. Luma compares the two to show what has changed.",
              )}
            </p>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-3"
            >
              <MapPairHeader
                items={[
                  {
                    tag: names.map1,
                    text: periodLabel(
                      stored1.temporalCoverage,
                      stored1.temporalCoverageUnit,
                      locale,
                    ),
                  },
                  {
                    tag: names.map2,
                    text: periodLabel(
                      stored2.temporalCoverage,
                      stored2.temporalCoverageUnit,
                      locale,
                    ),
                  },
                ]}
              />
              <div className="space-y-1">
                <p className="font-aptos text-[15px] font-regular leading-4.5 text-text-icons-base-main">
                  {t("timePeriod.temporalResolution")}
                </p>
                <p className="font-aptos text-sm font-regular leading-4.5 text-text-icons-base-second">
                  {translateOr(
                    "change.periodFollowsMap1",
                    "{map2} uses the same time interval as {map1} and has to be later than {map1}.",
                    { map1: names.map1, map2: names.map2 },
                  )}
                </p>
              </div>
              <div className="grid grid-cols-2 items-start gap-x-4">
                <PeriodFields
                  control={form.control}
                  prefix="map1"
                  mapName={names.map1}
                  maxYear={MAP1_MAX_YEAR}
                  maxDate={MAP1_MAX_DATE}
                />
                <PeriodFields
                  control={form.control}
                  prefix="map2"
                  mapName={names.map2}
                  isIntervalLocked
                  minYear={map2MinYear(draft1)}
                  minDate={map2MinDate(draft1)}
                />
              </div>
              {wasOrderRefused && isOrderWrong && (
                <p
                  role="alert"
                  className="font-aptos text-sm font-regular leading-5 text-danger-600"
                >
                  {translateOr(
                    "change.periodOrderError",
                    "Map 2 must start after Map 1 ends.",
                  )}
                </p>
              )}
              <Button variant={"primary"} className="mt-1">
                {translateOr(
                  "change.setTimePeriodBoth",
                  "Set time period for both maps",
                )}
              </Button>
            </form>
          </>
        )}
        {isDone && (
          <SummaryBox>
            <MapSummaryColumns
              left={
                <MapSummaryColumn
                  tag={names.map1}
                  fields={summaryFields(temporalCoverage, temporalCoverageUnit)}
                />
              }
              right={
                <MapSummaryColumn
                  tag={names.map2}
                  fields={summaryFields(
                    temporalCoverage2,
                    temporalCoverageUnit2,
                  )}
                />
              }
            />
            {/* The periods are locked once the user has moved on to step 2. */}
            {!hasLeftStep1 && (
              <SummaryChangeLink
                label={t("common.changeInput")}
                onClick={() =>
                  resetChangeTimePeriodData({
                    mapContext,
                    mapGenerationContext,
                  })
                }
              />
            )}
          </SummaryBox>
        )}
      </AccordionContent>
    </AccordionItem>
  );
};
