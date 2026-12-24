"use client";

import React from "react";
import { Bug, Database, Files, Search, Settings } from "lucide-react";
import { type ActivityView, useIdeStore } from "@/store/useIdeStore";

export function ActivityBar() {
  const { activityView, sidebarOpen, setActivityView, breakpoints, activeFilePath } = useIdeStore();
  const bpCount = activeFilePath ? (breakpoints[activeFilePath]?.length ?? 0) : 0;

  const items: { id: ActivityView; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "explorer", label: "Explorer", icon: <Files className="w-[20px] h-[20px] stroke-[1.6]" /> },
    { id: "search", label: "Search", icon: <Search className="w-[20px] h-[20px] stroke-[1.6]" /> },
    { id: "sql", label: "Database", icon: <Database className="w-[20px] h-[20px] stroke-[1.6]" /> },
    {
      id: "debug",
      label: "Debug & Breakpoints",
      icon: <Bug className="w-[20px] h-[20px] stroke-[1.6]" />,
      badge: bpCount > 0 ? bpCount : undefined,
    },
    { id: "settings", label: "Settings & Runtime Registry", icon: <Settings className="w-[20px] h-[20px] stroke-[1.6]" /> },
  ];

  return (
    <aside className="w-[52px] bg-[#11141a] border-r border-[#232834] flex flex-col items-center py-2 gap-1.5 select-none shrink-0">
      {items.map((item) => {
        const active = sidebarOpen && activityView === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActivityView(item.id)}
            title={item.label}
            className={`relative w-[38px] h-[38px] rounded-[6px] flex items-center justify-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441] ${
              active
                ? "bg-[#181c24] text-[#f0f2f5]"
                : "text-[#8b949e] hover:text-[#f0f2f5] hover:bg-[#181c24]/60"
            }`}
          >
            {active && (
              <span className="absolute -left-[7px] top-1.5 bottom-1.5 w-[2px] bg-[#F2B441] rounded-r" />
            )}
            {item.icon}
            {item.badge !== undefined && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#FF7A8A] text-[#0a0c10] text-[9px] font-bold flex items-center justify-center">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </aside>
  );
}
