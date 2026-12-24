"use client";

import React from "react";
import { Cloud, HardDrive } from "lucide-react";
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
    cursorPosition,
    sqlEngine,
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
        ? "PostgreSQL"
        : sqlEngine === "duckdb"
        ? "DuckDB"
        : "SQLite"
      : detected?.language.display_name || "Plain Text";

  return (
    <footer className="h-[28px] bg-[#0d1117] border-t border-[#1e2532] px-4 text-[11px] text-[#8b949e] flex items-center justify-between select-none shrink-0">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5">
          {workspaceMode === "local" ? (
            <>
              <HardDrive className="w-3 h-3 text-[#f2c94c]" />
              <span>Local: {localFolderName || "Folder"}</span>
            </>
          ) : (
            <>
              <Cloud className="w-3 h-3 text-[#60a5fa]" />
              <span>Cloud: {activeProject?.name || "MyProject"}</span>
            </>
          )}
        </span>
        <span className="text-[#334155]">•</span>
        <span>{saveStatus === "saving" ? "Saving..." : saveStatus === "unsaved" ? "Unsaved" : "Saved"}</span>
      </div>

      <div className="flex items-center gap-2.5">
        <span className="text-[#cbd5e1]">{langDisplay}</span>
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
