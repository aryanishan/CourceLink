"use client";

import React, { useRef, useState } from "react";
import { ChevronDown, ChevronRight, KeyRound, RotateCcw, Table2, Upload } from "lucide-react";
import { useIdeStore } from "@/store/useIdeStore";

export function DatabaseExplorer() {
  const {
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

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      await importCsvToSql(file.name.replace(/\.csv$/i, ""), text);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "CSV import failed");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 select-none bg-[#1F2435]">
      <div className="h-[40px] px-3.5 flex items-center justify-between border-b border-[#343B55]">
        <span className="text-[13px] font-semibold text-[#E9EBF4]">Database Schema</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => csvInputRef.current?.click()}
            title="Import CSV"
            className="p-1 rounded-[6px] hover:bg-[#272D42] text-[#9BA3C0] hover:text-[#E9EBF4]"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void resetSqlDatabase()}
            title="Reset DB"
            className="p-1 rounded-[6px] hover:bg-[#272D42] text-[#9BA3C0] hover:text-[#E9EBF4]"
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

      <div className="p-3 border-b border-[#343B55] space-y-2">
        <select
          value={selectedDatasetId}
          disabled={sqlEngineLoading}
          onChange={(e) => void setDatasetId(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-[6px] bg-[#171B28] border border-[#343B55] text-[12px] text-[#E9EBF4] focus:outline-none focus:border-[#F2B441]"
        >
          {datasets.map((ds) => (
            <option key={ds.info.id} value={ds.info.id}>
              {ds.info.name}
            </option>
          ))}
        </select>

        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#9BA3C0]">Session</span>
          <span style={{ color: sqlEngineLoading ? "#F2B441" : sqlEngineReady ? "#72D690" : "#9BA3C0" }}>
            {sqlEngineLoading ? "Connecting..." : sqlEngineReady ? "Connected" : "Idle"}
          </span>
        </div>

        {importError && (
          <div className="p-2 rounded-[6px] bg-[#171B28] border border-[#FF7A8A] text-[11px] text-[#FF7A8A]">
            {importError}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {sqlSchema.map((tbl) => {
          const isOpen = expanded[tbl.table_name] ?? true;
          return (
            <div key={tbl.table_name} className="rounded-[6px] bg-[#171B28] border border-[#343B55]">
              <div className="px-2 py-1.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setExpanded((p) => ({ ...p, [tbl.table_name]: !isOpen }))}
                  className="flex items-center gap-1.5 text-[12px] font-mono text-[#E9EBF4] min-w-0"
                >
                  {isOpen ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#9BA3C0] shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#9BA3C0] shrink-0" />
                  )}
                  <Table2 className="w-3.5 h-3.5 text-[#4FD1B8] shrink-0" />
                  <span className="truncate">{tbl.table_name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void previewSqlTable(tbl.table_name)}
                  className="px-1.5 py-0.5 rounded bg-[#272D42] text-[10px] font-mono text-[#9BA3C0] hover:text-[#E9EBF4]"
                >
                  {tbl.row_count}
                </button>
              </div>
              {isOpen && (
                <div className="px-2 pb-1.5 pt-1 border-t border-[#343B55] space-y-0.5">
                  {tbl.columns.map((c) => (
                    <div key={c.name} className="pl-4 flex items-center justify-between text-[11px] font-mono">
                      <span className="flex items-center gap-1 text-[#E9EBF4] truncate">
                        {c.primary_key && <KeyRound className="w-2.5 h-2.5 text-[#F2B441] shrink-0" />}
                        {c.name}
                      </span>
                      <span className="text-[10px] text-[#9BA3C0] ml-2 shrink-0">{c.type}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
