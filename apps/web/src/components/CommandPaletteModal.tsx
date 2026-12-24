"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Command, Database, Play, Terminal } from "lucide-react";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { useIdeStore } from "@/store/useIdeStore";

export function CommandPaletteModal() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    files,
    selectFile,
    setActiveMode,
    setActivityView,
    runActiveFile,
    runSqlQuery,
    activeMode,
    setBottomCollapsed,
    setSidebarOpen,
    sidebarOpen,
    bottomCollapsed,
  } = useIdeStore();

  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setCommandPaletteOpen(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setSidebarOpen(!useIdeStore.getState().sidebarOpen);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setBottomCollapsed(!useIdeStore.getState().bottomCollapsed);
      } else if (e.key === "Escape" && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandPaletteOpen, setBottomCollapsed, setCommandPaletteOpen, setSidebarOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const fileItems = files.map((f) => ({
      id: `file:${f.path}`,
      title: f.path,
      subtitle: `Open file (${f.detected_language})`,
      icon: <FileTypeIcon filename={f.path} />,
      action: () => {
        setActiveMode("code");
        selectFile(f.path);
      },
    }));

    const cmdItems = [
      {
        id: "cmd:run",
        title: activeMode === "sql" ? "> Run SQL Query" : "> Run Active File",
        subtitle: "Execute using automatically detected runtime",
        icon: <Play className="w-3.5 h-3.5 text-[#4fc1ff]" />,
        action: () => {
          if (activeMode === "sql") void runSqlQuery();
          else void runActiveFile();
        },
      },
      {
        id: "cmd:sql",
        title: "> Switch to SQL Lab",
        subtitle: "PostgreSQL (PGlite), SQLite, and DuckDB workspace",
        icon: <Database className="w-3.5 h-3.5 text-[#4ec9b0]" />,
        action: () => setActivityView("sql"),
      },
      {
        id: "cmd:practice",
        title: "> Open SQL Practice Challenges",
        subtitle: "Browse semantically graded SQL exercises",
        icon: <Command className="w-3.5 h-3.5 text-[#cca700]" />,
        action: () => setActivityView("practice"),
      },
      {
        id: "cmd:sidebar",
        title: `> ${sidebarOpen ? "Hide" : "Show"} Primary Side Bar`,
        subtitle: "Ctrl+B",
        icon: <Terminal className="w-3.5 h-3.5 text-[#cccccc]" />,
        action: () => setSidebarOpen(!sidebarOpen),
      },
      {
        id: "cmd:panel",
        title: `> ${bottomCollapsed ? "Show" : "Hide"} Bottom Panel`,
        subtitle: "Ctrl+J",
        icon: <Terminal className="w-3.5 h-3.5 text-[#cccccc]" />,
        action: () => setBottomCollapsed(!bottomCollapsed),
      },
    ];

    const all = [...fileItems, ...cmdItems];
    if (!q) return all;
    return all.filter(
      (i) => i.title.toLowerCase().includes(q) || i.subtitle.toLowerCase().includes(q)
    );
  }, [
    activeMode,
    bottomCollapsed,
    files,
    query,
    runActiveFile,
    runSqlQuery,
    selectFile,
    setActiveMode,
    setActivityView,
    setBottomCollapsed,
    setSidebarOpen,
    sidebarOpen,
  ]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center pt-[44px]"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[560px] max-w-[92vw] bg-[#252526] border border-[#454545] rounded-[6px] shadow-2xl overflow-hidden"
      >
        <div className="p-2 border-b border-[#3c3c3c]">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files by name or run > command..."
            className="w-full px-2.5 py-1.5 bg-[#3c3c3c] border border-[#0078d4] text-[13px] text-white focus:outline-none rounded-[3px]"
          />
        </div>
        <div className="max-h-72 overflow-y-auto py-1">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCommandPaletteOpen(false);
                setQuery("");
                item.action();
              }}
              className="w-full px-3 py-1.5 flex items-center justify-between gap-3 text-left hover:bg-[#04395e] text-[#cccccc] hover:text-white"
            >
              <div className="flex items-center gap-2 min-w-0">
                {item.icon}
                <span className="text-[12px] truncate">{item.title}</span>
              </div>
              <span className="text-[11px] text-[#858585] shrink-0">{item.subtitle}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
