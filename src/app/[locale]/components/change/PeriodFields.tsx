"use client";

import { DatePicker } from "@/components/ui/date-picker";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CUSTOM_DATE_RANGE_MAX,
  CUSTOM_DATE_RANGE_MIN,
  TEMPORAL_COVERAGE_ARRAY,
  TEMPORAL_COVERAGE_VALUE,
  YEAR_OPTIONS_ARRAY,
} from "@/constants";
import type { TFunction } from "@/i18n/types";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { type Control, Controller, useWatch } from "react-hook-form";

export interface PeriodValues {
  temporal_coverage: string;
  scoping_unit: string;
  start_date: string;
  end_date: string;
}

export interface ChangePeriodForm {
  map1: PeriodValues;
  map2: PeriodValues;
}

export type PeriodPrefix = keyof ChangePeriodForm;

export const EMPTY_PERIOD_VALUES: PeriodValues = {
  temporal_coverage: "",
  scoping_unit: "",
  start_date: "",
  end_date: "",
};

const FIELD_LABEL_CLS =
  "font-aptos text-[15px] font-regular leading-4.5 text-text-icons-base-main";

interface Props {
  control: Control<ChangePeriodForm>;
  prefix: PeriodPrefix;
  /** The map's name, read out with each control. */
  mapName: string;
  /** The interval is decided by the other map and cannot be changed here. */
  isIntervalLocked?: boolean;
  /** Years outside these cannot be picked. */
  minYear?: number | null;
  maxYear?: number | null;
  /** ISO dates outside these cannot be picked. */
  minDate?: string;
  maxDate?: string;
}

// One map's time period: the interval, then a year or a start and end date.
// Same controls as Generate Map's TimePeriodAccordion, one column wide.
export const PeriodFields = ({
  control,
  prefix,
  mapName,
  isIntervalLocked = false,
  minYear = null,
  maxYear = null,
  minDate = "",
  maxDate = "",
}: Props) => {
  const t = useTranslations("InteractivePanel");
  const values = useWatch({ control, name: prefix });

  const isYearOutOfRange = (year: number) =>
    (minYear !== null && year < minYear) ||
    (maxYear !== null && year > maxYear);

  // ISO strings compare lexicographically, so the later or earlier of two
  // limits is a plain comparison.
  const earliestDate =
    minDate > CUSTOM_DATE_RANGE_MIN ? minDate : CUSTOM_DATE_RANGE_MIN;
  const latestDate =
    maxDate && maxDate < CUSTOM_DATE_RANGE_MAX
      ? maxDate
      : CUSTOM_DATE_RANGE_MAX;

  return (
    <div className="min-w-0">
      <Controller
        name={`${prefix}.temporal_coverage` as const}
        control={control}
        render={({ field, fieldState }) => (
          <FieldGroup>
            <Field orientation="responsive" data-invalid={fieldState.invalid}>
              <Select
                name={field.name}
                value={field.value}
                onValueChange={field.onChange}
                disabled={isIntervalLocked}
              >
                <SelectTrigger
                  aria-invalid={fieldState.invalid}
                  aria-label={`${mapName}: ${t("timePeriod.temporalResolution")}`}
                  className="w-full"
                >
                  <SelectValue
                    placeholder={t("timePeriod.temporalCoveragePlaceholder")}
                  />
                </SelectTrigger>
                <SelectContent position="item-aligned">
                  {TEMPORAL_COVERAGE_ARRAY.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.labelFunction(t as TFunction)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          </FieldGroup>
        )}
      />

      {values?.temporal_coverage === TEMPORAL_COVERAGE_VALUE.BY_YEAR && (
        <Controller
          name={`${prefix}.scoping_unit` as const}
          control={control}
          render={({ field, fieldState }) => (
            <FieldGroup className="mt-4">
              <Field data-invalid={fieldState.invalid}>
                <Label className="m-0">
                  <p className={FIELD_LABEL_CLS}>{t("timePeriod.year")}</p>
                </Label>
                <Select
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger
                    aria-invalid={fieldState.invalid}
                    aria-label={`${mapName}: ${t("timePeriod.year")}`}
                    className="w-full"
                  >
                    <SelectValue
                      placeholder={t("timePeriod.byYearPlaceholder")}
                    />
                  </SelectTrigger>
                  <SelectContent
                    position="popper"
                    align="start"
                    className="max-h-72 w-[var(--radix-select-trigger-width)] rounded-xl border-neutral-400 shadow-lg"
                  >
                    <div className="grid grid-cols-4 gap-1 p-1">
                      {YEAR_OPTIONS_ARRAY.map((item) => (
                        <SelectItem
                          key={item.value}
                          value={item.value}
                          disabled={isYearOutOfRange(Number(item.value))}
                          className={cn(
                            "h-9 justify-center rounded-lg px-0 pr-0 font-aptos text-md leading-6 text-text-icons-base-main",
                            "cursor-pointer focus:bg-primary-red-pink-light focus:text-primary-pink",
                            "data-[state=checked]:bg-primary-pink data-[state=checked]:font-bold data-[state=checked]:text-text-icons-on-color data-[state=checked]:focus:bg-primary-pink",
                            "[&>span:first-child]:hidden",
                          )}
                        >
                          {item.label}
                        </SelectItem>
                      ))}
                    </div>
                  </SelectContent>
                </Select>
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            </FieldGroup>
          )}
        />
      )}

      {values?.temporal_coverage === TEMPORAL_COVERAGE_VALUE.CUSTOM_DATE && (
        // Side by side on the wide panel, stacked on the narrower one.
        <div className="mt-4 grid grid-cols-1 gap-3 min-[1920px]:grid-cols-2">
          {(
            [
              {
                key: "start_date",
                label: t("timePeriod.startDate"),
                min: earliestDate,
                max:
                  values.end_date && values.end_date < latestDate
                    ? values.end_date
                    : latestDate,
              },
              {
                key: "end_date",
                label: t("timePeriod.endDate"),
                min:
                  values.start_date > earliestDate
                    ? values.start_date
                    : earliestDate,
                max: latestDate,
              },
            ] as const
          ).map(({ key, label, min, max }) => (
            <Controller
              key={key}
              name={`${prefix}.${key}` as const}
              control={control}
              render={({ field, fieldState }) => (
                <FieldGroup>
                  <Field data-invalid={fieldState.invalid}>
                    <Label htmlFor={`${prefix}-${key}`} className="m-0">
                      <p className={FIELD_LABEL_CLS}>{label}</p>
                    </Label>
                    <DatePicker
                      id={`${prefix}-${key}`}
                      value={field.value}
                      onChange={field.onChange}
                      min={min}
                      max={max}
                      placeholder={t("timePeriod.selectDate")}
                      invalid={fieldState.invalid}
                      side="bottom"
                      align="start"
                      sideOffset={-72}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                </FieldGroup>
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
};
