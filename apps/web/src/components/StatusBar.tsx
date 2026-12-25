"use client";

import React from "react";
import { AlertTriangle, GitBranch, Palette, XCircle } from "lucide-react";
import { EDITOR_THEMES } from "@/lib/editorThemes";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { getExtColor } from "@/lib/mockData";
import { useIdeStore } from "@/store/useIdeStore";

export function StatusBar() {
  const {
    activeMode,
    files,
    activeFilePath,
    workspaceMode,
    localFolderName,
    activeProject,
    cursorPosition,
    sqlEngine,
    statusBarVisible,
    debugPaused,
    debugActiveLine,
    execCompletedOk,
    stderr,
    editorSettings,
    updateSettings,
    setActivityView,
    setBottomTabCode,
    setCommandPaletteOpen,
  } = useIdeStore();

  if (!statusBarVisible) return null;

  const detected = activeFilePath
    ? detectLanguageClient(
        activeFilePath,
        files.map((f) => f.path)
      )
    : null;

  const langDisplay =
    activeMode === "sql"
      ? sqlEngine === "pglite"
        ? "PostgreSQL"
        : sqlEngine === "duckdb"
        ? "DuckDB"
        : "SQLite"
      : detected?.language.display_name || "Plain Text";

  const langColor =
    activeMode === "sql"
      ? "#4FD1B8"
      : activeFilePath
      ? getExtColor(activeFilePath)
      : "#8b949e";

  const workerLabel = debugPaused
    ? `Debugging • Paused on line ${debugActiveLine}`
    : activeMode === "sql"
    ? sqlEngine === "sqlite"
      ? "Isolated SQLite session"
      : "In-browser WASM engine"
    : detected?.language.preferred_engine === "browser_worker"
    ? "Browser Web Worker"
    : detected?.language.preferred_engine === "browser_preview"
    ? "Sandboxed HTML preview"
    : "Isolated server worker";

  const dirtyCount = files.filter((f) => f.dirty).length;
  const errorCount = stderr && !execCompletedOk ? 1 : 0;
  const currentTheme =
    EDITOR_THEMES.find((t) => t.id === editorSettings.theme) || EDITOR_THEMES[0];
  const workspaceLabel =
    workspaceMode === "local"
      ? `Local: ${localFolderName || "Folder"}`
      : activeProject?.name || "Cloud";

  return (
    <footer
      className={`h-[26px] border-t border-[#232834] px-0 pr-3 text-[11px] font-mono flex items-center justify-between select-none shrink-0 ${
        debugPaused ? "bg-[#3d2b0d] text-[#F2B441]" : "bg-[#181c24] text-[#8b949e]"
      }`}
    >
      {/* Left: Workspace Badge + Git Branch + Problems */}
      <div className="flex items-center h-full gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setActivityView("explorer")}
          title="Open Explorer"
          className="h-full px-2.5 bg-[#F2B441] text-[#0a0c10] font-semibold flex items-center gap-1 hover:bg-[#f5bf5b] transition shrink-0"
        >
          <span className="truncate max-w-[130px]">{workspaceLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => setActivityView("scm")}
          title="Source Control"
          className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[#232834] hover:text-[#f0f2f5] shrink-0"
        >
          <GitBranch className="w-3 h-3 text-[#F2B441]" />
          <span>main</span>
          {dirtyCount > 0 && <span className="text-[#F2B441] font-bold">*{dirtyCount}</span>}
        </button>

        <button
          type="button"
          onClick={() => setBottomTabCode("errors")}
          title="Problems (Ctrl+Shift+M)"
          className="hidden sm:flex items-center gap-1.5 px-1.5 py-0.5 rounded hover:bg-[#232834] hover:text-[#f0f2f5] shrink-0"
        >
          <span className={`inline-flex items-center gap-0.5 ${errorCount > 0 ? "text-[#FF7A8A]" : ""}`}>
            <XCircle className="w-3 h-3" /> {errorCount}
          </span>
          <span className="inline-flex items-center gap-0.5">
            <AlertTriangle className="w-3 h-3" /> 0
          </span>
        </button>
      </div>

      {/* Right: Cursor, Indent, Encoding, Theme, Engine, Language */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          title="Go to Line / Command Palette (Ctrl+P)"
          className="hover:text-[#f0f2f5] shrink-0"
        >
          Ln {cursorPosition.line}, Col {cursorPosition.column}
        </button>

        <button
          type="button"
          onClick={() =>
            updateSettings({ tabSize: editorSettings.tabSize === 4 ? 2 : 4 })
          }
          title="Click to toggle Tab Size (2 / 4)"
          className="hidden sm:inline hover:text-[#f0f2f5] shrink-0"
        >
          Spaces: {editorSettings.tabSize}
        </button>

        <span className="hidden md:inline shrink-0">UTF-8</span>
        <span className="hidden lg:inline shrink-0">LF</span>

        <button
          type="button"
          onClick={() => setActivityView("settings")}
          title="Extensions & 125 Color Themes (Ctrl+Shift+X)"
          className="hidden md:flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-[#232834] hover:text-[#f0f2f5] shrink-0"
        >
          <Palette className="w-3 h-3 text-[#F2B441]" />
          <span className="truncate max-w-[115px]">{currentTheme.label}</span>
        </button>

        <span className="hidden xl:inline shrink-0">{workerLabel}</span>

        <span className="font-semibold shrink-0" style={{ color: debugPaused ? "#F2B441" : langColor }}>
          {langDisplay}
        </span>
      </div>
    </footer>
  );
}
