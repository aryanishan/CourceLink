"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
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
    execDurationSec,
    execCompletedOk,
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
    return (
      <div className="h-[34px] border-t border-[#1e2532] bg-[#0d1117] px-4 flex items-center justify-between text-[12px] text-[#8b949e] shrink-0">
        <span>Output</span>
        <button
          type="button"
          onClick={() => setBottomCollapsed(false)}
          className="p-1 rounded hover:bg-[#161c28] text-[#cbd5e1]"
          title="Expand Output"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <section
      style={{ height: `${bottomPanelHeight}px` }}
      className="border-t border-[#1e2532] bg-[#0d1117] flex flex-col shrink-0"
    >
      {/* Top Resize Sash */}
      <div
        onMouseDown={handleResizeMouseDown}
        className="h-[3px] w-full cursor-ns-resize hover:bg-[#f2c94c]/60 transition-colors shrink-0"
        title="Drag to resize"
      />

      {/* Panel Tabs */}
      <div className="h-[36px] px-4 flex items-center justify-between select-none shrink-0">
        {activeMode === "code" ? (
          <div className="flex items-center gap-6 h-full">
            <PanelTab
              active={bottomTabCode === "output"}
              onClick={() => setBottomTabCode("output")}
              label="Output"
            />
            <PanelTab
              active={bottomTabCode === "stdin"}
              onClick={() => setBottomTabCode("stdin")}
              label="Stdin"
            />
            <PanelTab
              active={bottomTabCode === "preview"}
              onClick={() => setBottomTabCode("preview")}
              label="Web Preview"
            />
          </div>
        ) : (
          <div className="flex items-center gap-6 h-full">
            <PanelTab
              active={bottomTabSql === "results"}
              onClick={() => setBottomTabSql("results")}
              label={`Results${sqlResult ? ` (${sqlResult.row_count})` : ""}`}
            />
            <PanelTab
              active={bottomTabSql === "messages"}
              onClick={() => setBottomTabSql("messages")}
              label="Messages"
            />
            <PanelTab
              active={bottomTabSql === "history"}
              onClick={() => setBottomTabSql("history")}
              label="History"
            />
            <PanelTab
              active={bottomTabSql === "saved"}
              onClick={() => setBottomTabSql("saved")}
              label={`Saved (${savedQueries.length})`}
            />
            {lastAttempt && (
              <PanelTab
                active={bottomTabSql === "grader"}
                onClick={() => setBottomTabSql("grader")}
                label={`Grader: ${lastAttempt.status.toUpperCase()}`}
              />
            )}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {activeMode === "sql" && sqlResult && sqlResult.columns.length > 0 && (
            <div className="flex items-center gap-1 mr-1">
              <span className="text-[11px] text-[#64748b] mr-1">
                {sqlResult.row_count} rows • {sqlResult.duration_ms}ms
              </span>
              <button
                type="button"
                onClick={() => void copyResultsJson()}
                title="Copy JSON"
                className="p-1 rounded hover:bg-[#161c28] text-[#94a3b8] hover:text-white"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={exportResultsCsv}
                title="Export CSV"
                className="p-1 rounded hover:bg-[#161c28] text-[#94a3b8] hover:text-white"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setBottomCollapsed(true)}
            title="Collapse Panel"
            className="p-1 rounded hover:bg-[#161c28] text-[#64748b] hover:text-white"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Framed Output Box */}
      <div className="flex-1 min-h-0 px-3 pb-2.5 pt-1 flex flex-col">
        <div className="flex-1 min-h-0 overflow-auto rounded-lg bg-[#0b0e14] border border-[#1e2532]">
          {activeMode === "code" ? (
            <>
              {bottomTabCode === "output" && (
                <div className="p-3 font-mono text-[13px] leading-relaxed space-y-1.5">
                  {!stdout && !stderr && !execCompletedOk ? (
                    <div className="text-[#64748b]">
                      Press <span className="text-[#f2c94c]">Run ▶</span> to execute the active file.
                    </div>
                  ) : (
                    <>
                      {stdout && <pre className="text-[#e2e8f0] whitespace-pre-wrap">{stdout}</pre>}
                      {stderr && <pre className="text-[#f87171] whitespace-pre-wrap">{stderr}</pre>}
                      {execCompletedOk && execDurationSec && (
                        <div className="text-[#3fb950]">
                          Execution completed in {execDurationSec}s ✓
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {bottomTabCode === "stdin" && (
                <div className="p-3 h-full flex flex-col gap-2">
                  <label className="text-[11px] text-[#8b949e]">
                    Standard Input (passed to stdin on server execution):
                  </label>
                  <textarea
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    placeholder="Enter stdin lines..."
                    className="flex-1 w-full p-2.5 rounded-md bg-[#111620] border border-[#1e2532] font-mono text-[12px] text-[#e2e8f0] focus:outline-none focus:border-[#f2c94c] resize-none"
                  />
                </div>
              )}

              {bottomTabCode === "preview" && (
                <div className="h-full w-full bg-white rounded-lg overflow-hidden">
                  {htmlPreviewDoc ? (
                    <iframe
                      title="Sandboxed Web Preview"
                      sandbox="allow-scripts"
                      srcDoc={htmlPreviewDoc}
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <div className="h-full bg-[#0b0e14] text-[#64748b] text-[12px] flex items-center justify-center">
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
                    <div className="p-3 text-[12px] text-[#64748b]">
                      {sqlResult?.error ? (
                        <span className="text-[#f87171] font-mono">{sqlResult.error}</span>
                      ) : (
                        "Run a SELECT query or click a table row badge in SQL Explorer."
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 overflow-auto">
                        <table className="w-full text-left border-collapse text-[12px] font-mono">
                          <thead className="sticky top-0 bg-[#111620] border-b border-[#1e2532]">
                            <tr>
                              <th className="px-3 py-1.5 text-[#64748b] font-normal w-10 border-r border-[#1e2532]">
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
                                  className="px-3 py-1.5 text-[#e2e8f0] font-semibold border-r border-[#1e2532] cursor-pointer hover:bg-[#161c28] select-none"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span>{col}</span>
                                    <ArrowDownUp className="w-3 h-3 text-[#64748b]" />
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {pagedRows.map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className="border-b border-[#1e2532]/60 hover:bg-[#141923]"
                              >
                                <td className="px-3 py-1 text-[#475569] border-r border-[#1e2532]/60">
                                  {page * pageSize + rIdx + 1}
                                </td>
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className="px-3 py-1 text-[#e2e8f0] border-r border-[#1e2532]/60 max-w-xs truncate"
                                  >
                                    {cell === null ? (
                                      <span className="px-1.5 py-0.5 rounded bg-[#161c28] text-[#64748b] italic text-[10px]">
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
                        <div className="px-3 py-1 border-t border-[#1e2532] flex items-center justify-between text-[11px] text-[#64748b] bg-[#0d1117]">
                          <span>
                            Page {page + 1} of {totalPages}
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={page === 0}
                              onClick={() => setPage((p) => Math.max(0, p - 1))}
                              className="px-2 py-0.5 rounded bg-[#161c28] disabled:opacity-40"
                            >
                              Prev
                            </button>
                            <button
                              type="button"
                              disabled={page + 1 >= totalPages}
                              onClick={() => setPage((p) => p + 1)}
                              className="px-2 py-0.5 rounded bg-[#161c28] disabled:opacity-40"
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
                    <span className="text-[#64748b]">No messages yet.</span>
                  ) : (
                    <>
                      {sqlResult.error && (
                        <div className="p-2 rounded bg-[#3b151a] border border-[#ef4444]/40 text-[#fca5a5]">
                          {sqlResult.error}
                        </div>
                      )}
                      {sqlResult.messages.map((m, i) => (
                        <div key={i} className="text-[#cbd5e1]">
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
                    <div className="p-2 text-[12px] text-[#64748b]">No queries executed yet.</div>
                  ) : (
                    queryHistory.map((h) => (
                      <div
                        key={h.id}
                        onClick={() => setSqlContent(h.sql)}
                        className="px-3 py-1.5 rounded-md bg-[#111620] hover:bg-[#161c28] border border-[#1e2532] cursor-pointer flex items-center justify-between gap-3"
                      >
                        <code className="text-[12px] font-mono text-[#e2e8f0] truncate">{h.sql}</code>
                        <span className="text-[11px] text-[#64748b] shrink-0">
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
                      className="px-3 py-1.5 rounded-md bg-[#111620] border border-[#1e2532] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-[#e2e8f0]">{sq.name}</div>
                        <code className="text-[11px] font-mono text-[#64748b] truncate block">
                          {sq.sql}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSqlContent(sq.sql);
                          void runSqlQuery(sq.sql);
                        }}
                        className="px-2.5 py-1 rounded bg-[#f2c94c] text-[#0b0e14] text-[11px] font-semibold shrink-0"
                      >
                        Run
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {bottomTabSql === "grader" && lastAttempt && (
                <div className="p-3">
                  <div
                    className={`p-3 rounded-lg border flex items-start gap-3 ${
                      lastAttempt.status === "passed"
                        ? "bg-[#132a1c] border-[#238636] text-[#86efac]"
                        : "bg-[#3b151a] border-[#ef4444]/40 text-[#fca5a5]"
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
      className={`h-full text-[13px] flex items-center border-b-2 transition ${
        active
          ? "text-white font-medium border-[#f2c94c]"
          : "text-[#8b949e] border-transparent hover:text-[#e2e8f0]"
      }`}
    >
      {label}
    </button>
  );
}
