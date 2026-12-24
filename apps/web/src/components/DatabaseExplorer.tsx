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
    <aside className="w-64 bg-[#0d1117] border-r border-[#1e2532] flex flex-col shrink-0 select-none">
      <div className="h-[42px] px-3.5 flex items-center justify-between text-[13px] font-medium text-[#e2e8f0] border-b border-[#1e2532]">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-[#f2c94c]" />
          <span>SQL Explorer</span>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            title="Import CSV as Table"
            className="p-1.5 rounded-md hover:bg-[#161c28] text-[#94a3b8] hover:text-white"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void resetSqlDatabase()}
            title="Reset Database"
            className="p-1.5 rounded-md hover:bg-[#161c28] text-[#94a3b8] hover:text-white"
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

      <div className="p-3 border-b border-[#1e2532] space-y-2.5">
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wider">
            SQL Engine
          </label>
          <select
            value={sqlEngine}
            disabled={sqlEngineLoading}
            onChange={(e) => void setSqlEngine(e.target.value as SQLEngineChoice)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#141923] border border-[#232b3b] text-[12px] text-[#e2e8f0] focus:outline-none focus:border-[#f2c94c]"
          >
            <option value="pglite">PostgreSQL (PGlite WASM)</option>
            <option value="sqlite">SQLite (Isolated Server)</option>
            <option value="duckdb">DuckDB (WASM Analytics)</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-[#64748b] uppercase tracking-wider">
            Dataset
          </label>
          <select
            value={selectedDatasetId}
            disabled={sqlEngineLoading}
            onChange={(e) => void setDatasetId(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#141923] border border-[#232b3b] text-[12px] text-[#e2e8f0] focus:outline-none focus:border-[#f2c94c]"
          >
            {datasets.map((ds) => (
              <option key={ds.info.id} value={ds.info.id}>
                {ds.info.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#64748b]">Status</span>
          {sqlEngineLoading ? (
            <span className="inline-flex items-center gap-1 text-[#f2c94c]">
              <Loader2 className="w-3 h-3 animate-spin" /> Initializing...
            </span>
          ) : sqlEngineReady ? (
            <span className="inline-flex items-center gap-1 text-[#3fb950]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3fb950]" /> Connected
            </span>
          ) : (
            <span className="text-[#64748b]">Disconnected</span>
          )}
        </div>

        {importError && (
          <div className="p-2 rounded-lg bg-[#3b151a] border border-[#ef4444]/40 text-[11px] text-[#fca5a5]">
            {importError}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sqlSchema.map((tbl) => {
          const isOpen = expanded[tbl.table_name] ?? true;
          return (
            <div key={tbl.table_name} className="rounded-lg bg-[#111620] border border-[#1e2532]">
              <div className="px-2 py-1.5 flex items-center justify-between hover:bg-[#161c28] rounded-lg">
                <button
                  type="button"
                  onClick={() => toggleTable(tbl.table_name)}
                  className="flex items-center gap-1.5 text-[12px] text-[#e2e8f0] min-w-0"
                >
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
                  )}
                  <Table2 className="w-3.5 h-3.5 text-[#60a5fa] shrink-0" />
                  <span className="truncate font-mono">{tbl.table_name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void previewSqlTable(tbl.table_name)}
                  title="Preview rows"
                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#161c28] hover:bg-[#1e2636] text-[#94a3b8]"
                >
                  {tbl.row_count}
                </button>
              </div>
              {isOpen && (
                <div className="px-2 pb-1.5 space-y-0.5 border-t border-[#1e2532]/70 pt-1">
                  {tbl.columns.map((col) => (
                    <div
                      key={col.name}
                      className="pl-4 pr-1 py-0.5 flex items-center justify-between text-[11px] font-mono"
                    >
                      <span className="flex items-center gap-1 text-[#cbd5e1] truncate">
                        {col.primary_key && <KeyRound className="w-2.5 h-2.5 text-[#f2c94c] shrink-0" />}
                        {col.name}
                      </span>
                      <span className="text-[10px] text-[#64748b] ml-2 shrink-0">{col.type}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
