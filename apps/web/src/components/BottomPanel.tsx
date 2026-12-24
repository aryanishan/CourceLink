"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDownUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Globe,
  History,
  Terminal,
  XCircle,
} from "lucide-react";
import { useIdeStore } from "@/store/useIdeStore";

export function BottomPanel() {
  const {
    activeMode,
    bottomCollapsed,
    setBottomCollapsed,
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

  return (
    <section
      className={`border-t border-slate-800 bg-[#0d1320] flex flex-col shrink-0 transition-all ${
        bottomCollapsed ? "h-9" : "h-72"
      }`}
    >
      {/* Panel Header Tabs */}
      <div className="h-9 px-3 border-b border-slate-800 flex items-center justify-between select-none shrink-0">
        {activeMode === "code" ? (
          <div className="flex items-center gap-1">
            <TabBtn
              active={bottomTabCode === "output" && !bottomCollapsed}
              onClick={() => setBottomTabCode("output")}
              icon={<Terminal className="w-3.5 h-3.5" />}
              label="Output"
            />
            <TabBtn
              active={bottomTabCode === "stdin" && !bottomCollapsed}
              onClick={() => setBottomTabCode("stdin")}
              label="Stdin"
            />
            <TabBtn
              active={bottomTabCode === "preview" && !bottomCollapsed}
              onClick={() => setBottomTabCode("preview")}
              icon={<Globe className="w-3.5 h-3.5" />}
              label="Web Preview"
            />
            {execRuntimeLabel && (
              <span className="ml-3 text-[11px] text-slate-400 font-mono hidden md:inline">
                {execRuntimeLabel} • <span className="text-sky-300">{execStatus}</span>
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <TabBtn
              active={bottomTabSql === "results" && !bottomCollapsed}
              onClick={() => setBottomTabSql("results")}
              label={`Results${sqlResult ? ` (${sqlResult.row_count})` : ""}`}
            />
            <TabBtn
              active={bottomTabSql === "messages" && !bottomCollapsed}
              onClick={() => setBottomTabSql("messages")}
              label="Messages"
            />
            <TabBtn
              active={bottomTabSql === "history" && !bottomCollapsed}
              onClick={() => setBottomTabSql("history")}
              icon={<History className="w-3.5 h-3.5" />}
              label="History"
            />
            <TabBtn
              active={bottomTabSql === "saved" && !bottomCollapsed}
              onClick={() => setBottomTabSql("saved")}
              label={`Saved (${savedQueries.length})`}
            />
            {lastAttempt && (
              <TabBtn
                active={bottomTabSql === "grader" && !bottomCollapsed}
                onClick={() => setBottomTabSql("grader")}
                label={`Grader: ${lastAttempt.status.toUpperCase()}`}
              />
            )}
          </div>
        )}

        <div className="flex items-center gap-2">
          {activeMode === "sql" && sqlResult && sqlResult.columns.length > 0 && !bottomCollapsed && (
            <div className="flex items-center gap-1.5 mr-2">
              <span className="text-[11px] text-slate-400">
                {sqlResult.row_count} rows • {sqlResult.duration_ms}ms
              </span>
              <button
                type="button"
                onClick={() => void copyResultsJson()}
                title="Copy JSON"
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={exportResultsCsv}
                title="Export CSV"
                className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setBottomCollapsed(!bottomCollapsed)}
            className="p-1 rounded hover:bg-slate-800 text-slate-400"
            title={bottomCollapsed ? "Expand panel" : "Collapse panel"}
          >
            {bottomCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Panel Body */}
      {!bottomCollapsed && (
        <div className="flex-1 min-h-0 overflow-auto bg-[#0b0f17]">
          {activeMode === "code" ? (
            <>
              {bottomTabCode === "output" && (
                <div className="p-3 font-mono text-xs space-y-2">
                  {!stdout && !stderr ? (
                    <div className="text-slate-500">
                      Press <strong>Run</strong> (or <code>Ctrl+Enter</code>) to execute the active file.
                    </div>
                  ) : (
                    <>
                      {stdout && <pre className="text-emerald-300 whitespace-pre-wrap">{stdout}</pre>}
                      {stderr && (
                        <pre className="text-rose-300 whitespace-pre-wrap bg-rose-500/5 p-2 rounded border border-rose-500/20">
                          {stderr}
                        </pre>
                      )}
                    </>
                  )}
                </div>
              )}

              {bottomTabCode === "stdin" && (
                <div className="p-3 h-full flex flex-col gap-2">
                  <label className="text-xs text-slate-400">
                    Standard Input (passed to <code>stdin</code> on next server worker execution):
                  </label>
                  <textarea
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    placeholder="Enter input lines..."
                    className="flex-1 w-full p-2.5 rounded-lg bg-[#111827] border border-slate-800 font-mono text-xs text-slate-200 focus:outline-none focus:border-sky-500 resize-none"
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
                    <div className="h-full bg-[#0b0f17] text-slate-500 text-xs flex items-center justify-center">
                      Open an <code>.html</code> file and click Run to render a sandboxed live preview.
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
                    <div className="p-4 text-xs text-slate-500">
                      {sqlResult?.error ? (
                        <span className="text-rose-400 font-mono">{sqlResult.error}</span>
                      ) : (
                        "Run a SELECT query or click a table row badge in Database Explorer to inspect results."
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 overflow-auto">
                        <table className="w-full text-left border-collapse text-xs font-mono">
                          <thead className="sticky top-0 bg-[#111827] border-b border-slate-800">
                            <tr>
                              <th className="px-3 py-1.5 text-slate-500 font-normal w-10 border-r border-slate-800">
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
                                  className="px-3 py-1.5 text-slate-200 font-semibold border-r border-slate-800 cursor-pointer hover:bg-slate-800/70 select-none"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span>{col}</span>
                                    <ArrowDownUp className="w-3 h-3 text-slate-500" />
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {pagedRows.map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className="border-b border-slate-800/50 hover:bg-slate-800/30"
                              >
                                <td className="px-3 py-1 text-slate-600 border-r border-slate-800/60">
                                  {page * pageSize + rIdx + 1}
                                </td>
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className="px-3 py-1 text-slate-200 border-r border-slate-800/60 max-w-xs truncate"
                                  >
                                    {cell === null ? (
                                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 italic text-[10px]">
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
                        <div className="px-3 py-1 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 bg-[#0f1522]">
                          <span>
                            Page {page + 1} of {totalPages}
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={page === 0}
                              onClick={() => setPage((p) => Math.max(0, p - 1))}
                              className="px-2 py-0.5 rounded bg-slate-800 disabled:opacity-40"
                            >
                              Prev
                            </button>
                            <button
                              type="button"
                              disabled={page + 1 >= totalPages}
                              onClick={() => setPage((p) => p + 1)}
                              className="px-2 py-0.5 rounded bg-slate-800 disabled:opacity-40"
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
                <div className="p-3 font-mono text-xs space-y-1.5">
                  {!sqlResult ? (
                    <span className="text-slate-500">No messages yet.</span>
                  ) : (
                    <>
                      {sqlResult.error && (
                        <div className="p-2.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-300">
                          {sqlResult.error}
                        </div>
                      )}
                      {sqlResult.messages.map((m, i) => (
                        <div key={i} className="text-slate-300">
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
                    <div className="p-3 text-xs text-slate-500">No executed queries in this session yet.</div>
                  ) : (
                    queryHistory.map((h) => (
                      <div
                        key={h.id}
                        onClick={() => setSqlContent(h.sql)}
                        className="p-2 rounded-lg bg-[#111827] hover:bg-slate-800/80 border border-slate-800 cursor-pointer flex items-center justify-between gap-3"
                      >
                        <code className="text-xs font-mono text-slate-200 truncate">{h.sql}</code>
                        <span className="text-[10px] text-slate-400 shrink-0">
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
                      className="p-2 rounded-lg bg-[#111827] border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-200">{sq.name}</div>
                        <code className="text-[11px] font-mono text-slate-400 truncate block">{sq.sql}</code>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSqlContent(sq.sql);
                          void runSqlQuery(sq.sql);
                        }}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 text-xs font-medium shrink-0"
                      >
                        Load & Run
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {bottomTabSql === "grader" && lastAttempt && (
                <div className="p-4 space-y-3">
                  <div
                    className={`p-3 rounded-xl border flex items-start gap-3 ${
                      lastAttempt.status === "passed"
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                        : "bg-rose-500/10 border-rose-500/30 text-rose-200"
                    }`}
                  >
                    {lastAttempt.status === "passed" ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <div className="text-sm font-semibold">
                        {lastAttempt.status === "passed"
                          ? `Passed! Score: ${lastAttempt.score}/100`
                          : "Not quite right — check the semantic feedback"}
                      </div>
                      <p className="text-xs opacity-90">{lastAttempt.feedback}</p>
                      {lastAttempt.details && lastAttempt.details.length > 0 && (
                        <ul className="text-xs font-mono space-y-0.5 pt-1 opacity-85">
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
      )}
    </section>
  );
}

function TabBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 transition ${
        active
          ? "bg-slate-800 text-white"
          : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
