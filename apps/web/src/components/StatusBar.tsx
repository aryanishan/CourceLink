"use client";

import React from "react";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { getExtColor } from "@/lib/mockData";
import { useIdeStore } from "@/store/useIdeStore";

export function StatusBar() {
  const {
    activeMode,
    files,
    activeFilePath,
    cursorPosition,
    sqlEngine,
    statusBarVisible,
    debugPaused,
    debugActiveLine,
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

  return (
    <footer
      className={`h-[26px] border-t border-[#232834] px-3.5 text-[11px] font-mono flex items-center justify-between select-none shrink-0 ${
        debugPaused ? "bg-[#3d2b0d] text-[#F2B441]" : "bg-[#181c24] text-[#8b949e]"
      }`}
    >
      <div className="flex items-center gap-4">
        <span>
          Ln {cursorPosition.line}, Col {cursorPosition.column}
        </span>
        <span className="hidden sm:inline">Spaces: 4</span>
        <span className="hidden sm:inline">UTF-8</span>
      </div>

      <div className="flex items-center gap-4">
        <span className="hidden sm:inline">{workerLabel}</span>
        <span className="font-semibold" style={{ color: debugPaused ? "#F2B441" : langColor }}>
          {langDisplay}
        </span>
      </div>
    </footer>
  );
}
