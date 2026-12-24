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
        subtitle: "Execute via auto-detected runtime",
        icon: <Play className="w-3.5 h-3.5 text-[#f2c94c]" />,
        action: () => {
          if (activeMode === "sql") void runSqlQuery();
          else void runActiveFile();
        },
      },
      {
        id: "cmd:sql",
        title: "> Switch to SQL Lab",
        subtitle: "PostgreSQL (PGlite), SQLite, and DuckDB",
        icon: <Database className="w-3.5 h-3.5 text-[#38bdf8]" />,
        action: () => setActivityView("sql"),
      },
      {
        id: "cmd:practice",
        title: "> Open SQL Practice Challenges",
        subtitle: "Semantically graded SQL exercises",
        icon: <Command className="w-3.5 h-3.5 text-[#f2c94c]" />,
        action: () => setActivityView("practice"),
      },
      {
        id: "cmd:sidebar",
        title: `> ${sidebarOpen ? "Hide" : "Show"} Side Bar`,
        subtitle: "Ctrl+B",
        icon: <Terminal className="w-3.5 h-3.5 text-[#94a3b8]" />,
        action: () => setSidebarOpen(!sidebarOpen),
      },
      {
        id: "cmd:panel",
        title: `> ${bottomCollapsed ? "Show" : "Hide"} Output Panel`,
        subtitle: "Ctrl+J",
        icon: <Terminal className="w-3.5 h-3.5 text-[#94a3b8]" />,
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
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-start justify-center pt-[52px]"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[540px] max-w-[92vw] bg-[#111620] border border-[#2a3346] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="p-2.5 border-b border-[#1e2532]">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to file or type > command..."
            className="w-full px-3 py-1.5 rounded-lg bg-[#0b0e14] border border-[#38bdf8]/70 text-[13px] text-white placeholder-[#64748b] focus:outline-none"
          />
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setCommandPaletteOpen(false);
                setQuery("");
                item.action();
              }}
              className="w-full px-3 py-2 rounded-lg flex items-center justify-between gap-3 text-left hover:bg-[#1a2744] text-[#cbd5e1] hover:text-white transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {item.icon}
                <span className="text-[12px] truncate">{item.title}</span>
              </div>
              <span className="text-[11px] text-[#64748b] shrink-0">{item.subtitle}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
