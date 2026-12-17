import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// The pink chip that names a map: "Map 1", "Map 2", "Map 1 & 2".
// soft = inside the wizard panel, solid = on top of the map.
export const MapTag = ({
  children,
  variant = "soft",
  className,
}: {
  children: ReactNode;
  variant?: "soft" | "solid";
  className?: string;
}) => (
  <span
    className={cn(
      "inline-flex shrink-0 items-center rounded-md px-2 py-0.5 font-noto-sans text-sm font-semibold leading-5 whitespace-nowrap",
      variant === "solid"
        ? "bg-primary-pink text-white"
        : "bg-primary-red-pink-light-hover text-primary-red-pink-dark-hover",
      className,
    )}
  >
    {children}
  </span>
);
