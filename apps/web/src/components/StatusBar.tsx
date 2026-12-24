"use client";

import React from "react";
import {
  AlertTriangle,
  Bell,
  Check,
  Cloud,
  GitBranch,
  HardDrive,
  Loader2,
  XCircle,
} from "lucide-react";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { useIdeStore } from "@/store/useIdeStore";

export function StatusBar() {
  const {
    activeMode,
    workspaceMode,
    localFolderName,
    activeProject,
    files,
    activeFilePath,
    saveStatus,
    syncConflicts,
    isRunningCode,
    execStatus,
    cursorPosition,
    sqlEngine,
    sqlEngineReady,
    sqlEngineLoading,
    sqlResult,
    setActivityView,
    setBottomCollapsed,
  } = useIdeStore();

  const detected = activeFilePath
    ? detectLanguageClient(
        activeFilePath,
        files.map((f) => f.path)
      )
    : null;

  const isError =
    (activeMode === "code" && execStatus.includes("failed")) ||
    (activeMode === "sql" && sqlResult?.status === "error");

  return (
    <footer className="h-[22px] bg-[#007acc] text-white text-[11px] flex items-center justify-between select-none shrink-0">
      {/* Left Status Items */}
      <div className="flex items-center h-full">
        {/* Remote / Workspace Indicator Pill */}
        <button
          type="button"
          onClick={() => setActivityView("explorer")}
          className="h-full px-2.5 bg-[#16825d] hover:bg-[#19946a] flex items-center gap-1.5 font-medium transition"
          title="Workspace Storage Mode"
        >
          {workspaceMode === "local" ? (
            <>
              <HardDrive className="w-3 h-3" />
              <span>Local: {localFolderName || "Folder"}</span>
            </>
          ) : (
            <>
              <Cloud className="w-3 h-3" />
              <span>Cloud: {activeProject?.name || "Workspace"}</span>
            </>
          )}
        </button>

        {/* Sync / Branch Indicator */}
        <button
          type="button"
          onClick={() => setActivityView("sync")}
          className="h-full px-2 hover:bg-white/15 flex items-center gap-1 transition"
          title="Sync Status"
        >
          <GitBranch className="w-3 h-3" />
          <span>main</span>
          {saveStatus === "saving" && <Loader2 className="w-3 h-3 animate-spin ml-0.5" />}
          {saveStatus === "unsaved" && <span className="ml-0.5">*</span>}
        </button>

        {/* Errors & Warnings */}
        <button
          type="button"
          onClick={() => setBottomCollapsed(false)}
          className="h-full px-2 hover:bg-white/15 flex items-center gap-2 transition"
          title="Toggle Output / Problems"
        >
          <span className="flex items-center gap-1">
            <XCircle className="w-3 h-3" />
            {isError ? 1 : 0}
          </span>
          <span className="flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            {syncConflicts.length}
          </span>
        </button>

        {/* Execution Status */}
        {(isRunningCode || sqlEngineLoading) && (
          <span className="px-2 flex items-center gap-1.5 text-white/95">
            <Loader2 className="w-3 h-3 animate-spin" />
            {isRunningCode ? "Executing..." : "Initializing SQL engine..."}
          </span>
        )}
      </div>

      {/* Right Status Items */}
      <div className="flex items-center h-full">
        <span className="px-2 hover:bg-white/15 h-full hidden sm:flex items-center">
          Ln {cursorPosition.line}, Col {cursorPosition.column}
        </span>
        <span className="px-2 hover:bg-white/15 h-full hidden md:flex items-center">Spaces: 2</span>
        <span className="px-2 hover:bg-white/15 h-full hidden md:flex items-center">UTF-8</span>
        <span className="px-2 hover:bg-white/15 h-full hidden lg:flex items-center">LF</span>

        {activeMode === "code" ? (
          <button
            type="button"
            onClick={() => setActivityView("settings")}
            className="px-2.5 hover:bg-white/15 h-full flex items-center gap-1 font-medium"
            title="Detected Language & Managed Runtime"
          >
            <span>{detected ? `${detected.language.display_name}` : "Plain Text"}</span>
            {detected?.language.runnable && (
              <span className="opacity-85 hidden sm:inline">({detected.language.runtime_version})</span>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setActivityView("sql")}
            className="px-2.5 hover:bg-white/15 h-full flex items-center gap-1 font-medium"
          >
            <Check className="w-3 h-3" />
            <span>
              {sqlEngine === "pglite"
                ? "PostgreSQL (PGlite)"
                : sqlEngine === "duckdb"
                ? "DuckDB-Wasm"
                : "SQLite Session"}
              {sqlEngineReady ? "" : " (Connecting)"}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setBottomCollapsed(false)}
          className="px-2 hover:bg-white/15 h-full flex items-center"
          title="Notifications & Output"
        >
          <Bell className="w-3 h-3" />
        </button>
      </div>
    </footer>
  );
}
