"use client";

import React from "react";
import { Search } from "lucide-react";
import { type ActiveScreen, useIdeStore } from "@/store/useIdeStore";

export function SharedNav() {
  const {
    user,
    activeScreen,
    setActiveScreen,
    setCommandPaletteOpen,
  } = useIdeStore();

  const navItems: { id: ActiveScreen; label: string }[] = [
    { id: "home", label: "Home" },
    { id: "editor", label: "Editor" },
    { id: "sql", label: "SQL Lab" },
    { id: "practice", label: "Practice" },
    { id: "profile", label: "Profile" },
  ];

  const initials = (user?.name || "YN")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="h-[56px] bg-[#1F2435] border-b border-[#343B55] px-5 flex items-center justify-between gap-4 select-none shrink-0">
      <div className="flex items-center gap-6 h-full min-w-0">
        {/* Brand Mark */}
        <button
          type="button"
          onClick={() => setActiveScreen("home")}
          className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441] rounded-[6px]"
        >
          <span className="w-[18px] h-[18px] rounded-[4px] bg-[#F2B441] flex items-center justify-end p-[2px]">
            <span className="w-[6px] h-full rounded-[2px] bg-[#171B28]" />
          </span>
          <span className="font-mono text-[14px] font-semibold text-[#E9EBF4] tracking-tight">
            universal_ide
          </span>
        </button>

        {/* Primary Nav Links */}
        <nav className="flex items-center gap-5 h-full overflow-x-auto">
          {navItems.map((item) => {
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveScreen(item.id)}
                className={`h-full relative flex items-center text-[14px] font-medium transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441] ${
                  active ? "text-[#E9EBF4]" : "text-[#9BA3C0] hover:text-[#E9EBF4]"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#F2B441]" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Right: Search Ctrl K + Avatar */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden sm:flex items-center justify-between gap-4 h-[34px] w-[240px] px-3 rounded-[6px] bg-[#171B28] border border-[#343B55] hover:border-[#4c567a] text-[13px] text-[#9BA3C0] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Search projects and files</span>
          </span>
          <span className="font-mono text-[11px] text-[#9BA3C0] shrink-0">Ctrl K</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveScreen("profile")}
          title={user ? `${user.name} (${user.email})` : "Profile"}
          className="w-[32px] h-[32px] rounded-full bg-[#B79CFF] text-[#171B28] text-[12px] font-semibold flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          {initials}
        </button>
      </div>
    </header>
  );
}
