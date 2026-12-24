"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowDownUp,
  ArrowRight,
  ArrowUpFromLine,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Play,
  RotateCcw,
  Square,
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
    debugStepIndex,
    debugPaused,
    debugSummary,
    debugContinue,
    debugStepOver,
    debugStepInto,
    debugStepOut,
    debugRestart,
    stopExecution,
    terminalEntries,
    terminalSplitOpen,
    runTerminalCommand,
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
  const [termInput, setTermInput] = useState("");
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
      <div className="h-[32px] border-t border-[#232834] bg-[#11141a] px-4 flex items-center justify-between text-[12px] text-[#8b949e] shrink-0">
        <span>Output (collapsed until run)</span>
        <button
          type="button"
          onClick={() => setBottomCollapsed(false)}
          className="p-1 rounded hover:bg-[#181c24] text-[#f0f2f5]"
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
      className="border-t border-[#232834] bg-[#11141a] flex flex-col shrink-0 max-md:fixed max-md:bottom-[26px] max-md:left-0 max-md:right-0 max-md:z-30 max-md:rounded-t-[10px]"
    >
      {/* Top Resize Sash */}
      <div
        onMouseDown={handleResizeMouseDown}
        className="h-[3px] w-full cursor-ns-resize hover:bg-[#F2B441] transition-colors shrink-0"
        title="Drag to resize"
      />

      {/* Panel Tabs Header */}
      <div className="h-[36px] px-4 border-b border-[#232834] flex items-center justify-between select-none shrink-0">
        {activeMode === "code" ? (
          <div className="flex items-center gap-5 h-full overflow-x-auto">
            <PanelTab
              active={bottomTabCode === "errors"}
              onClick={() => setBottomTabCode("errors")}
              label={`Problems${stderr ? " (1)" : ""}`}
            />
            <PanelTab
              active={bottomTabCode === "output"}
              onClick={() => setBottomTabCode("output")}
              label="Output"
            />
            <PanelTab
              active={bottomTabCode === "debug"}
              onClick={() => setBottomTabCode("debug")}
              label={`Debug Console${debugSteps.length ? ` (${debugSteps.length})` : ""}`}
            />
            <PanelTab
              active={bottomTabCode === "terminal"}
              onClick={() => setBottomTabCode("terminal")}
              label="Terminal"
            />
            <PanelTab
              active={bottomTabCode === "stdin"}
              onClick={() => setBottomTabCode("stdin")}
              label="Input (stdin)"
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
            <PanelTab
              active={bottomTabSql === "terminal"}
              onClick={() => setBottomTabSql("terminal")}
              label="Terminal"
            />
          </div>
        )}

        <div className="flex items-center gap-3 shrink-0">
          {activeMode === "code" ? (
            <>
              {execStatus !== "idle" && (
                <span
                  className="text-[12px] font-medium hidden sm:inline"
                  style={{ color: execCompletedOk ? "#72D690" : stderr ? "#FF7A8A" : "#8b949e" }}
                >
                  {execCompletedOk ? "Finished, exit code 0" : execStatus}
                </span>
              )}
              {execDurationSec && (
                <span className="font-mono text-[12px] text-[#8b949e] hidden sm:inline">
                  {execDurationSec} s
                </span>
              )}
              <button
                type="button"
                onClick={clearOutput}
                className="text-[12px] text-[#8b949e] hover:text-[#f0f2f5]"
              >
                Clear
              </button>
            </>
          ) : (
            sqlResult &&
            sqlResult.columns.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] text-[#8b949e]">
                  {sqlResult.row_count} rows • {sqlResult.duration_ms}ms
                </span>
                <button
                  type="button"
                  onClick={() => void copyResultsJson()}
                  title="Copy JSON"
                  className="p-1 rounded hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={exportResultsCsv}
                  title="Export CSV"
                  className="p-1 rounded hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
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
            className="p-1 rounded hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Panel Content */}
      <div className="flex-1 min-h-0 overflow-auto bg-[#0a0c10]">
        {activeMode === "code" ? (
          <>
            {bottomTabCode === "output" && (
              <div className="p-3.5 font-mono text-[13px] leading-[20px] space-y-1">
                {activeFilePath && (
                  <div className="text-[#8b949e]">$ run {activeFilePath}</div>
                )}
                {!stdout && !stderr && !execCompletedOk ? (
                  <div className="text-[#8b949e]">Running or waiting for output...</div>
                ) : (
                  <>
                    {stdout && <pre className="text-[#f0f2f5] whitespace-pre-wrap">{stdout}</pre>}
                    {stderr && <pre className="text-[#FF7A8A] whitespace-pre-wrap">{stderr}</pre>}
                  </>
                )}
              </div>
            )}

            {bottomTabCode === "stdin" && (
              <div className="p-3.5 h-full flex flex-col gap-2">
                <label className="text-[12px] text-[#8b949e]">
                  Standard input passed to the program on Run / Debug:
                </label>
                <textarea
                  value={stdin}
                  onChange={(e) => setStdin(e.target.value)}
                  placeholder="Enter stdin lines..."
                  className="flex-1 w-full p-2.5 rounded-[6px] bg-[#11141a] border border-[#232834] font-mono text-[13px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441] resize-none"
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
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#232834]">
                  <span className="text-[#f0f2f5]">
                    {debugSummary || "Run Debug (F5) from the Run dropdown to step line-by-line as per code written."}
                  </span>

                  <div className="flex items-center gap-2">
                    {debugPaused && (
                      <div className="flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#11141a] border border-[#F2B441]/50">
                        <button
                          type="button"
                          onClick={debugContinue}
                          title="Continue (F5)"
                          className="px-1.5 py-0.5 rounded hover:bg-[#181c24] text-[#72D690] flex items-center gap-1"
                        >
                          <Play className="w-3 h-3 fill-current" /> F5
                        </button>
                        <button
                          type="button"
                          onClick={debugStepOver}
                          title="Step Over (F10)"
                          className="px-1.5 py-0.5 rounded hover:bg-[#181c24] text-[#6FA8FF] flex items-center gap-1"
                        >
                          <ArrowRight className="w-3 h-3" /> F10
                        </button>
                        <button
                          type="button"
                          onClick={debugStepInto}
                          title="Step Into (F11)"
                          className="px-1.5 py-0.5 rounded hover:bg-[#181c24] text-[#6FA8FF] flex items-center gap-1"
                        >
                          <ArrowDownToLine className="w-3 h-3" /> F11
                        </button>
                        <button
                          type="button"
                          onClick={debugStepOut}
                          title="Step Out (Shift+F11)"
                          className="px-1.5 py-0.5 rounded hover:bg-[#181c24] text-[#6FA8FF]"
                        >
                          <ArrowUpFromLine className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void debugRestart()}
                          title="Restart"
                          className="px-1.5 py-0.5 rounded hover:bg-[#181c24] text-[#F2B441]"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void stopExecution()}
                          title="Stop"
                          className="px-1.5 py-0.5 rounded hover:bg-[#181c24] text-[#FF7A8A]"
                        >
                          <Square className="w-3 h-3 fill-current" />
                        </button>
                      </div>
                    )}
                    <span className="font-mono text-[#8b949e]">
                      Breakpoints: {activeBps.length ? activeBps.join(", ") : "All lines"}
                    </span>
                  </div>
                </div>

                {/* Live output emitted up to the current debug line */}
                {debugSteps.length > 0 && (
                  <div className="p-2.5 rounded-[6px] bg-[#11141a] border border-[#232834] font-mono text-[12px]">
                    <div className="text-[11px] text-[#8b949e] mb-1">
                      Step Output {debugPaused ? `(through line ${debugSteps[debugStepIndex]?.line ?? "-"})` : "(full)"}:
                    </div>
                    <pre className="text-[#72D690] whitespace-pre-wrap">
                      {debugSteps
                        .slice(0, debugStepIndex >= 0 ? debugStepIndex + 1 : debugSteps.length)
                        .map((s) => s.stdout || "")
                        .join("") || (debugPaused ? "(no output on lines executed so far)" : stdout || "(no output)")}
                    </pre>
                  </div>
                )}

                {debugSteps.length > 0 && (
                  <table className="w-full text-left border-collapse font-mono text-[12px]">
                    <thead className="bg-[#11141a] border-b border-[#232834] text-[#8b949e]">
                      <tr>
                        <th className="px-2.5 py-1.5">Line</th>
                        <th className="px-2.5 py-1.5">Scope</th>
                        <th className="px-2.5 py-1.5">Code Statement</th>
                        <th className="px-2.5 py-1.5">Local Variables</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#232834]/60">
                      {debugSteps.map((st, idx) => {
                        const isCurrent = idx === debugStepIndex && debugPaused;
                        return (
                          <tr
                            key={idx}
                            onClick={() =>
                              useIdeStore.setState({
                                debugStepIndex: idx,
                                debugActiveLine: st.line,
                                debugPaused: true,
                                isDebugging: true,
                                isRunningCode: true,
                              })
                            }
                            className={`cursor-pointer transition ${
                              isCurrent
                                ? "bg-[#F2B441]/20 ring-1 ring-inset ring-[#F2B441]/60"
                                : st.hit_breakpoint
                                ? "bg-[#FF7A8A]/10 hover:bg-[#181c24]"
                                : "hover:bg-[#181c24]/70"
                            }`}
                          >
                            <td className="px-2.5 py-1.5 text-[#F2B441] whitespace-nowrap">
                              {isCurrent ? `▶ ${st.line}` : st.hit_breakpoint ? `● ${st.line}` : st.line}
                            </td>
                            <td className="px-2.5 py-1.5 text-[#6FA8FF]">{st.function}</td>
                            <td className="px-2.5 py-1.5 text-[#8b949e] max-w-[220px] truncate">
                              {st.code || "—"}
                            </td>
                            <td className="px-2.5 py-1.5 text-[#f0f2f5]">
                              {Object.keys(st.locals).length === 0
                                ? "—"
                                : Object.entries(st.locals)
                                    .map(([k, v]) => `${k}=${v}`)
                                    .join(", ")}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {bottomTabCode === "terminal" && (
              <div className={`h-full min-h-0 flex overflow-hidden ${terminalSplitOpen ? "divide-x divide-[#232834]" : ""}`}>
                <div className="flex-1 min-h-0 flex flex-col p-3 font-mono text-[12.5px] min-w-0">
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-1">
                    {terminalEntries.map((entry) => (
                      <pre
                        key={entry.id}
                        className={`whitespace-pre-wrap ${
                          entry.kind === "input"
                            ? "text-[#F2B441]"
                            : entry.kind === "error"
                            ? "text-[#FF7A8A]"
                            : entry.kind === "info"
                            ? "text-[#6FA8FF]"
                            : "text-[#f0f2f5]"
                        }`}
                      >
                        {entry.text}
                      </pre>
                    ))}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = termInput;
                      setTermInput("");
                      void runTerminalCommand(val);
                    }}
                    className="mt-2 pt-2 border-t border-[#232834] flex items-center gap-2 shrink-0"
                  >
                    <span className="text-[#F2B441] shrink-0">PS courcelink&gt;</span>
                    <input
                      type="text"
                      autoFocus
                      value={termInput}
                      onChange={(e) => setTermInput(e.target.value)}
                      placeholder="Type 'help', 'ls', 'run', 'run-code', 'debug', 'clear'..."
                      className="flex-1 bg-transparent text-[#f0f2f5] focus:outline-none"
                    />
                  </form>
                </div>
                {terminalSplitOpen && (
                  <div className="flex-1 min-h-0 flex flex-col p-3 font-mono text-[12.5px] min-w-0 bg-[#0d1016] overflow-y-auto">
                    <div className="text-[#6FA8FF] mb-2">Split Terminal Session #2</div>
                    <div className="text-[#8b949e] text-[12px]">
                      Active runtime: {execStatus || "ready"} • Stdout buffer: {stdout ? `${stdout.length} bytes` : "empty"}
                    </div>
                    {stdout && (
                      <pre className="mt-2 text-[#f0f2f5] whitespace-pre-wrap">{stdout}</pre>
                    )}
                  </div>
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
                  <div className="p-4 text-[13px] text-[#8b949e]">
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
                        <thead className="sticky top-0 bg-[#11141a] border-b border-[#232834]">
                          <tr>
                            <th className="px-3 py-1.5 text-[#8b949e] font-normal w-10 border-r border-[#232834]">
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
                                className="px-3 py-1.5 text-[#f0f2f5] font-semibold border-r border-[#232834] cursor-pointer hover:bg-[#181c24] select-none"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span>{col}</span>
                                  <ArrowDownUp className="w-3 h-3 text-[#8b949e]" />
                                </div>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {pagedRows.map((row, rIdx) => (
                            <tr key={rIdx} className="border-b border-[#232834]/60 hover:bg-[#11141a]">
                              <td className="px-3 py-1 text-[#8b949e] border-r border-[#232834]/60">
                                {page * pageSize + rIdx + 1}
                              </td>
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="px-3 py-1 text-[#f0f2f5] border-r border-[#232834]/60 max-w-xs truncate"
                                >
                                  {cell === null ? (
                                    <span className="px-1.5 py-0.5 rounded bg-[#181c24] text-[#8b949e] italic text-[10px]">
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
                      <div className="px-3 py-1 border-t border-[#232834] flex items-center justify-between text-[11px] text-[#8b949e] bg-[#11141a]">
                        <span>
                          Page {page + 1} of {totalPages}
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={page === 0}
                            onClick={() => setPage((p) => Math.max(0, p - 1))}
                            className="px-2 py-0.5 rounded bg-[#181c24] disabled:opacity-40"
                          >
                            Prev
                          </button>
                          <button
                            type="button"
                            disabled={page + 1 >= totalPages}
                            onClick={() => setPage((p) => p + 1)}
                            className="px-2 py-0.5 rounded bg-[#181c24] disabled:opacity-40"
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
                  <span className="text-[#8b949e]">No messages yet.</span>
                ) : (
                  <>
                    {sqlResult.error && (
                      <div className="p-2 rounded bg-[#11141a] border border-[#FF7A8A] text-[#FF7A8A]">
                        {sqlResult.error}
                      </div>
                    )}
                    {sqlResult.messages.map((m, i) => (
                      <div key={i} className="text-[#f0f2f5]">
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
                  <div className="p-2 text-[12px] text-[#8b949e]">No queries executed yet.</div>
                ) : (
                  queryHistory.map((h) => (
                    <div
                      key={h.id}
                      onClick={() => setSqlContent(h.sql)}
                      className="px-3 py-1.5 rounded-[6px] bg-[#11141a] hover:bg-[#181c24] border border-[#232834] cursor-pointer flex items-center justify-between gap-3"
                    >
                      <code className="text-[12px] font-mono text-[#f0f2f5] truncate">{h.sql}</code>
                      <span className="font-mono text-[11px] text-[#8b949e] shrink-0">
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
                    className="px-3 py-1.5 rounded-[6px] bg-[#11141a] border border-[#232834] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[#f0f2f5]">{sq.name}</div>
                      <code className="text-[11px] font-mono text-[#8b949e] truncate block">
                        {sq.sql}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSqlContent(sq.sql);
                        void runSqlQuery(sq.sql);
                      }}
                      className="px-2.5 py-1 rounded-[6px] bg-[#F2B441] text-[#0a0c10] text-[11px] font-semibold shrink-0"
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
                  className="p-3 rounded-[10px] border bg-[#11141a] flex items-start gap-3"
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
                    <div className="text-[13px] font-semibold text-[#f0f2f5]">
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

            {bottomTabSql === "terminal" && (
              <div className="h-full min-h-0 flex flex-col p-3 font-mono text-[12.5px] overflow-hidden">
                <div className="flex-1 min-h-0 overflow-y-auto space-y-1">
                  {terminalEntries.map((entry) => (
                    <pre
                      key={entry.id}
                      className={`whitespace-pre-wrap ${
                        entry.kind === "input"
                          ? "text-[#F2B441]"
                          : entry.kind === "error"
                          ? "text-[#FF7A8A]"
                          : entry.kind === "info"
                          ? "text-[#6FA8FF]"
                          : "text-[#f0f2f5]"
                      }`}
                    >
                      {entry.text}
                    </pre>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const val = termInput;
                    setTermInput("");
                    void runTerminalCommand(val);
                  }}
                  className="mt-2 pt-2 border-t border-[#232834] flex items-center gap-2 shrink-0"
                >
                  <span className="text-[#F2B441] shrink-0">PS courcelink&gt;</span>
                  <input
                    type="text"
                    autoFocus
                    value={termInput}
                    onChange={(e) => setTermInput(e.target.value)}
                    placeholder="Type 'help', 'ls', 'run', 'run-code', 'debug', 'clear'..."
                    className="flex-1 bg-transparent text-[#f0f2f5] focus:outline-none"
                  />
                </form>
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
          ? "text-[#f0f2f5] border-[#F2B441]"
          : "text-[#8b949e] border-transparent hover:text-[#f0f2f5]"
      }`}
    >
      {label}
    </button>
  );
}
