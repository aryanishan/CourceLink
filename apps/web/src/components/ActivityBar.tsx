"use client";

import React from "react";
import {
  Database,
  Files,
  GitBranch,
  Search,
  Settings,
  Trophy,
} from "lucide-react";
import { type ActivityView, useIdeStore } from "@/store/useIdeStore";

export function ActivityBar() {
  const {
    activityView,
    sidebarOpen,
    setActivityView,
    files,
    challenges,
  } = useIdeStore();

  const dirtyCount = files.filter((f) => f.dirty).length;
  const solvedCount = challenges.filter((c) => c.solved_by_user).length;

  const topItems: {
    id: ActivityView;
    label: string;
    icon: React.ReactNode;
    badge?: number | string;
    accent?: string;
  }[] = [
    {
      id: "explorer",
      label: "Explorer (Ctrl+B)",
      icon: <Files className="w-[19px] h-[19px] stroke-[1.7]" />,
    },
    {
      id: "search",
      label: "Search Across Files",
      icon: <Search className="w-[19px] h-[19px] stroke-[1.7]" />,
    },
    {
      id: "sync",
      label: "Workspace Sync & Changes",
      icon: <GitBranch className="w-[19px] h-[19px] stroke-[1.7]" />,
      badge: dirtyCount > 0 ? dirtyCount : undefined,
    },
    {
      id: "sql",
      label: "SQL Lab & Schema Explorer",
      icon: <Database className="w-[19px] h-[19px] stroke-[1.7]" />,
    },
    {
      id: "practice",
      label: "SQL Practice Challenges",
      icon: <Trophy className="w-[19px] h-[19px] stroke-[1.7]" />,
      badge: challenges.length > 0 ? `${solvedCount}` : undefined,
    },
  ];

  return (
    <aside className="w-[46px] bg-[#0b0e14] border-r border-[#1e2532] flex flex-col justify-between items-center py-2 select-none shrink-0">
      <div className="w-full flex flex-col items-center gap-1 px-1.5">
        {topItems.map((item) => {
          const active = sidebarOpen && activityView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivityView(item.id)}
              title={item.label}
              className={`relative w-full h-[36px] rounded-lg flex items-center justify-center transition ${
                active
                  ? "bg-[#161e2e] text-[#f2c94c] shadow-inner"
                  : "text-[#64748b] hover:text-[#e2e8f0] hover:bg-[#131823]"
              }`}
            >
              {active && (
                <span className="absolute -left-1.5 top-2 bottom-2 w-[2.5px] rounded-r bg-[#f2c94c]" />
              )}
              {item.icon}
              {item.badge !== undefined && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#38bdf8] text-[#0b0e14] text-[9px] font-bold flex items-center justify-center leading-none">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="w-full flex flex-col items-center px-1.5">
        <button
          type="button"
          onClick={() => setActivityView("settings")}
          title="Auto Language & Runtime Registry"
          className={`relative w-full h-[36px] rounded-lg flex items-center justify-center transition ${
            sidebarOpen && activityView === "settings"
              ? "bg-[#161e2e] text-[#f2c94c]"
              : "text-[#64748b] hover:text-[#e2e8f0] hover:bg-[#131823]"
          }`}
        >
          {sidebarOpen && activityView === "settings" && (
            <span className="absolute -left-1.5 top-2 bottom-2 w-[2.5px] rounded-r bg-[#f2c94c]" />
          )}
          <Settings className="w-[19px] h-[19px] stroke-[1.7]" />
        </button>
      </div>
    </aside>
  );
}
