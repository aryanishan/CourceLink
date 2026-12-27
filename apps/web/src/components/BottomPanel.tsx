"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowDownUp,
  ArrowRight,
  ArrowUpFromLine,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Square,
  Terminal as TerminalIcon,
  Trash2,
  ExternalLink,
  XCircle,
} from "lucide-react";
import { parseAnsiSegments } from "@/lib/ansiTerminal";
import { formatSqlResultSetsAsAscii } from "@/lib/sqlFormat";
import { useIdeStore } from "@/store/useIdeStore";

export function BottomPanel() {
  const {
    activeMode,
    activeFilePath,
    activeProject,
    localFolderName,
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
    liveServerActive,
    liveServerEntryPath,
    liveServerPort,
    startLiveServer,
    stopLiveServer,
    openLiveServerInBrowser,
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
    isRunningCode,
    activeJobId,
    terminalSessions,
    activeTerminalId,
    terminalSplitOpen,
    setTerminalSplitOpen,
    createTerminalSession,
    selectTerminalSession,
    closeTerminalSession,
    clearActiveTerminal,
    runTerminalCommand,
    sendLiveStdin,
    editorSettings,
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
  const [maximized, setMaximized] = useState(false);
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
    if (bottomTabCode === "terminal" || bottomTabSql === "terminal") {
      clearActiveTerminal();
    }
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
  const activeTerm = terminalSessions.find((t) => t.id === activeTerminalId) || terminalSessions[0];
  const projLabel = activeProject?.name || localFolderName || "Workspace";
  const isWaitingInput = Boolean(activeJobId && (isRunningCode || activeTerm?.isBusy));
  const terminalFontSize = editorSettings.terminalFontSize;

  return (
    <section
      style={{ height: maximized ? "520px" : `${bottomPanelHeight}px` }}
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
            {(htmlPreviewDoc || liveServerActive) && (
              <PanelTab
                active={bottomTabCode === "preview"}
                onClick={() => setBottomTabCode("preview")}
                label={liveServerActive ? `Live Server :${liveServerPort}` : "Preview"}
              />
            )}
          </div>
        ) : (
          <div className="flex items-center gap-5 h-full overflow-x-auto">
            <PanelTab
              active={bottomTabSql === "output"}
              onClick={() => setBottomTabSql("output")}
              label="Output"
            />
            <PanelTab
              active={bottomTabSql === "results"}
              onClick={() => setBottomTabSql("results")}
              label={`Results${sqlResult ? ` (${sqlResult.result_sets?.length ? `${sqlResult.result_sets.length} tables` : sqlResult.row_count})` : ""}`}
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
            sqlResult && (
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] flex items-center gap-1 text-[#72D690]">
                  {sqlResult.status === "success" ? (
                    <>
                      <span>{sqlResult.duration_ms} ms</span>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <span className="text-[#FF7A8A]">Error ({sqlResult.duration_ms} ms)</span>
                  )}
                </span>
                {sqlResult.columns.length > 0 && (
                  <>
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
                  </>
                )}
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
              <InteractiveTerminalView
                activeTerm={activeTerm}
                terminalSessions={terminalSessions}
                activeTerminalId={activeTerminalId}
                terminalSplitOpen={terminalSplitOpen}
                maximized={maximized}
                isWaitingInput={isWaitingInput}
                projLabel={projLabel}
                execStatus={execStatus}
                stdout={stdout}
                terminalFontSize={terminalFontSize}
                onRunCommand={(cmd) => void runTerminalCommand(cmd)}
                onSendStdin={(line, eof) => void sendLiveStdin(line, eof)}
                onStop={() => void stopExecution()}
                onCreateSession={createTerminalSession}
                onSelectSession={selectTerminalSession}
                onCloseSession={closeTerminalSession}
                onToggleSplit={() => setTerminalSplitOpen(!terminalSplitOpen)}
                onToggleMaximize={() => setMaximized(!maximized)}
                onClear={clearActiveTerminal}
              />
            )}

            {bottomTabCode === "preview" && (
              <div className="h-full w-full flex flex-col bg-white">
                <div className="h-[32px] px-3 bg-[#11141a] border-b border-[#232834] flex items-center justify-between gap-2 text-[11px] font-mono text-[#8b949e] shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded ${liveServerActive ? "bg-[#72D690]/15 text-[#72D690]" : "bg-[#181c24] text-[#8b949e]"}`}>
                      <Radio className="w-3 h-3" />
                      {liveServerActive ? `Live :${liveServerPort}` : "Preview"}
                    </span>
                    <span className="truncate text-[#f0f2f5]">
                      http://127.0.0.1:{liveServerPort}/{liveServerEntryPath || activeFilePath || "index.html"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startLiveServer(liveServerEntryPath || activeFilePath || undefined)}
                      title="Reload Live Server"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#181c24] hover:bg-[#232834] text-[#f0f2f5]"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reload
                    </button>
                    <button
                      type="button"
                      onClick={() => openLiveServerInBrowser(liveServerEntryPath || activeFilePath || undefined)}
                      title="Open Live Server in New Browser Tab"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#181c24] hover:bg-[#232834] text-[#6FA8FF]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open Browser
                    </button>
                    {liveServerActive && (
                      <button
                        type="button"
                        onClick={stopLiveServer}
                        title="Stop Live Server"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FF7A8A]/15 hover:bg-[#FF7A8A]/25 text-[#FF7A8A]"
                      >
                        <Square className="w-3 h-3" />
                        Stop
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex-1 min-h-0 w-full bg-white">
                  {htmlPreviewDoc && (
                    <iframe
                      title="Sandboxed Web Preview"
                      sandbox="allow-scripts"
                      srcDoc={htmlPreviewDoc}
                      className="w-full h-full border-0"
                    />
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {bottomTabSql === "output" && (
              <div className="p-3.5 font-mono text-[12.5px] leading-[19px] overflow-auto">
                {!sqlResult ? (
                  <div className="text-[#8b949e]">Run your SQL script (Ctrl+Enter or Run) to view formatted table output.</div>
                ) : sqlResult.error ? (
                  <pre className="text-[#FF7A8A] whitespace-pre-wrap">{sqlResult.error}</pre>
                ) : (
                  (() => {
                    const ascii = formatSqlResultSetsAsAscii(sqlResult);
                    return ascii ? (
                      <pre className="text-[#f0f2f5] whitespace-pre overflow-x-auto">{ascii}</pre>
                    ) : (
                      <div className="space-y-1 text-[#72D690]">
                        {sqlResult.messages.map((m, i) => (
                          <div key={i}>{m}</div>
                        ))}
                      </div>
                    );
                  })()
                )}
              </div>
            )}

            {bottomTabSql === "results" && (
              <div className="h-full flex flex-col">
                {!sqlResult || (sqlResult.columns.length === 0 && !sqlResult.result_sets?.length) ? (
                  <div className="p-4 text-[13px] text-[#8b949e]">
                    {sqlResult?.error ? (
                      <span className="text-[#FF7A8A] font-mono">{sqlResult.error}</span>
                    ) : (
                      "Run a SELECT query or click a table row badge in Database Schema."
                    )}
                  </div>
                ) : sqlResult.result_sets && sqlResult.result_sets.length > 1 ? (
                  <div className="flex-1 overflow-auto p-3 space-y-4">
                    {sqlResult.result_sets.map((rs, rsIdx) => (
                      <div key={rsIdx} className="border border-[#232834] rounded-[6px] overflow-x-auto">
                        <div className="px-3 py-1 bg-[#11141a] border-b border-[#232834] text-[11px] font-mono text-[#8b949e]">
                          Result #{rsIdx + 1} ({rs.row_count} row{rs.row_count === 1 ? "" : "s"})
                        </div>
                        <table className="w-full text-left border-collapse text-[12px] font-mono">
                          <thead className="bg-[#11141a] border-b border-[#232834]">
                            <tr>
                              <th className="px-3 py-1.5 text-[#8b949e] font-normal w-10 border-r border-[#232834]">#</th>
                              {rs.columns.map((col, idx) => (
                                <th key={col + idx} className="px-3 py-1.5 text-[#f0f2f5] font-semibold border-r border-[#232834]">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {rs.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="border-b border-[#232834]/60 hover:bg-[#11141a]">
                                <td className="px-3 py-1 text-[#8b949e] border-r border-[#232834]/60">{rIdx + 1}</td>
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx} className="px-3 py-1 text-[#f0f2f5] border-r border-[#232834]/60 max-w-xs truncate">
                                    {cell === null ? (
                                      <span className="px-1.5 py-0.5 rounded bg-[#181c24] text-[#8b949e] italic text-[10px]">NULL</span>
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
                    ))}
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
              <InteractiveTerminalView
                activeTerm={activeTerm}
                terminalSessions={terminalSessions}
                activeTerminalId={activeTerminalId}
                terminalSplitOpen={terminalSplitOpen}
                maximized={maximized}
                isWaitingInput={isWaitingInput}
                projLabel={projLabel}
                execStatus={execStatus}
                stdout={stdout}
                terminalFontSize={terminalFontSize}
                onRunCommand={(cmd) => void runTerminalCommand(cmd)}
                onSendStdin={(line, eof) => void sendLiveStdin(line, eof)}
                onStop={() => void stopExecution()}
                onCreateSession={createTerminalSession}
                onSelectSession={selectTerminalSession}
                onCloseSession={closeTerminalSession}
                onToggleSplit={() => setTerminalSplitOpen(!terminalSplitOpen)}
                onToggleMaximize={() => setMaximized(!maximized)}
                onClear={clearActiveTerminal}
              />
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

function InteractiveTerminalView({
  activeTerm,
  terminalSessions,
  activeTerminalId,
  terminalSplitOpen,
  maximized,
  isWaitingInput,
  projLabel,
  execStatus,
  stdout,
  terminalFontSize,
  onRunCommand,
  onSendStdin,
  onStop,
  onCreateSession,
  onSelectSession,
  onCloseSession,
  onToggleSplit,
  onToggleMaximize,
  onClear,
}: {
  activeTerm: {
    id: string;
    name: string;
    shell: "powershell" | "cmd";
    cwdRel: string;
    entries: { id: string; text: string; kind: "input" | "output" | "error" | "info" }[];
    history: string[];
    isBusy: boolean;
  };
  terminalSessions: {
    id: string;
    name: string;
    shell: "powershell" | "cmd";
  }[];
  activeTerminalId: string;
  terminalSplitOpen: boolean;
  maximized: boolean;
  isWaitingInput: boolean;
  projLabel: string;
  execStatus: string;
  stdout: string;
  terminalFontSize: number;
  onRunCommand: (cmd: string) => void;
  onSendStdin: (line: string, eof?: boolean) => void;
  onStop: () => void;
  onCreateSession: (shell?: "powershell" | "cmd") => void;
  onSelectSession: (id: string) => void;
  onCloseSession: (id: string) => void;
  onToggleSplit: () => void;
  onToggleMaximize: () => void;
  onClear: () => void;
}) {
  const [input, setInput] = useState("");
  const [histIdx, setHistIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const lastEntryText = activeTerm?.entries?.[activeTerm.entries.length - 1]?.text;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeTerm?.entries.length, lastEntryText, input]);

  useEffect(() => {
    if (isWaitingInput) {
      inputRef.current?.focus();
    }
  }, [isWaitingInput]);

  const locSuffix = activeTerm?.cwdRel ? `\\${activeTerm.cwdRel.replace(/\//g, "\\")}` : "";
  const promptPrefix =
    activeTerm?.shell === "cmd"
      ? `C:\\CourceLink\\${projLabel}${locSuffix}>`
      : `PS CourceLink\\${projLabel}${locSuffix}>`;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    // Ctrl+C: copy if selected, otherwise interrupt running process (SIGINT) or cancel idle line (^C)
    if (mod && key === "c" && !e.shiftKey) {
      const selText = window.getSelection()?.toString() || "";
      if (selText.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        void navigator.clipboard?.writeText(selText);
        window.getSelection()?.removeAllRanges();
        inputRef.current?.focus();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (isWaitingInput) {
        onStop();
      } else {
        useIdeStore.getState().appendToActiveTerminal(`${promptPrefix} ${input}^C\n`, "input");
        setInput("");
        setHistIdx(-1);
      }
      return;
    }

    // Ctrl+Shift+C: force copy selection
    if (mod && e.shiftKey && key === "c") {
      const selText = window.getSelection()?.toString() || "";
      if (selText) {
        e.preventDefault();
        e.stopPropagation();
        void navigator.clipboard?.writeText(selText);
      }
      return;
    }

    // Ctrl+Shift+V or Ctrl+V when container focused: paste clipboard into terminal input
    if ((mod && e.shiftKey && key === "v") || (mod && key === "v" && document.activeElement !== inputRef.current)) {
      e.preventDefault();
      e.stopPropagation();
      void navigator.clipboard?.readText().then((clip) => {
        if (!clip) return;
        const cleanClip = clip.replace(/\r\n/g, "\n");
        const firstLine = cleanClip.split("\n")[0];
        setInput((prev) => prev + firstLine);
        inputRef.current?.focus();
      }).catch(() => {});
      return;
    }

    // Ctrl+L: clear terminal scrollback
    if (mod && key === "l") {
      e.preventDefault();
      e.stopPropagation();
      onClear();
      return;
    }

    // Ctrl+D: send EOF to running process
    if (mod && key === "d") {
      e.preventDefault();
      e.stopPropagation();
      if (isWaitingInput) {
        onSendStdin("", true);
      }
      return;
    }

    // Ctrl+U: clear from start of line to cursor
    if (mod && key === "u") {
      e.preventDefault();
      e.stopPropagation();
      const pos = inputRef.current?.selectionStart ?? input.length;
      setInput((prev) => prev.slice(pos));
      requestAnimationFrame(() => inputRef.current?.setSelectionRange(0, 0));
      return;
    }

    // Ctrl+K: delete from cursor to end (or clear screen if input empty)
    if (mod && key === "k") {
      e.preventDefault();
      e.stopPropagation();
      if (!input) {
        onClear();
      } else {
        const pos = inputRef.current?.selectionStart ?? input.length;
        setInput((prev) => prev.slice(0, pos));
      }
      return;
    }

    // Ctrl+W or Ctrl+Backspace: delete previous word
    if (mod && (key === "w" || e.key === "Backspace")) {
      e.preventDefault();
      e.stopPropagation();
      const pos = inputRef.current?.selectionStart ?? input.length;
      const before = input.slice(0, pos);
      const after = input.slice(pos);
      const trimmedEnd = before.replace(/\s+$/, "");
      const cutIdx = Math.max(0, trimmedEnd.lastIndexOf(" ") + 1);
      const nextVal = before.slice(0, cutIdx) + after;
      setInput(nextVal);
      requestAnimationFrame(() => inputRef.current?.setSelectionRange(cutIdx, cutIdx));
      return;
    }

    // Ctrl+A / Ctrl+E: move cursor to start / end (preserve Ctrl+A when selecting input? Move start like Readline/Bash/PSReadLine)
    if (mod && key === "a") {
      e.preventDefault();
      e.stopPropagation();
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(0, 0);
      return;
    }
    if (mod && key === "e") {
      e.preventDefault();
      e.stopPropagation();
      inputRef.current?.focus();
      const len = input.length;
      inputRef.current?.setSelectionRange(len, len);
      return;
    }

    if (isWaitingInput) return;

    // Tab: autocomplete file or folder name inside current working directory
    if (e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      const parts = input.split(/\s+/);
      const token = parts[parts.length - 1] || "";
      const st = useIdeStore.getState();
      const cwdPrefix = activeTerm?.cwdRel ? `${activeTerm.cwdRel}/` : "";
      const candidates = new Set<string>();
      for (const dir of st.folders) {
        if (dir.startsWith(cwdPrefix)) {
          const rest = dir.slice(cwdPrefix.length);
          const firstSeg = rest.split("/")[0];
          if (firstSeg) candidates.add(firstSeg);
        }
      }
      for (const f of st.files) {
        if (f.path.startsWith(cwdPrefix)) {
          const rest = f.path.slice(cwdPrefix.length);
          const firstSeg = rest.split("/")[0];
          if (firstSeg) candidates.add(firstSeg);
        }
      }
      const match = Array.from(candidates)
        .sort((a, b) => a.localeCompare(b))
        .find((c) => c.toLowerCase().startsWith(token.toLowerCase()));
      if (match) {
        const quoted = match.includes(" ") ? `"${match}"` : match;
        parts[parts.length - 1] = quoted;
        setInput(parts.join(" "));
      }
      return;
    }

    const hist = activeTerm?.history || [];
    if (e.key === "ArrowUp" && hist.length > 0) {
      e.preventDefault();
      const nextIdx = histIdx < 0 ? hist.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(nextIdx);
      setInput(hist[nextIdx] || "");
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx < 0) return;
      if (histIdx >= hist.length - 1) {
        setHistIdx(-1);
        setInput("");
      } else {
        const nextIdx = histIdx + 1;
        setHistIdx(nextIdx);
        setInput(hist[nextIdx] || "");
      }
    }
  };

  return (
    <div
      data-terminal-root="true"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.target !== inputRef.current) {
          handleKeyDown(e);
        }
      }}
      className="h-full min-h-0 flex overflow-hidden bg-[#0a0c10] focus:outline-none"
    >
      {/* Main Interactive Shell Area — inline cursor just like VS Code / xterm */}
      <div
        onMouseUp={() => {
          const sel = window.getSelection()?.toString();
          if (!sel) inputRef.current?.focus();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          const sel = window.getSelection()?.toString() || "";
          if (sel) {
            void navigator.clipboard?.writeText(sel);
            window.getSelection()?.removeAllRanges();
          } else {
            void navigator.clipboard?.readText().then((clip) => {
              if (!clip) return;
              const firstLine = clip.replace(/\r\n/g, "\n").split("\n")[0];
              setInput((prev) => prev + firstLine);
              inputRef.current?.focus();
            }).catch(() => {});
          }
        }}
        className={`flex-1 min-h-0 flex overflow-hidden cursor-text ${
          terminalSplitOpen ? "divide-x divide-[#232834]" : ""
        }`}
      >
        <div
          ref={scrollRef}
          style={{ fontSize: `${terminalFontSize}px` }}
          className="flex-1 min-h-0 overflow-y-auto p-3 font-mono leading-[19px] min-w-0"
        >
          <pre
            style={{ fontSize: `${terminalFontSize}px` }}
            className="m-0 whitespace-pre-wrap break-words font-mono leading-[20px]"
          >
            {(activeTerm?.entries || []).map((entry) => (
              <TerminalEntryLine key={entry.id} text={entry.text} kind={entry.kind} />
            ))}

            {/* Inline prompt when idle, or inline stdin cursor right next to live stdout */}
            {!isWaitingInput && !activeTerm?.isBusy && (
              <span className="select-none">
                <span className="text-[#4EC9B0] mr-1.5">●</span>
                <span className="text-[#cccccc]">{promptPrefix} </span>
              </span>
            )}

            <span className="relative inline-block min-w-[12ch] max-w-full align-baseline">
              <span className="invisible whitespace-pre">{input || "            "}</span>
              <input
                ref={inputRef}
                type="text"
                autoFocus
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const val = input;
                    setInput("");
                    setHistIdx(-1);
                    if (isWaitingInput) {
                      onSendStdin(val, false);
                    } else {
                      onRunCommand(val);
                    }
                    return;
                  }
                  handleKeyDown(e);
                }}
                style={{ fontSize: `${terminalFontSize}px` }}
                aria-label="Terminal input"
                className="absolute inset-0 w-full bg-transparent text-[#f0f2f5] focus:outline-none caret-[#f0f2f5] font-mono leading-[20px]"
              />
            </span>
          </pre>
        </div>

        {terminalSplitOpen && (
          <div className="flex-1 min-h-0 flex flex-col p-3 font-mono text-[12.5px] min-w-0 bg-[#0d1016] overflow-y-auto">
            <div className="text-[#6FA8FF] mb-2">Split View ({execStatus || "ready"})</div>
            {stdout ? (
              <pre className="text-[#f0f2f5] whitespace-pre-wrap">{stdout}</pre>
            ) : (
              <div className="text-[#8b949e] text-[12px]">Secondary buffer ready.</div>
            )}
          </div>
        )}
      </div>

      {/* Right VS Code-style Terminal Sessions & Shell Switcher */}
      <div className="w-[156px] hidden sm:flex flex-col border-l border-[#232834] bg-[#11141a] shrink-0 select-none">
        <div className="px-2 py-1.5 border-b border-[#232834] flex items-center justify-between gap-1">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onCreateSession("powershell")}
              title="New PowerShell Terminal"
              className="p-1 rounded hover:bg-[#181c24] text-[#f0f2f5]"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onCreateSession("cmd")}
              title="New Command Prompt (cmd)"
              className="px-1.5 py-0.5 rounded hover:bg-[#181c24] font-mono text-[10px] text-[#8b949e] hover:text-[#f0f2f5]"
            >
              cmd
            </button>
          </div>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onToggleSplit}
              title="Split Terminal"
              className={`p-1 rounded hover:bg-[#181c24] ${terminalSplitOpen ? "text-[#F2B441]" : "text-[#8b949e]"}`}
            >
              <Columns2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMaximize}
              title={maximized ? "Restore Panel Size" : "Maximize Panel Size"}
              className="p-1 rounded hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
            >
              {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-1 space-y-0.5">
          {terminalSessions.map((sess) => {
            const active = sess.id === activeTerminalId;
            return (
              <div
                key={sess.id}
                onClick={() => onSelectSession(sess.id)}
                className={`group px-2 py-1 rounded-[4px] flex items-center justify-between gap-1.5 cursor-pointer text-[12px] font-mono ${
                  active
                    ? "bg-[#181c24] text-[#f0f2f5] border-l-2 border-[#F2B441]"
                    : "text-[#8b949e] hover:bg-[#181c24]/60 hover:text-[#f0f2f5]"
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <TerminalIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{sess.name}</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseSession(sess.id);
                  }}
                  title="Kill / Clear Terminal"
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:text-[#FF7A8A]"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const TerminalEntryLine = React.memo(function TerminalEntryLine({
  text,
  kind,
}: {
  text: string;
  kind: "input" | "output" | "error" | "info";
}) {
  if (kind === "input") {
    const lines = text.split("\n");
    return (
      <>
        {lines.map((line, li) => {
          if (!line && li === lines.length - 1) return null;
          const promptMatch = /^(PS [^\n>]+>|C:\\[^\n>]+>)\s*(.*)$/.exec(line);
          if (promptMatch) {
            const prompt = promptMatch[1];
            const cmdFull = promptMatch[2];
            return (
              <span key={li}>
                <span className="text-[#4EC9B0] mr-1.5">●</span>
                <span className="text-[#a3a8b3]">{prompt} </span>
                <span className="text-[#f0f2f5]">{cmdFull}</span>
                {"\n"}
              </span>
            );
          }
          return (
            <span key={li} className="text-[#d4d4d4]">
              {line}
              {li < lines.length - 1 ? "\n" : ""}
            </span>
          );
        })}
      </>
    );
  }

  const baseColor =
    kind === "error" ? "#FF7A8A" : kind === "info" ? "#9da5b4" : "#d4d4d4";
  const segments = parseAnsiSegments(text, baseColor);

  // Group adjacent segments sharing the same href so cross-ANSI URLs render as one clickable VS Code blue link
  const nodes: React.ReactNode[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg.href) {
      const href = seg.href;
      const group: typeof segments = [seg];
      while (i + 1 < segments.length && segments[i + 1].href === href) {
        i++;
        group.push(segments[i]);
      }
      nodes.push(
        <a
          key={`link-${i}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-[#3794ff] hover:text-[#66b2ff] cursor-pointer underline"
          title={`Follow link: ${href}`}
        >
          {group.map((g, gi) => (
            <span
              key={gi}
              style={{
                color: "#3794ff",
                backgroundColor: g.bg,
                fontWeight: g.bold ? 700 : undefined,
                fontStyle: g.italic ? "italic" : undefined,
              }}
            >
              {g.text}
            </span>
          ))}
        </a>
      );
    } else {
      nodes.push(
        <span
          key={`seg-${i}`}
          style={{
            color: seg.fg,
            backgroundColor: seg.bg,
            fontWeight: seg.bold ? 700 : undefined,
            opacity: seg.dim ? 0.65 : undefined,
            fontStyle: seg.italic ? "italic" : undefined,
            textDecoration: seg.underline ? "underline" : undefined,
          }}
        >
          {seg.text}
        </span>
      );
    }
  }

  return <>{nodes}</>;
});
