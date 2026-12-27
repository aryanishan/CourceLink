"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Braces, Bug, Command, Database, Home, Palette, Play, Terminal, User } from "lucide-react";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { extractCodeOutline } from "@/lib/codeOutline";
import { editorBridge } from "@/lib/editorBridge";
import { EDITOR_THEMES } from "@/lib/editorThemes";
import { useIdeStore } from "@/store/useIdeStore";

export function CommandPaletteModal() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    files,
    activeFilePath,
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
    installTheme,
    setActivityView,
  } = useIdeStore();

  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const inTerminal = Boolean((e.target as HTMLElement | null)?.closest?.("[data-terminal-root='true']"));
      if (inTerminal && mod && !e.shiftKey && e.key.toLowerCase() === "k") {
        return; // Allow Ctrl+K inside Integrated Terminal
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setQuery("> ");
        setCommandPaletteOpen(true);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        setQuery("@");
        setCommandPaletteOpen(true);
      } else if (mod && e.key.toLowerCase() === "g") {
        e.preventDefault();
        setQuery(":");
        setCommandPaletteOpen(true);
      } else if (mod && (e.key.toLowerCase() === "k" || e.key.toLowerCase() === "p")) {
        e.preventDefault();
        setQuery("");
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
    const trimmed = query.trim();
    const q = trimmed.toLowerCase();

    // Go to Line mode (:42)
    if (trimmed.startsWith(":")) {
      const lineNum = Math.max(1, parseInt(trimmed.slice(1).trim(), 10) || 1);
      return [
        {
          id: `goto-line:${lineNum}`,
          title: `Go to Line ${lineNum}`,
          subtitle: activeFilePath || "Active Editor",
          icon: <Command className="w-3.5 h-3.5 text-[#F2B441]" />,
          action: () => editorBridge.revealLine(lineNum, 1),
        },
      ];
    }

    // Go to Symbol mode (@fn)
    if (trimmed.startsWith("@")) {
      const symQuery = trimmed.slice(1).trim().toLowerCase();
      const activeFile = files.find((f) => f.path === activeFilePath);
      const syms = activeFile ? extractCodeOutline(activeFile.path, activeFile.content) : [];
      return syms
        .filter((s) => !symQuery || s.name.toLowerCase().includes(symQuery))
        .map((s, idx) => ({
          id: `sym:${s.name}:${s.line}:${idx}`,
          title: `@${s.name}`,
          subtitle: `${s.kind} • line ${s.line}`,
          icon: <Braces className="w-3.5 h-3.5 text-[#F2B441]" />,
          action: () => editorBridge.revealLine(s.line, 1),
        }));
    }

    // Theme Picker mode (> Theme: ... or theme: ...)
    if (q.startsWith("theme:") || q.startsWith("> theme")) {
      const tq = q.replace(/^(theme:|> theme:?)\s*/, "");
      return EDITOR_THEMES.filter(
        (t) =>
          !tq ||
          t.label.toLowerCase().includes(tq) ||
          t.publisher.toLowerCase().includes(tq) ||
          t.category.toLowerCase().includes(tq)
      ).map((t) => ({
        id: `theme:${t.id}`,
        title: `Theme: ${t.label}`,
        subtitle: `${t.category} • ${t.publisher}`,
        icon: <Palette className="w-3.5 h-3.5 text-[#F2B441]" />,
        action: () => installTheme(t.id, true),
      }));
    }

    const fileItems = files.map((f) => ({
      id: `file:${f.path}`,
      title: f.path,
      subtitle: "Open in Editor",
      icon: <FileTypeIcon filename={f.path} />,
      action: () => {
        selectFile(f.path);
        setActiveScreen("editor");
      },
    }));

    const cmdItems = [
      {
        id: "cmd:themes",
        title: `> Preferences: Color Themes (${EDITOR_THEMES.length} in Extensions)`,
        subtitle: "Type theme: to filter",
        icon: <Palette className="w-3.5 h-3.5 text-[#F2B441]" />,
        action: () => setActivityView("settings"),
      },
      {
        id: "cmd:settings",
        title: "> Preferences: Open Settings (UI)",
        subtitle: "Ctrl+,",
        icon: <Command className="w-3.5 h-3.5 text-[#F2B441]" />,
        action: () => useIdeStore.getState().setSettingsOpen(true),
      },
      {
        id: "cmd:format",
        title: "> Format Document",
        subtitle: "Shift+Alt+F",
        icon: <Command className="w-3.5 h-3.5 text-[#6FA8FF]" />,
        action: () => editorBridge.runAction("editor.action.formatDocument"),
      },
      {
        id: "cmd:home",
        title: "> Go to Home",
        subtitle: "Projects, local folder & SQL overview",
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

    const themeShortcuts =
      q.length >= 2 && !q.startsWith(">")
        ? EDITOR_THEMES.filter((t) => t.label.toLowerCase().includes(q))
            .slice(0, 8)
            .map((t) => ({
              id: `theme:${t.id}`,
              title: `Theme: ${t.label}`,
              subtitle: `${t.category} • ${t.publisher}`,
              icon: <Palette className="w-3.5 h-3.5 text-[#F2B441]" />,
              action: () => installTheme(t.id, true),
            }))
        : [];

    const all = q.startsWith(">") ? cmdItems : [...fileItems, ...cmdItems, ...themeShortcuts];
    if (!q || q === ">") return all;
    const cleanQ = q.startsWith(">") ? q.slice(1).trim() : q;
    if (!cleanQ) return all;
    return all.filter(
      (i) => i.title.toLowerCase().includes(cleanQ) || i.subtitle.toLowerCase().includes(cleanQ)
    );
  }, [
    activeFilePath,
    activeMode,
    bottomCollapsed,
    debugActiveFile,
    files,
    installTheme,
    query,
    runActiveFile,
    runSqlQuery,
    selectFile,
    setActiveScreen,
    setActivityView,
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
        className="w-[560px] max-w-[92vw] bg-[#11141a] border border-[#232834] rounded-[10px] overflow-hidden shadow-2xl"
      >
        <div className="p-2.5 border-b border-[#232834] space-y-1">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Files, > commands, :line, @symbol, or theme: name..."
            className="w-full px-3 py-1.5 rounded-[6px] bg-[#0a0c10] border border-[#F2B441] text-[13px] text-[#f0f2f5] placeholder-[#8b949e] focus:outline-none"
          />
          <div className="flex items-center gap-3 px-1 text-[10.5px] text-[#8b949e] font-mono">
            <span>&gt; commands</span>
            <span>: line</span>
            <span>@ symbol</span>
            <span>theme: 125 themes</span>
          </div>
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
          {items.length === 0 ? (
            <div className="px-3 py-4 text-center text-[12px] text-[#8b949e]">
              No matching commands, files, or themes.
            </div>
          ) : (
            items.map((item) => (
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
            ))
          )}
        </div>
      </div>
    </div>
  );
}
