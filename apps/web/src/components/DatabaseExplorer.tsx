"use client";

import React, { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Database,
  KeyRound,
  Loader2,
  RotateCcw,
  Table2,
  Upload,
} from "lucide-react";
import { type SQLEngineChoice, useIdeStore } from "@/store/useIdeStore";

export function DatabaseExplorer() {
  const {
    sqlEngine,
    setSqlEngine,
    sqlEngineLoading,
    sqlEngineReady,
    datasets,
    selectedDatasetId,
    setDatasetId,
    resetSqlDatabase,
    sqlSchema,
    previewSqlTable,
    importCsvToSql,
  } = useIdeStore();

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [importError, setImportError] = useState<string | null>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const toggleTable = (name: string) => {
    setExpanded((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const tblName = file.name.replace(/\.csv$/i, "");
      await importCsvToSql(tblName, text);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "CSV import failed");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 select-none">
      {/* Header */}
      <div className="h-[35px] px-4 flex items-center justify-between text-[11px] font-normal tracking-wider text-[#bbbbbb] uppercase">
        <span>SQL Explorer</span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            title="Import CSV as Table (PGlite / DuckDB)"
            className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void resetSqlDatabase()}
            title="Reset Database to Clean Seed State"
            className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv"
            onChange={(e) => void handleCsvUpload(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* Engine & Dataset Controls */}
      <div className="px-3 py-2.5 border-y border-[#2b2b2b] space-y-2.5 bg-[#181818]">
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-[#858585] uppercase tracking-wider">
            Database Engine
          </label>
          <select
            value={sqlEngine}
            disabled={sqlEngineLoading}
            onChange={(e) => void setSqlEngine(e.target.value as SQLEngineChoice)}
            className="w-full px-2 py-1 bg-[#2a2a2a] border border-[#3c3c3c] text-[12px] text-[#cccccc] focus:outline-none focus:border-[#0078d4]"
          >
            <option value="pglite">PostgreSQL (PGlite WASM)</option>
            <option value="sqlite">SQLite (Isolated Server)</option>
            <option value="duckdb">DuckDB (WASM Analytics)</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-[#858585] uppercase tracking-wider">
            Dataset
          </label>
          <select
            value={selectedDatasetId}
            disabled={sqlEngineLoading}
            onChange={(e) => void setDatasetId(e.target.value)}
            className="w-full px-2 py-1 bg-[#2a2a2a] border border-[#3c3c3c] text-[12px] text-[#cccccc] focus:outline-none focus:border-[#0078d4]"
          >
            {datasets.map((ds) => (
              <option key={ds.info.id} value={ds.info.id}>
                {ds.info.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#858585] flex items-center gap-1">
            <Database className="w-3 h-3" /> Connection
          </span>
          {sqlEngineLoading ? (
            <span className="inline-flex items-center gap-1 text-[#cca700]">
              <Loader2 className="w-3 h-3 animate-spin" /> Loading...
            </span>
          ) : sqlEngineReady ? (
            <span className="inline-flex items-center gap-1 text-[#89d185]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#89d185]" /> Connected
            </span>
          ) : (
            <span className="text-[#858585]">Disconnected</span>
          )}
        </div>

        {importError && (
          <div className="p-2 bg-[#5a1d1d] border border-[#be1100] text-[11px] text-[#f48771]">
            {importError}
          </div>
        )}
      </div>

      {/* Schema Tree */}
      <div className="flex-1 overflow-y-auto py-1">
        {sqlSchema.length === 0 ? (
          <div className="text-[12px] text-[#858585] text-center py-6 px-3">
            {sqlEngineLoading ? "Loading schema..." : "No tables in session."}
          </div>
        ) : (
          sqlSchema.map((tbl) => {
            const isOpen = expanded[tbl.table_name] ?? true;
            return (
              <div key={tbl.table_name}>
                <div className="h-[24px] px-2 flex items-center justify-between hover:bg-[#2a2d2e]">
                  <button
                    type="button"
                    onClick={() => toggleTable(tbl.table_name)}
                    className="flex items-center gap-1.5 text-[12px] text-[#cccccc] min-w-0"
                  >
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#858585] shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#858585] shrink-0" />
                    )}
                    <Table2 className="w-3.5 h-3.5 text-[#4ec9b0] shrink-0" />
                    <span className="truncate font-mono">{tbl.table_name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void previewSqlTable(tbl.table_name)}
                    title="Preview top 25 rows"
                    className="text-[10px] px-1.5 py-0.5 rounded bg-[#2a2a2a] hover:bg-[#04395e] text-[#cccccc]"
                  >
                    {tbl.row_count}
                  </button>
                </div>

                {isOpen && (
                  <div className="pb-1">
                    {tbl.columns.map((col) => (
                      <div
                        key={col.name}
                        className="h-[20px] pl-7 pr-2 flex items-center justify-between text-[11px] font-mono hover:bg-[#2a2d2e]"
                      >
                        <span className="flex items-center gap-1 text-[#cccccc] truncate">
                          {col.primary_key && <KeyRound className="w-2.5 h-2.5 text-[#cca700] shrink-0" />}
                          {col.name}
                        </span>
                        <span className="text-[10px] text-[#858585] shrink-0 ml-2">{col.type}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
