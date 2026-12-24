"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Bug, Command, Database, Home, Play, Terminal, User } from "lucide-react";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { useIdeStore } from "@/store/useIdeStore";

export function CommandPaletteModal() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    files,
    selectFile,
    setActiveScreen,
    runActiveFile,
    debugActiveFile,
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
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key.toLowerCase() === "k" || e.key.toLowerCase() === "p")) {
        e.preventDefault();
        setCommandPaletteOpen(true);
      } else if (mod && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setSidebarOpen(!useIdeStore.getState().sidebarOpen);
      } else if (mod && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setBottomCollapsed(!useIdeStore.getState().bottomCollapsed);
      } else if (e.altKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        useIdeStore.getState().setWordWrap(!useIdeStore.getState().wordWrap);
      } else if (mod && (e.key === "`" || e.code === "Backquote")) {
        e.preventDefault();
        useIdeStore.getState().setBottomTabCode("terminal");
      } else if (mod && e.key === ",") {
        e.preventDefault();
        useIdeStore.getState().setSettingsOpen(!useIdeStore.getState().settingsOpen);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        useIdeStore.getState().setActivityView("explorer");
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        useIdeStore.getState().setActivityView("search");
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "g") {
        e.preventDefault();
        useIdeStore.getState().setActivityView("scm");
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        useIdeStore.getState().setActivityView("debug");
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "x") {
        e.preventDefault();
        useIdeStore.getState().setActivityView("settings");
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "m") {
        e.preventDefault();
        useIdeStore.getState().setBottomTabCode("errors");
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "u") {
        e.preventDefault();
        useIdeStore.getState().setBottomTabCode("output");
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "y") {
        e.preventDefault();
        useIdeStore.getState().setBottomTabCode("debug");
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
      subtitle: `Open in Editor`,
      icon: <FileTypeIcon filename={f.path} />,
      action: () => {
        selectFile(f.path);
        setActiveScreen("editor");
      },
    }));

    const cmdItems = [
      {
        id: "cmd:settings",
        title: "> Preferences: Open Settings (UI)",
        subtitle: "Ctrl+,",
        icon: <Command className="w-3.5 h-3.5 text-[#F2B441]" />,
        action: () => useIdeStore.getState().setSettingsOpen(true),
      },
      {
        id: "cmd:home",
        title: "> Go to Home",
        subtitle: "Name a file, projects & SQL practice",
        icon: <Home className="w-3.5 h-3.5 text-[#F2B441]" />,
        action: () => setActiveScreen("home"),
      },
      {
        id: "cmd:profile",
        title: "> Go to Profile",
        subtitle: "Stats, heatmap & recent activity",
        icon: <User className="w-3.5 h-3.5 text-[#B79CFF]" />,
        action: () => setActiveScreen("profile"),
      },
      {
        id: "cmd:run",
        title: activeMode === "sql" ? "> Run SQL Query" : "> Run Active File",
        subtitle: "Ctrl+Enter",
        icon: <Play className="w-3.5 h-3.5 text-[#72D690]" />,
        action: () => {
          setActiveScreen(activeMode === "sql" ? "sql" : "editor");
          if (activeMode === "sql") void runSqlQuery();
          else void runActiveFile();
        },
      },
      {
        id: "cmd:debug",
        title: "> Debug Active File",
        subtitle: "Breakpoints & local variable trace",
        icon: <Bug className="w-3.5 h-3.5 text-[#F2B441]" />,
        action: () => {
          setActiveScreen("editor");
          void debugActiveFile();
        },
      },
      {
        id: "cmd:sql",
        title: "> Open SQL Lab",
        subtitle: "PostgreSQL (PGlite), SQLite, DuckDB",
        icon: <Database className="w-3.5 h-3.5 text-[#4FD1B8]" />,
        action: () => setActiveScreen("sql"),
      },
      {
        id: "cmd:practice",
        title: "> Open SQL Practice Challenges",
        subtitle: "Semantically graded exercises",
        icon: <Command className="w-3.5 h-3.5 text-[#F2B441]" />,
        action: () => setActiveScreen("practice"),
      },
      {
        id: "cmd:sidebar",
        title: `> ${sidebarOpen ? "Hide" : "Show"} Explorer`,
        subtitle: "Ctrl+B",
        icon: <Terminal className="w-3.5 h-3.5 text-[#8b949e]" />,
        action: () => setSidebarOpen(!sidebarOpen),
      },
      {
        id: "cmd:panel",
        title: `> ${bottomCollapsed ? "Show" : "Hide"} Output Panel`,
        subtitle: "Ctrl+J",
        icon: <Terminal className="w-3.5 h-3.5 text-[#8b949e]" />,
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
    debugActiveFile,
    files,
    query,
    runActiveFile,
    runSqlQuery,
    selectFile,
    setActiveScreen,
    setBottomCollapsed,
    setSidebarOpen,
    sidebarOpen,
  ]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-start justify-center pt-[60px]"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[540px] max-w-[92vw] bg-[#11141a] border border-[#232834] rounded-[10px] overflow-hidden"
      >
        <div className="p-2.5 border-b border-[#232834]">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, files, or type > command..."
            className="w-full px-3 py-1.5 rounded-[6px] bg-[#0a0c10] border border-[#F2B441] text-[13px] text-[#f0f2f5] placeholder-[#8b949e] focus:outline-none"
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
              className="w-full px-3 py-2 rounded-[6px] flex items-center justify-between gap-3 text-left hover:bg-[#181c24] text-[#f0f2f5] transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {item.icon}
                <span className="font-mono text-[12px] truncate">{item.title}</span>
              </div>
              <span className="text-[11px] text-[#8b949e] shrink-0">{item.subtitle}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
