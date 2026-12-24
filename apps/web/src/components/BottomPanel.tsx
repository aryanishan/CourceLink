"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { useIdeStore } from "@/store/useIdeStore";

export function BottomPanel() {
  const {
    activeMode,
    bottomCollapsed,
    setBottomCollapsed,
    bottomPanelHeight,
    setBottomPanelHeight,
    bottomTabCode,
    setBottomTabCode,
    execStatus,
    execRuntimeLabel,
    stdout,
    stderr,
    stdin,
    setStdin,
    htmlPreviewDoc,
    bottomTabSql,
    setBottomTabSql,
    sqlResult,
    queryHistory,
    savedQueries,
    setSqlContent,
    runSqlQuery,
    lastAttempt,
  } = useIdeStore();

  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const dragStartRef = useRef<{ y: number; h: number } | null>(null);

  const sortedRows = useMemo(() => {
    if (!sqlResult?.rows) return [];
    const copy = [...sqlResult.rows];
    if (sortCol !== null) {
      copy.sort((a, b) => {
        const av = a[sortCol];
        const bv = b[sortCol];
        if (av === null && bv === null) return 0;
        if (av === null) return 1;
        if (bv === null) return -1;
        if (typeof av === "number" && typeof bv === "number") {
          return sortAsc ? av - bv : bv - av;
        }
        return sortAsc
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      });
    }
    return copy;
  }, [sqlResult, sortCol, sortAsc]);

  const pagedRows = sortedRows.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));

  const handleResizeMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    dragStartRef.current = { y: e.clientY, h: bottomPanelHeight };
    const onMove = (ev: MouseEvent) => {
      if (!dragStartRef.current) return;
      const delta = dragStartRef.current.y - ev.clientY;
      setBottomPanelHeight(dragStartRef.current.h + delta);
    };
    const onUp = () => {
      dragStartRef.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const exportResultsCsv = () => {
    if (!sqlResult || sqlResult.columns.length === 0) return;
    const header = sqlResult.columns.join(",");
    const lines = sqlResult.rows.map((r) =>
      r.map((cell) => (cell === null ? "" : `"${String(cell).replace(/"/g, '""')}"`)).join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "query_results.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyResultsJson = async () => {
    if (!sqlResult) return;
    const objs = sqlResult.rows.map((r) =>
      Object.fromEntries(sqlResult.columns.map((c, idx) => [c, r[idx]]))
    );
    await navigator.clipboard.writeText(JSON.stringify(objs, null, 2));
  };

  if (bottomCollapsed) {
    return null;
  }

  return (
    <section
      style={{ height: `${bottomPanelHeight}px` }}
      className="border-t border-[#2b2b2b] bg-[#181818] flex flex-col shrink-0 relative"
    >
      {/* Top Resize Sash */}
      <div
        onMouseDown={handleResizeMouseDown}
        className="h-[3px] w-full cursor-ns-resize hover:bg-[#0078d4] transition-colors shrink-0"
        title="Drag to resize panel"
      />

      {/* VS Code Panel Header */}
      <div className="h-[34px] px-4 flex items-center justify-between select-none shrink-0">
        {activeMode === "code" ? (
          <div className="flex items-center gap-5 h-full">
            <PanelTab
              active={bottomTabCode === "output"}
              onClick={() => setBottomTabCode("output")}
              label="OUTPUT"
            />
            <PanelTab
              active={bottomTabCode === "stdin"}
              onClick={() => setBottomTabCode("stdin")}
              label="STDIN"
            />
            <PanelTab
              active={bottomTabCode === "preview"}
              onClick={() => setBottomTabCode("preview")}
              label="WEB PREVIEW"
            />
            {execRuntimeLabel && (
              <span className="text-[11px] text-[#858585] font-mono hidden md:inline truncate max-w-md">
                [{execRuntimeLabel}] {execStatus}
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-5 h-full">
            <PanelTab
              active={bottomTabSql === "results"}
              onClick={() => setBottomTabSql("results")}
              label={`RESULTS${sqlResult ? ` (${sqlResult.row_count})` : ""}`}
            />
            <PanelTab
              active={bottomTabSql === "messages"}
              onClick={() => setBottomTabSql("messages")}
              label="MESSAGES"
            />
            <PanelTab
              active={bottomTabSql === "history"}
              onClick={() => setBottomTabSql("history")}
              label="HISTORY"
            />
            <PanelTab
              active={bottomTabSql === "saved"}
              onClick={() => setBottomTabSql("saved")}
              label={`SAVED (${savedQueries.length})`}
            />
            {lastAttempt && (
              <PanelTab
                active={bottomTabSql === "grader"}
                onClick={() => setBottomTabSql("grader")}
                label={`GRADER: ${lastAttempt.status.toUpperCase()}`}
              />
            )}
          </div>
        )}

        <div className="flex items-center gap-1">
          {activeMode === "sql" && sqlResult && sqlResult.columns.length > 0 && (
            <div className="flex items-center gap-1 mr-2">
              <span className="text-[11px] text-[#858585] mr-1">
                {sqlResult.row_count} rows • {sqlResult.duration_ms}ms
              </span>
              <button
                type="button"
                onClick={() => void copyResultsJson()}
                title="Copy JSON"
                className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={exportResultsCsv}
                title="Export CSV"
                className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {activeMode === "code" && (stdout || stderr) && (
            <button
              type="button"
              onClick={() => useIdeStore.setState({ stdout: "", stderr: "", execStatus: "idle" })}
              title="Clear Output"
              className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              setBottomPanelHeight(bottomPanelHeight > 320 ? 220 : 420)
            }
            title="Maximize / Restore Panel Size"
            className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
          >
            {bottomPanelHeight > 320 ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setBottomCollapsed(true)}
            title="Close Panel (Ctrl+J)"
            className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Panel Body */}
      <div className="flex-1 min-h-0 overflow-auto bg-[#181818] border-t border-[#2b2b2b]">
        {activeMode === "code" ? (
          <>
            {bottomTabCode === "output" && (
              <div className="px-4 py-2.5 font-mono text-[13px] leading-relaxed space-y-1.5">
                {!stdout && !stderr ? (
                  <div className="text-[#858585] text-[12px]">
                    Ready. Press Run or Ctrl+Enter to execute the active file.
                  </div>
                ) : (
                  <>
                    {stdout && <pre className="text-[#cccccc] whitespace-pre-wrap">{stdout}</pre>}
                    {stderr && (
                      <pre className="text-[#f48771] whitespace-pre-wrap">{stderr}</pre>
                    )}
                  </>
                )}
              </div>
            )}

            {bottomTabCode === "stdin" && (
              <div className="p-3 h-full flex flex-col gap-1.5">
                <label className="text-[11px] text-[#858585]">
                  Standard Input (passed to stdin on server worker execution):
                </label>
                <textarea
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  placeholder="Enter stdin lines..."
                  className="flex-1 w-full p-2 bg-[#1f1f1f] border border-[#3c3c3c] font-mono text-[12px] text-[#cccccc] focus:outline-none focus:border-[#0078d4] resize-none"
                />
              </div>
            )}

            {bottomTabCode === "preview" && (
              <div className="h-full w-full bg-white">
                {htmlPreviewDoc ? (
                  <iframe
                    title="Sandboxed Web Preview"
                    sandbox="allow-scripts"
                    srcDoc={htmlPreviewDoc}
                    className="w-full h-full border-0"
                  />
                ) : (
                  <div className="h-full bg-[#181818] text-[#858585] text-[12px] flex items-center justify-center">
                    Open an .html file and click Run to render a sandboxed live preview.
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            {bottomTabSql === "results" && (
              <div className="h-full flex flex-col">
                {!sqlResult || sqlResult.columns.length === 0 ? (
                  <div className="p-4 text-[12px] text-[#858585]">
                    {sqlResult?.error ? (
                      <span className="text-[#f48771] font-mono">{sqlResult.error}</span>
                    ) : (
                      "Execute a SELECT query or click a row-count badge in SQL Explorer."
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex-1 overflow-auto">
                      <table className="w-full text-left border-collapse text-[12px] font-mono">
                        <thead className="sticky top-0 bg-[#252526] border-b border-[#2b2b2b]">
                          <tr>
                            <th className="px-3 py-1.5 text-[#858585] font-normal w-10 border-r border-[#2b2b2b]">
                              #
                            </th>
                            {sqlResult.columns.map((col, idx) => (
                              <th
                                key={col + idx}
                                onClick={() => {
                                  if (sortCol === idx) setSortAsc(!sortAsc);
                                  else {
                                    setSortCol(idx);
                                    setSortAsc(true);
                                  }
                                }}
                                className="px-3 py-1.5 text-[#cccccc] font-semibold border-r border-[#2b2b2b] cursor-pointer hover:bg-[#2a2d2e] select-none"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span>{col}</span>
                                  <ArrowDownUp className="w-3 h-3 text-[#858585]" />
                                </div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {pagedRows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className="border-b border-[#2b2b2b]/60 hover:bg-[#2a2d2e]"
                            >
                              <td className="px-3 py-1 text-[#6e7681] border-r border-[#2b2b2b]/60">
                                {page * pageSize + rIdx + 1}
                              </td>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="px-3 py-1 text-[#cccccc] border-r border-[#2b2b2b]/60 max-w-xs truncate"
                                >
                                  {cell === null ? (
                                    <span className="px-1.5 py-0.5 rounded bg-[#2a2a2a] text-[#858585] italic text-[10px]">
                                      NULL
                                    </span>
                                  ) : (
                                    String(cell)
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {totalPages > 1 && (
                      <div className="px-3 py-1 border-t border-[#2b2b2b] flex items-center justify-between text-[11px] text-[#858585] bg-[#181818]">
                        <span>
                          Page {page + 1} of {totalPages}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={page === 0}
                            onClick={() => setPage((p) => Math.max(0, p - 1))}
                            className="px-2 py-0.5 bg-[#2a2a2a] disabled:opacity-40"
                          >
                            Prev
                          </button>
                          <button
                            type="button"
                            disabled={page + 1 >= totalPages}
                            onClick={() => setPage((p) => p + 1)}
                            className="px-2 py-0.5 bg-[#2a2a2a] disabled:opacity-40"
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {bottomTabSql === "messages" && (
              <div className="p-3 font-mono text-[12px] space-y-1.5">
                {!sqlResult ? (
                  <span className="text-[#858585]">No messages yet.</span>
                ) : (
                  <>
                    {sqlResult.error && (
                      <div className="p-2 bg-[#5a1d1d] border border-[#be1100] text-[#f48771]">
                        {sqlResult.error}
                      </div>
                    )}
                    {sqlResult.messages.map((m, i) => (
                      <div key={i} className="text-[#cccccc]">
                        • {m}
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {bottomTabSql === "history" && (
              <div className="p-2 space-y-1">
                {queryHistory.length === 0 ? (
                  <div className="p-3 text-[12px] text-[#858585]">No queries executed yet.</div>
                ) : (
                  queryHistory.map((h) => (
                    <div
                      key={h.id}
                      onClick={() => setSqlContent(h.sql)}
                      className="px-3 py-1.5 bg-[#1f1f1f] hover:bg-[#2a2d2e] border border-[#2b2b2b] cursor-pointer flex items-center justify-between gap-3"
                    >
                      <code className="text-[12px] font-mono text-[#cccccc] truncate">{h.sql}</code>
                      <span className="text-[11px] text-[#858585] shrink-0">
                        {h.engine} • {h.status} • {h.durationMs}ms
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {bottomTabSql === "saved" && (
              <div className="p-2 space-y-1">
                {savedQueries.map((sq) => (
                  <div
                    key={sq.id}
                    className="px-3 py-1.5 bg-[#1f1f1f] border border-[#2b2b2b] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[#cccccc]">{sq.name}</div>
                      <code className="text-[11px] font-mono text-[#858585] truncate block">
                        {sq.sql}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSqlContent(sq.sql);
                        void runSqlQuery(sq.sql);
                      }}
                      className="px-2.5 py-1 bg-[#0078d4] hover:bg-[#1a8ad4] text-white text-[11px] font-medium shrink-0"
                    >
                      Run
                    </button>
                  </div>
                ))}
              </div>
            )}

            {bottomTabSql === "grader" && lastAttempt && (
              <div className="p-4">
                <div
                  className={`p-3 border flex items-start gap-3 ${
                    lastAttempt.status === "passed"
                      ? "bg-[#1e3a29] border-[#388a34] text-[#89d185]"
                      : "bg-[#5a1d1d] border-[#be1100] text-[#f48771]"
                  }`}
                >
                  {lastAttempt.status === "passed" ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="text-[13px] font-semibold text-white">
                      {lastAttempt.status === "passed"
                        ? `Passed! Score: ${lastAttempt.score}/100`
                        : "Incorrect — review semantic feedback"}
                    </div>
                    <p className="text-[12px]">{lastAttempt.feedback}</p>
                    {lastAttempt.details && lastAttempt.details.length > 0 && (
                      <ul className="text-[11px] font-mono space-y-0.5 pt-1">
                        {lastAttempt.details.map((d, i) => (
                          <li key={i}>• {d}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function PanelTab({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-full text-[11px] tracking-wider uppercase flex items-center border-b transition ${
        active
          ? "text-white border-[#0078d4]"
          : "text-[#858585] border-transparent hover:text-[#cccccc]"
      }`}
    >
      {label}
    </button>
  );
}
