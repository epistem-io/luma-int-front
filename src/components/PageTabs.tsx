"use client";

import {
  Columns2,
  Layers,
  LayoutDashboard,
  type LucideIcon,
  Users,
} from "lucide-react";
import { useTranslateOr } from "@/app/[locale]/components/useTranslateOr";
import { useWorkflow } from "@/contexts/workflowContext";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { type Workflow, workflowPath } from "@/lib/workflow";

type PageTab = {
  key: string;
  fallback: string;
  icon: LucideIcon;
  // The page it opens; absent = not built yet.
  workflow?: Workflow;
};

const TABS: PageTab[] = [
  { key: "pageTabs.generateMap", fallback: "Generate Map", icon: Layers, workflow: "generate" },
  { key: "pageTabs.identifyChange", fallback: "Identify Change", icon: Columns2, workflow: "change" },
  { key: "pageTabs.collaborativeMapping", fallback: "Collaborative Mapping", icon: Users },
  { key: "pageTabs.dashboard", fallback: "Dashboard", icon: LayoutDashboard },
];

const TAB_CLASS =
  "flex flex-row items-center gap-x-2 rounded-md px-3 py-1 font-noto-sans text-sm font-semibold leading-6 whitespace-nowrap transition-colors";

// The page switcher in the top bar.
export const PageTabs = () => {
  const current = useWorkflow();
  const translateOr = useTranslateOr();
  const comingSoon = translateOr("pageTabs.comingSoon", "Coming soon");

  return (
    <div
      role="navigation"
      aria-label="Pages"
      className="flex flex-row items-center gap-x-1 rounded-lg bg-neutral-100 p-1"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const label = translateOr(tab.key, tab.fallback);

        if (!tab.workflow) {
          return (
            <span
              key={tab.key}
              aria-disabled="true"
              title={`${label} — ${comingSoon}`}
              className={cn(TAB_CLASS, "cursor-not-allowed text-neutrals-400")}
            >
              <Icon className="size-4.5 shrink-0" />
              {/* Icon only on narrow screens, so the bar never overflows. */}
              <span className="hidden min-[1500px]:inline">{label}</span>
            </span>
          );
        }

        const isActive = tab.workflow === current;
        return (
          <Link
            key={tab.key}
            href={workflowPath(tab.workflow)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              TAB_CLASS,
              isActive
                ? "bg-primary-pink text-white"
                : "text-neutral-700-baru hover:bg-primary-pink-hover hover:text-primary-pink",
            )}
          >
            <Icon className="size-4.5 shrink-0" />
            <span>{label}</span>
          </Link>
        );
      })}
    </div>
  );
};
