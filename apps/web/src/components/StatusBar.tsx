"use client";

import React, { useMemo } from "react";
import { AlertTriangle, GitBranch, Palette, Radio, XCircle } from "lucide-react";
import { EDITOR_THEMES } from "@/lib/editorThemes";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { getExtColor } from "@/lib/mockData";
import { useIdeStore } from "@/store/useIdeStore";

export function StatusBar() {
  const statusBarVisible = useIdeStore((s) => s.statusBarVisible);
  const activeMode = useIdeStore((s) => s.activeMode);
  const files = useIdeStore((s) => s.files);
  const leftFilePath = useIdeStore((s) => s.activeFilePath);
  const editorSplitRight = useIdeStore((s) => s.editorSplitRight);
  const activeEditorGroup = useIdeStore((s) => s.activeEditorGroup);
  const splitActiveFilePath = useIdeStore((s) => s.splitActiveFilePath);
  const activeFilePath =
    editorSplitRight && activeEditorGroup === 2 && splitActiveFilePath
      ? splitActiveFilePath
      : leftFilePath;
  const workspaceMode = useIdeStore((s) => s.workspaceMode);
  const localFolderName = useIdeStore((s) => s.localFolderName);
  const projectName = useIdeStore((s) => s.activeProject?.name);
  const cursorPosition = useIdeStore((s) => s.cursorPosition);
  const sqlEngine = useIdeStore((s) => s.sqlEngine);
  const debugPaused = useIdeStore((s) => s.debugPaused);
  const debugActiveLine = useIdeStore((s) => s.debugActiveLine);
  const hasRunError = useIdeStore((s) => Boolean(s.stderr) && !s.execCompletedOk);
  const themeId = useIdeStore((s) => s.editorSettings.theme);
  const tabSize = useIdeStore((s) => s.editorSettings.tabSize);
  const updateSettings = useIdeStore((s) => s.updateSettings);
  const setActivityView = useIdeStore((s) => s.setActivityView);
  const setBottomTabCode = useIdeStore((s) => s.setBottomTabCode);
  const setCommandPaletteOpen = useIdeStore((s) => s.setCommandPaletteOpen);
  const liveServerActive = useIdeStore((s) => s.liveServerActive);
  const liveServerPort = useIdeStore((s) => s.liveServerPort);
  const startLiveServer = useIdeStore((s) => s.startLiveServer);
  const stopLiveServer = useIdeStore((s) => s.stopLiveServer);
  const isWebFile = Boolean(activeFilePath && /\.(html?|css)$/i.test(activeFilePath));

  const detected = useMemo(() => {
    if (!activeFilePath) return null;
    return detectLanguageClient(
      activeFilePath,
      files.map((f) => f.path)
    );
  }, [activeFilePath, files]);

  if (!statusBarVisible) return null;

  const langDisplay =
    activeMode === "sql"
      ? sqlEngine === "pglite"
        ? "PostgreSQL"
        : sqlEngine === "mysql"
        ? "MySQL"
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
      : sqlEngine === "mysql"
      ? "In-browser MySQL engine"
      : "In-browser WASM engine"
    : detected?.language.preferred_engine === "browser_worker"
    ? "Browser Web Worker"
    : detected?.language.preferred_engine === "browser_preview"
    ? "Sandboxed HTML preview"
    : "Isolated server worker";

  const dirtyCount = files.reduce((acc, f) => (f.dirty ? acc + 1 : acc), 0);
  const errorCount = hasRunError ? 1 : 0;
  const currentTheme = EDITOR_THEMES.find((t) => t.id === themeId) || EDITOR_THEMES[0];
  const workspaceLabel =
    workspaceMode === "local"
      ? `Local: ${localFolderName || "Folder"}`
      : projectName || "Cloud";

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
          onClick={() => updateSettings({ tabSize: tabSize === 4 ? 2 : 4 })}
          title="Click to toggle Tab Size (2 / 4)"
          className="hidden sm:inline hover:text-[#f0f2f5] shrink-0"
        >
          Spaces: {tabSize}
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

        {(isWebFile || liveServerActive) && (
          <button
            type="button"
            onClick={() => {
              if (liveServerActive) stopLiveServer();
              else startLiveServer(activeFilePath || undefined);
            }}
            title={liveServerActive ? "Click to stop Live Server" : "Click to run Live Server"}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded shrink-0 transition ${
              liveServerActive
                ? "bg-[#72D690]/15 text-[#72D690] hover:bg-[#72D690]/25"
                : "text-[#F2B441] hover:bg-[#232834]"
            }`}
          >
            <Radio className="w-3 h-3" />
            <span>{liveServerActive ? `Port :${liveServerPort}` : "Go Live"}</span>
          </button>
        )}

        <span className="font-semibold shrink-0" style={{ color: debugPaused ? "#F2B441" : langColor }}>
          {langDisplay}
        </span>
      </div>
    </footer>
  );
}
