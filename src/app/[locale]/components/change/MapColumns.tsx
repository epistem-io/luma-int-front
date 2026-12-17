import type { ReactNode } from "react";
import { SummaryField } from "../SummaryField";
import { MapTag } from "./MapTag";

// Light band above a two-column form: which column is which map, and the
// period chosen for it.
export const MapPairHeader = ({
  items,
}: {
  items: { tag: string; text: string }[];
}) => (
  <div className="grid grid-cols-2 gap-x-4 rounded-lg bg-primary-red-pink-light px-2 py-2">
    {items.map((item) => (
      <div
        key={item.tag}
        className="flex min-w-0 flex-row items-center gap-x-2"
      >
        <MapTag>{item.tag}</MapTag>
        <span className="truncate font-aptos text-md font-semibold leading-6 text-text-icons-base-main">
          {item.text}
        </span>
      </div>
    ))}
  </div>
);

// Two summary columns, Map 1 on the left and Map 2 on the right, with a
// hairline between them.
export const MapSummaryColumns = ({
  left,
  right,
}: {
  left: ReactNode;
  right: ReactNode;
}) => (
  <div className="grid grid-cols-2">
    <div className="min-w-0 pr-4">{left}</div>
    <div className="min-w-0 border-l border-primary-pink/25 pl-4">{right}</div>
  </div>
);

export interface MapSummaryFieldItem {
  label: string;
  value: string;
  /** Takes the whole column width. */
  wide?: boolean;
}

export const MapSummaryColumn = ({
  tag,
  fields,
}: {
  tag: string;
  fields: MapSummaryFieldItem[];
}) => (
  <div className="space-y-2.5">
    <MapTag>{tag}</MapTag>
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      {fields.map((field) => (
        <SummaryField
          key={field.label}
          className={field.wide ? "col-span-2" : undefined}
          label={field.label}
          value={field.value}
        />
      ))}
    </div>
  </div>
);
