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
    <aside className="w-72 bg-[#0d1320] border-r border-slate-800 flex flex-col shrink-0 select-none">
      {/* Header + Controls */}
      <div className="p-3 border-b border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            Database Explorer
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              title="Import CSV as Table (PGlite / DuckDB)"
              className="p-1 rounded hover:bg-slate-800 text-slate-300"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void resetSqlDatabase()}
              title="Reset Database to Clean Seed State"
              className="p-1 rounded hover:bg-slate-800 text-slate-300"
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

        {/* Engine Selector (Section 6.1 & 6.2) */}
        <div className="space-y-1">
          <label className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
            SQL Engine
          </label>
          <select
            value={sqlEngine}
            disabled={sqlEngineLoading}
            onChange={(e) => void setSqlEngine(e.target.value as SQLEngineChoice)}
            className="w-full px-2.5 py-1.5 rounded-md bg-[#161f30] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
          >
            <option value="pglite">PostgreSQL (PGlite WASM)</option>
            <option value="sqlite">SQLite (Isolated Server Session)</option>
            <option value="duckdb">DuckDB (WASM Analytics)</option>
          </select>
        </div>

        {/* Curated Dataset Selector */}
        <div className="space-y-1">
          <label className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
            Curated Dataset
          </label>
          <select
            value={selectedDatasetId}
            disabled={sqlEngineLoading}
            onChange={(e) => void setDatasetId(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-md bg-[#161f30] border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
          >
            {datasets.map((ds) => (
              <option key={ds.info.id} value={ds.info.id}>
                {ds.info.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-400">Session status</span>
          {sqlEngineLoading ? (
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Loader2 className="w-3 h-3 animate-spin" /> Initializing...
            </span>
          ) : sqlEngineReady ? (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Connected
            </span>
          ) : (
            <span className="text-slate-500">Disconnected</span>
          )}
        </div>

        {importError && (
          <div className="p-2 rounded bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300">
            {importError}
          </div>
        )}
      </div>

      {/* Schema Tree */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sqlSchema.length === 0 ? (
          <div className="text-xs text-slate-500 text-center py-6">
            {sqlEngineLoading ? "Loading schema..." : "No tables in session yet."}
          </div>
        ) : (
          sqlSchema.map((tbl) => {
            const isOpen = expanded[tbl.table_name] ?? true;
            return (
              <div key={tbl.table_name} className="rounded-lg border border-slate-800/80 bg-[#111827]/60">
                <div className="flex items-center justify-between px-2 py-1.5 hover:bg-slate-800/50 rounded-t-lg">
                  <button
                    type="button"
                    onClick={() => toggleTable(tbl.table_name)}
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-200 min-w-0"
                  >
                    {isOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <Table2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate font-mono">{tbl.table_name}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void previewSqlTable(tbl.table_name)}
                    title="Preview top 25 rows"
                    className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-emerald-500/20 hover:text-emerald-300 text-slate-400"
                  >
                    {tbl.row_count} rows
                  </button>
                </div>

                {isOpen && (
                  <div className="px-2 pb-1.5 pt-0.5 space-y-0.5 border-t border-slate-800/50">
                    {tbl.columns.map((col) => (
                      <div
                        key={col.name}
                        className="flex items-center justify-between pl-4 pr-1 py-0.5 text-[11px] font-mono"
                      >
                        <span className="flex items-center gap-1 text-slate-300 truncate">
                          {col.primary_key && <KeyRound className="w-2.5 h-2.5 text-amber-400 shrink-0" />}
                          {col.name}
                        </span>
                        <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                          {col.type}
                          {col.nullable ? "" : " NOT NULL"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
