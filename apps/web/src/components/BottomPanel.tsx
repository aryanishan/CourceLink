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
    activeFilePath,
    bottomCollapsed,
    setBottomCollapsed,
    bottomPanelHeight,
    setBottomPanelHeight,
    bottomTabCode,
    setBottomTabCode,
    execStatus,
    execDurationSec,
    execCompletedOk,
    stdout,
    stderr,
    stdin,
    setStdin,
    htmlPreviewDoc,
    breakpoints,
    debugSteps,
    debugSummary,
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

  const clearOutput = () => {
    useIdeStore.setState({
      stdout: "",
      stderr: "",
      execDurationSec: null,
      execCompletedOk: false,
      execStatus: "idle",
      debugSteps: [],
      debugSummary: null,
    });
  };

  if (bottomCollapsed) {
    return (
      <div className="h-[32px] border-t border-[#343B55] bg-[#1F2435] px-4 flex items-center justify-between text-[12px] text-[#9BA3C0] shrink-0">
        <span>Output (collapsed until run)</span>
        <button
          type="button"
          onClick={() => setBottomCollapsed(false)}
          className="p-1 rounded hover:bg-[#272D42] text-[#E9EBF4]"
          title="Expand Output"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  const activeBps = activeFilePath ? breakpoints[activeFilePath] || [] : [];

  return (
    <section
      style={{ height: `${bottomPanelHeight}px` }}
      className="border-t border-[#343B55] bg-[#1F2435] flex flex-col shrink-0 max-md:fixed max-md:bottom-[26px] max-md:left-0 max-md:right-0 max-md:z-30 max-md:rounded-t-[10px]"
    >
      {/* Top Resize Sash */}
      <div
        onMouseDown={handleResizeMouseDown}
        className="h-[3px] w-full cursor-ns-resize hover:bg-[#F2B441] transition-colors shrink-0"
        title="Drag to resize"
      />

      {/* Panel Tabs Header */}
      <div className="h-[36px] px-4 border-b border-[#343B55] flex items-center justify-between select-none shrink-0">
        {activeMode === "code" ? (
          <div className="flex items-center gap-5 h-full overflow-x-auto">
            <PanelTab
              active={bottomTabCode === "output"}
              onClick={() => setBottomTabCode("output")}
              label="Output"
            />
            <PanelTab
              active={bottomTabCode === "stdin"}
              onClick={() => setBottomTabCode("stdin")}
              label="Input (stdin)"
            />
            <PanelTab
              active={bottomTabCode === "errors"}
              onClick={() => setBottomTabCode("errors")}
              label={`Errors${stderr ? " (1)" : ""}`}
            />
            <PanelTab
              active={bottomTabCode === "debug"}
              onClick={() => setBottomTabCode("debug")}
              label={`Debug${debugSteps.length ? ` (${debugSteps.length})` : ""}`}
            />
            {htmlPreviewDoc && (
              <PanelTab
                active={bottomTabCode === "preview"}
                onClick={() => setBottomTabCode("preview")}
                label="Preview"
              />
            )}
          </div>
        ) : (
          <div className="flex items-center gap-5 h-full overflow-x-auto">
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

        <div className="flex items-center gap-3 shrink-0">
          {activeMode === "code" ? (
            <>
              {execStatus !== "idle" && (
                <span
                  className="text-[12px] font-medium hidden sm:inline"
                  style={{ color: execCompletedOk ? "#72D690" : stderr ? "#FF7A8A" : "#9BA3C0" }}
                >
                  {execCompletedOk ? "Finished, exit code 0" : execStatus}
                </span>
              )}
              {execDurationSec && (
                <span className="font-mono text-[12px] text-[#9BA3C0] hidden sm:inline">
                  {execDurationSec} s
                </span>
              )}
              <button
                type="button"
                onClick={clearOutput}
                className="text-[12px] text-[#9BA3C0] hover:text-[#E9EBF4]"
              >
                Clear
              </button>
            </>
          ) : (
            sqlResult &&
            sqlResult.columns.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] text-[#9BA3C0]">
                  {sqlResult.row_count} rows • {sqlResult.duration_ms}ms
                </span>
                <button
                  type="button"
                  onClick={() => void copyResultsJson()}
                  title="Copy JSON"
                  className="p-1 rounded hover:bg-[#272D42] text-[#9BA3C0] hover:text-[#E9EBF4]"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={exportResultsCsv}
                  title="Export CSV"
                  className="p-1 rounded hover:bg-[#272D42] text-[#9BA3C0] hover:text-[#E9EBF4]"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            )
          )}
          <button
            type="button"
            onClick={() => setBottomCollapsed(true)}
            title="Collapse panel"
            className="p-1 rounded hover:bg-[#272D42] text-[#9BA3C0] hover:text-[#E9EBF4]"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Panel Content */}
      <div className="flex-1 min-h-0 overflow-auto bg-[#171B28]">
        {activeMode === "code" ? (
          <>
            {bottomTabCode === "output" && (
              <div className="p-3.5 font-mono text-[13px] leading-[20px] space-y-1">
                {activeFilePath && (
                  <div className="text-[#9BA3C0]">$ run {activeFilePath}</div>
                )}
                {!stdout && !stderr && !execCompletedOk ? (
                  <div className="text-[#9BA3C0]">Running or waiting for output...</div>
                ) : (
                  <>
                    {stdout && <pre className="text-[#E9EBF4] whitespace-pre-wrap">{stdout}</pre>}
                    {stderr && <pre className="text-[#FF7A8A] whitespace-pre-wrap">{stderr}</pre>}
                  </>
                )}
              </div>
            )}

            {bottomTabCode === "stdin" && (
              <div className="p-3.5 h-full flex flex-col gap-2">
                <label className="text-[12px] text-[#9BA3C0]">
                  Standard input passed to the program on Run / Debug:
                </label>
                <textarea
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  placeholder="Enter stdin lines..."
                  className="flex-1 w-full p-2.5 rounded-[6px] bg-[#1F2435] border border-[#343B55] font-mono text-[13px] text-[#E9EBF4] focus:outline-none focus:border-[#F2B441] resize-none"
                />
              </div>
            )}

            {bottomTabCode === "errors" && (
              <div className="p-3.5 font-mono text-[13px]">
                {stderr ? (
                  <pre className="text-[#FF7A8A] whitespace-pre-wrap">{stderr}</pre>
                ) : (
                  <div className="text-[#72D690]">No errors reported.</div>
                )}
              </div>
            )}

            {bottomTabCode === "debug" && (
              <div className="p-3.5 space-y-3 text-[12px]">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#343B55]">
                  <span className="text-[#E9EBF4]">
                    {debugSummary || "Click Debug in the top bar to attach trace & inspect variables."}
                  </span>
                  <span className="font-mono text-[#9BA3C0]">
                    Breakpoints: {activeBps.length ? activeBps.join(", ") : "All lines"}
                  </span>
                </div>

                {debugSteps.length > 0 && (
                  <table className="w-full text-left border-collapse font-mono text-[12px]">
                    <thead className="bg-[#1F2435] border-b border-[#343B55] text-[#9BA3C0]">
                      <tr>
                        <th className="px-2.5 py-1.5">Line</th>
                        <th className="px-2.5 py-1.5">Scope</th>
                        <th className="px-2.5 py-1.5">Local Variables</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#343B55]/60">
                      {debugSteps.map((st, idx) => (
                        <tr key={idx} className={st.hit_breakpoint ? "bg-[#F2B441]/10" : ""}>
                          <td className="px-2.5 py-1.5 text-[#F2B441]">
                            {st.hit_breakpoint ? `● ${st.line}` : st.line}
                          </td>
                          <td className="px-2.5 py-1.5 text-[#6FA8FF]">{st.function}</td>
                          <td className="px-2.5 py-1.5 text-[#E9EBF4]">
                            {Object.keys(st.locals).length === 0
                              ? "—"
                              : Object.entries(st.locals)
                                  .map(([k, v]) => `${k}=${v}`)
                                  .join(", ")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {bottomTabCode === "preview" && (
              <div className="h-full w-full bg-white">
                {htmlPreviewDoc && (
                  <iframe
                    title="Sandboxed Web Preview"
                    sandbox="allow-scripts"
                    srcDoc={htmlPreviewDoc}
                    className="w-full h-full border-0"
                  />
                )}
              </div>
            )}
          </>
        ) : (
          <>
            {bottomTabSql === "results" && (
              <div className="h-full flex flex-col">
                {!sqlResult || sqlResult.columns.length === 0 ? (
                  <div className="p-4 text-[13px] text-[#9BA3C0]">
                    {sqlResult?.error ? (
                      <span className="text-[#FF7A8A] font-mono">{sqlResult.error}</span>
                    ) : (
                      "Run a SELECT query or click a table row badge in Database Schema."
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex-1 overflow-auto">
                      <table className="w-full text-left border-collapse text-[12px] font-mono">
                        <thead className="sticky top-0 bg-[#1F2435] border-b border-[#343B55]">
                          <tr>
                            <th className="px-3 py-1.5 text-[#9BA3C0] font-normal w-10 border-r border-[#343B55]">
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
                                className="px-3 py-1.5 text-[#E9EBF4] font-semibold border-r border-[#343B55] cursor-pointer hover:bg-[#272D42] select-none"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span>{col}</span>
                                  <ArrowDownUp className="w-3 h-3 text-[#9BA3C0]" />
                                </div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {pagedRows.map((row, rIdx) => (
                            <tr key={rIdx} className="border-b border-[#343B55]/60 hover:bg-[#1F2435]">
                              <td className="px-3 py-1 text-[#9BA3C0] border-r border-[#343B55]/60">
                                {page * pageSize + rIdx + 1}
                              </td>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="px-3 py-1 text-[#E9EBF4] border-r border-[#343B55]/60 max-w-xs truncate"
                                >
                                  {cell === null ? (
                                    <span className="px-1.5 py-0.5 rounded bg-[#272D42] text-[#9BA3C0] italic text-[10px]">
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
                      <div className="px-3 py-1 border-t border-[#343B55] flex items-center justify-between text-[11px] text-[#9BA3C0] bg-[#1F2435]">
                        <span>
                          Page {page + 1} of {totalPages}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={page === 0}
                            onClick={() => setPage((p) => Math.max(0, p - 1))}
                            className="px-2 py-0.5 rounded bg-[#272D42] disabled:opacity-40"
                          >
                            Prev
                          </button>
                          <button
                            type="button"
                            disabled={page + 1 >= totalPages}
                            onClick={() => setPage((p) => p + 1)}
                            className="px-2 py-0.5 rounded bg-[#272D42] disabled:opacity-40"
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
              <div className="p-3.5 font-mono text-[12px] space-y-1.5">
                {!sqlResult ? (
                  <span className="text-[#9BA3C0]">No messages yet.</span>
                ) : (
                  <>
                    {sqlResult.error && (
                      <div className="p-2 rounded bg-[#1F2435] border border-[#FF7A8A] text-[#FF7A8A]">
                        {sqlResult.error}
                      </div>
                    )}
                    {sqlResult.messages.map((m, i) => (
                      <div key={i} className="text-[#E9EBF4]">
                        • {m}
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {bottomTabSql === "history" && (
              <div className="p-2.5 space-y-1.5">
                {queryHistory.length === 0 ? (
                  <div className="p-2 text-[12px] text-[#9BA3C0]">No queries executed yet.</div>
                ) : (
                  queryHistory.map((h) => (
                    <div
                      key={h.id}
                      onClick={() => setSqlContent(h.sql)}
                      className="px-3 py-1.5 rounded-[6px] bg-[#1F2435] hover:bg-[#272D42] border border-[#343B55] cursor-pointer flex items-center justify-between gap-3"
                    >
                      <code className="text-[12px] font-mono text-[#E9EBF4] truncate">{h.sql}</code>
                      <span className="font-mono text-[11px] text-[#9BA3C0] shrink-0">
                        {h.engine} • {h.status} • {h.durationMs}ms
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}

            {bottomTabSql === "saved" && (
              <div className="p-2.5 space-y-1.5">
                {savedQueries.map((sq) => (
                  <div
                    key={sq.id}
                    className="px-3 py-1.5 rounded-[6px] bg-[#1F2435] border border-[#343B55] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[#E9EBF4]">{sq.name}</div>
                      <code className="text-[11px] font-mono text-[#9BA3C0] truncate block">
                        {sq.sql}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSqlContent(sq.sql);
                        void runSqlQuery(sq.sql);
                      }}
                      className="px-2.5 py-1 rounded-[6px] bg-[#F2B441] text-[#171B28] text-[11px] font-semibold shrink-0"
                    >
                      Run
                    </button>
                  </div>
                ))}
              </div>
            )}

            {bottomTabSql === "grader" && lastAttempt && (
              <div className="p-3.5">
                <div
                  className="p-3 rounded-[10px] border bg-[#1F2435] flex items-start gap-3"
                  style={{
                    borderColor: lastAttempt.status === "passed" ? "#72D690" : "#FF7A8A",
                    color: lastAttempt.status === "passed" ? "#72D690" : "#FF7A8A",
                  }}
                >
                  {lastAttempt.status === "passed" ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="text-[13px] font-semibold text-[#E9EBF4]">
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
      className={`h-full text-[12.5px] font-medium flex items-center border-b-2 transition whitespace-nowrap ${
        active
          ? "text-[#E9EBF4] border-[#F2B441]"
          : "text-[#9BA3C0] border-transparent hover:text-[#E9EBF4]"
      }`}
    >
      {label}
    </button>
  );
}
