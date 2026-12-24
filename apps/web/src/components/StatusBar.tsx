"use client";

import React from "react";
import { AlertTriangle, Cloud, HardDrive } from "lucide-react";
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
    cursorPosition,
    sqlEngine,
    setActivityView,
  } = useIdeStore();

  const detected = activeFilePath
    ? detectLanguageClient(
        activeFilePath,
        files.map((f) => f.path)
      )
    : null;

  const langDisplay =
    activeMode === "sql"
      ? sqlEngine === "pglite"
        ? "PostgreSQL (PGlite)"
        : sqlEngine === "duckdb"
        ? "DuckDB-Wasm"
        : "SQLite Session"
      : detected?.language.display_name || "Plain Text";

  return (
    <footer className="h-[26px] bg-[#0d1117] border-t border-[#1e2532] px-2.5 text-[11px] text-[#8b949e] flex items-center justify-between select-none shrink-0">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setActivityView("explorer")}
          className={`px-2 py-0.5 rounded flex items-center gap-1.5 font-medium transition ${
            workspaceMode === "local"
              ? "bg-[#f2c94c]/15 text-[#f2c94c] border border-[#f2c94c]/30"
              : "bg-[#38bdf8]/15 text-[#38bdf8] border border-[#38bdf8]/30"
          }`}
          title="Workspace Storage Provider"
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

        <span className="text-[#64748b]">
          {saveStatus === "saving" ? "Saving..." : saveStatus === "unsaved" ? "Unsaved*" : "Saved"}
        </span>

        {syncConflicts.length > 0 && (
          <button
            type="button"
            onClick={() => setActivityView("sync")}
            className="inline-flex items-center gap-1 text-[#f2c94c]"
          >
            <AlertTriangle className="w-3 h-3" />
            {syncConflicts.length} conflict
          </button>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setActivityView("settings")}
          className="text-[#e2e8f0] hover:text-[#38bdf8] transition"
          title="View Language & Runtime Registry"
        >
          {langDisplay}
        </button>
        <span className="text-[#334155]">•</span>
        <span>
          Ln {cursorPosition.line}, Col {cursorPosition.column}
        </span>
        <span className="text-[#334155] hidden sm:inline">•</span>
        <span className="hidden sm:inline">Spaces: 2</span>
        <span className="text-[#334155] hidden sm:inline">•</span>
        <span className="hidden sm:inline">UTF-8</span>
      </div>
    </footer>
  );
}
