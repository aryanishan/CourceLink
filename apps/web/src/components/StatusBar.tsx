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

  const langColor =
    activeMode === "sql"
      ? "#4FD1B8"
      : activeFilePath
      ? getExtColor(activeFilePath)
      : "#8b949e";

  const workerLabel =
    activeMode === "sql"
      ? sqlEngine === "sqlite"
        ? "Isolated SQLite session"
        : "In-browser WASM engine"
      : detected?.language.preferred_engine === "browser_worker"
      ? "Browser Web Worker"
      : detected?.language.preferred_engine === "browser_preview"
      ? "Sandboxed HTML preview"
      : "Isolated server worker";

  return (
    <footer className="h-[26px] bg-[#181c24] border-t border-[#232834] px-3.5 text-[11px] font-mono text-[#8b949e] flex items-center justify-between select-none shrink-0">
      <div className="flex items-center gap-4">
        <span>
          Ln {cursorPosition.line}, Col {cursorPosition.column}
        </span>
        <span className="hidden sm:inline">Spaces: 4</span>
        <span className="hidden sm:inline">UTF-8</span>
      </div>

      <div className="flex items-center gap-4">
        <span className="hidden sm:inline">{workerLabel}</span>
        <span className="font-semibold" style={{ color: langColor }}>
          {langDisplay}
        </span>
      </div>
    </footer>
  );
}
