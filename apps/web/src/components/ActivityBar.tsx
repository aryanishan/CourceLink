"use client";

import React from "react";
import {
  CircleUserRound,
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
    user,
  } = useIdeStore();

  const dirtyCount = files.filter((f) => f.dirty).length;
  const solvedCount = challenges.filter((c) => c.solved_by_user).length;

  const topItems: {
    id: ActivityView;
    label: string;
    icon: React.ReactNode;
    badge?: number | string;
  }[] = [
    {
      id: "explorer",
      label: "Explorer (Ctrl+Shift+E)",
      icon: <Files className="w-[22px] h-[22px] stroke-[1.6]" />,
    },
    {
      id: "search",
      label: "Search Across Files (Ctrl+Shift+F)",
      icon: <Search className="w-[22px] h-[22px] stroke-[1.6]" />,
    },
    {
      id: "sync",
      label: "Workspace Sync & Changes",
      icon: <GitBranch className="w-[22px] h-[22px] stroke-[1.6]" />,
      badge: dirtyCount > 0 ? dirtyCount : undefined,
    },
    {
      id: "sql",
      label: "SQL Lab & Database Explorer",
      icon: <Database className="w-[22px] h-[22px] stroke-[1.6]" />,
    },
    {
      id: "practice",
      label: "SQL Practice Challenges",
      icon: <Trophy className="w-[22px] h-[22px] stroke-[1.6]" />,
      badge: challenges.length > 0 ? `${solvedCount}` : undefined,
    },
  ];

  return (
    <aside className="w-[48px] bg-[#181818] border-r border-[#2b2b2b] flex flex-col justify-between items-center py-1 select-none shrink-0">
      {/* Top Views */}
      <div className="w-full flex flex-col items-center">
        {topItems.map((item) => {
          const active = sidebarOpen && activityView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivityView(item.id)}
              title={item.label}
              className={`relative w-full h-[48px] flex items-center justify-center transition ${
                active ? "text-white" : "text-[#858585] hover:text-white"
              }`}
            >
              {active && <span className="absolute left-0 top-0 bottom-0 w-[2px] bg-[#0078d4]" />}
              {item.icon}
              {item.badge !== undefined && (
                <span className="absolute bottom-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#0078d4] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Account & Settings */}
      <div className="w-full flex flex-col items-center pb-1">
        <button
          type="button"
          onClick={() => setActivityView("sync")}
          title={user ? `Account: ${user.name} (${user.email})` : "Account"}
          className="w-full h-[44px] flex items-center justify-center text-[#858585] hover:text-white transition"
        >
          <CircleUserRound className="w-[22px] h-[22px] stroke-[1.6]" />
        </button>
        <button
          type="button"
          onClick={() => setActivityView("settings")}
          title="Language & Runtime Registry"
          className={`relative w-full h-[44px] flex items-center justify-center transition ${
            sidebarOpen && activityView === "settings" ? "text-white" : "text-[#858585] hover:text-white"
          }`}
        >
          {sidebarOpen && activityView === "settings" && (
            <span className="absolute left-0 top-0 bottom-0 w-[2px] bg-[#0078d4]" />
          )}
          <Settings className="w-[22px] h-[22px] stroke-[1.6]" />
        </button>
      </div>
    </aside>
  );
}
