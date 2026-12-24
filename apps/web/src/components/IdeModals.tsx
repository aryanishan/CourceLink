"use client";

import React from "react";
import { X } from "lucide-react";
import { CLIENT_LANGUAGE_REGISTRY } from "@/lib/languageRegistry";
import { useIdeStore } from "@/store/useIdeStore";

export function IdeModals() {
  const {
    activeIdeModal,
    setActiveIdeModal,
    ideNotice,
    setIdeNotice,
    activeProject,
    activeFilePath,
    files,
    runActiveFile,
    setActiveScreen,
    createFile,
    isRunningCode,
    execRuntimeLabel,
    sqlEngine,
    sqlEngineReady,
  } = useIdeStore();

  return (
    <>
      {/* Subtle Non-Blocking Toast Notice */}
      {ideNotice && (
        <div className="fixed bottom-10 right-4 z-50 max-w-sm px-3.5 py-2.5 rounded-[8px] bg-[#181c24] border border-[#F2B441] text-[12.5px] text-[#f0f2f5] shadow-xl flex items-center justify-between gap-3">
          <span>{ideNotice}</span>
          <button
            type="button"
            onClick={() => setIdeNotice(null)}
            className="text-[#8b949e] hover:text-[#f0f2f5]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activeIdeModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setActiveIdeModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[560px] max-w-[95vw] bg-[#11141a] border border-[#232834] rounded-[10px] overflow-hidden text-[#f0f2f5]"
          >
            <div className="px-4 py-3 border-b border-[#232834] flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">
                {activeIdeModal === "about" && "About CourceLink IDE"}
                {activeIdeModal === "shortcuts" && "Keyboard Shortcuts"}
                {activeIdeModal === "process_explorer" && "CourceLink Process Explorer"}
                {activeIdeModal === "walkthrough" && "Getting Started Walkthrough"}
                {activeIdeModal === "welcome" && "Welcome to CourceLink"}
                {activeIdeModal === "playground" && "Editor Playground"}
                {activeIdeModal === "license" && "Open Source License"}
                {activeIdeModal === "tasks" && "Configure & Run Build Tasks"}
                {activeIdeModal === "launch_config" && "Debug Launch Configurations"}
                {activeIdeModal === "feedback" && "Provide Feedback"}
              </h2>
              <button
                type="button"
                onClick={() => setActiveIdeModal(null)}
                className="p-1 rounded hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 text-[13px] text-[#8b949e] space-y-3 max-h-[70vh] overflow-y-auto">
              {activeIdeModal === "about" && (
                <div className="space-y-1.5 font-mono text-[12px]">
                  <p className="text-[#f0f2f5] font-semibold text-[14px]">CourceLink Studio 2.0</p>
                  <p>Registry Version: 2026.12.1</p>
                  <p>Frontend: Next.js 15 + React 19 + Monaco Editor</p>
                  <p>Execution Plane: Isolated Go Workers + GDB / Python sys.settrace</p>
                  <p>SQL Engines: PGlite (PostgreSQL WASM), DuckDB-Wasm, Isolated SQLite</p>
                </div>
              )}

              {activeIdeModal === "shortcuts" && (
                <div className="grid grid-cols-2 gap-2 font-mono text-[12px]">
                  {[
                    ["Save File", "Ctrl+S"],
                    ["Run Active File", "Ctrl+Enter"],
                    ["Start / Continue Debug", "F5"],
                    ["Step Over (Debug)", "F10"],
                    ["Step Into (Debug)", "F11"],
                    ["Toggle Breakpoint", "F9"],
                    ["Command Palette", "Ctrl+Shift+P"],
                    ["Quick File Open", "Ctrl+P"],
                    ["Toggle Sidebar", "Ctrl+B"],
                    ["Toggle Panel", "Ctrl+J"],
                    ["Toggle Word Wrap", "Alt+Z"],
                    ["Find / Replace", "Ctrl+F / Ctrl+H"],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="px-2.5 py-1.5 rounded bg-[#0a0c10] border border-[#232834] flex items-center justify-between"
                    >
                      <span className="text-[#f0f2f5]">{k}</span>
                      <span className="text-[#F2B441]">{v}</span>
                    </div>
                  ))}
                </div>
              )}

              {activeIdeModal === "process_explorer" && (
                <div className="space-y-2 font-mono text-[12px]">
                  <div className="p-2.5 rounded bg-[#0a0c10] border border-[#232834] flex justify-between">
                    <span className="text-[#f0f2f5]">CourceLink Control API (:8080)</span>
                    <span className="text-[#72D690]">ONLINE</span>
                  </div>
                  <div className="p-2.5 rounded bg-[#0a0c10] border border-[#232834] flex justify-between">
                    <span className="text-[#f0f2f5]">Worker Runner ({execRuntimeLabel || "Idle"})</span>
                    <span className={isRunningCode ? "text-[#F2B441]" : "text-[#8b949e]"}>
                      {isRunningCode ? "RUNNING" : "IDLE"}
                    </span>
                  </div>
                  <div className="p-2.5 rounded bg-[#0a0c10] border border-[#232834] flex justify-between">
                    <span className="text-[#f0f2f5]">SQL Engine ({sqlEngine})</span>
                    <span className={sqlEngineReady ? "text-[#72D690]" : "text-[#8b949e]"}>
                      {sqlEngineReady ? "READY" : "STANDBY"}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#8b949e]">
                    Loaded runtimes: {CLIENT_LANGUAGE_REGISTRY.length} languages across workspace {activeProject?.name || "local"} ({files.length} files).
                  </div>
                </div>
              )}

              {(activeIdeModal === "welcome" || activeIdeModal === "walkthrough") && (
                <div className="space-y-3">
                  <p className="text-[#f0f2f5]">
                    Use the top Run dropdown to pick how CourceLink runs your code:
                  </p>
                  <ul className="space-y-1.5 list-disc pl-5 text-[#8b949e]">
                    <li>
                      <strong className="text-[#F2B441]">Debug</strong>: Runs and pauses line-by-line with F10 Step Over, F11 Step Into, and variable snapshots.
                    </li>
                    <li>
                      <strong className="text-[#6FA8FF]">Run Code</strong>: Detects the language from the code you wrote without caring about the file extension.
                    </li>
                    <li>
                      <strong className="text-[#72D690]">Run File by Extension</strong>: Strictly executes the file using its filename extension (like <code>.cpp</code>, <code>.py</code>, <code>.sql</code>).
                    </li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveIdeModal(null);
                      setActiveScreen("home");
                    }}
                    className="px-3 py-1.5 rounded-[6px] bg-[#F2B441] text-[#0a0c10] text-[12px] font-semibold"
                  >
                    Open Full Home Page
                  </button>
                </div>
              )}

              {activeIdeModal === "playground" && (
                <div className="space-y-3">
                  <p className="text-[#f0f2f5]">
                    Create a scratchpad file with or without an extension to test <strong>Run Code</strong> vs <strong>Run by Extension</strong>:
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void createFile("playground.py");
                        setActiveIdeModal(null);
                      }}
                      className="px-3 py-1.5 rounded-[6px] bg-[#181c24] border border-[#232834] text-[#f0f2f5] hover:border-[#F2B441]"
                    >
                      Create playground.py
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void createFile("scratch.txt");
                        setActiveIdeModal(null);
                      }}
                      className="px-3 py-1.5 rounded-[6px] bg-[#181c24] border border-[#232834] text-[#f0f2f5] hover:border-[#F2B441]"
                    >
                      Create scratch.txt
                    </button>
                  </div>
                </div>
              )}

              {activeIdeModal === "tasks" && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveIdeModal(null);
                      void runActiveFile("run_extension");
                    }}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0a0c10] border border-[#232834] hover:border-[#F2B441] text-left text-[#f0f2f5]"
                  >
                    Build &amp; Run Active File by Extension ({activeFilePath || "none"})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveIdeModal(null);
                      void runActiveFile("run_code");
                    }}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#0a0c10] border border-[#232834] hover:border-[#F2B441] text-left text-[#f0f2f5]"
                  >
                    Smart Run Code (Content Detection)
                  </button>
                </div>
              )}

              {activeIdeModal === "launch_config" && (
                <pre className="p-3 rounded-[6px] bg-[#0a0c10] border border-[#232834] font-mono text-[12px] text-[#f0f2f5] overflow-x-auto">
{`{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "CourceLink Line-by-Line Debugger",
      "type": "courcelink-sandbox",
      "request": "launch",
      "program": "${activeFilePath || "${file}"}",
      "stopOnEntry": true
    }
  ]
}`}
                </pre>
              )}

              {activeIdeModal === "license" && (
                <p className="font-mono text-[12px] leading-relaxed">
                  MIT License — CourceLink Universal IDE + SQL Platform. Built with Next.js, Monaco Editor, Go Sandbox Workers, PGlite WASM, and DuckDB-Wasm.
                </p>
              )}

              {activeIdeModal === "feedback" && (
                <p>
                  Feedback &amp; diagnostics can be shared anytime by exporting diagnostics from <strong>Help &rarr; Download Diagnostics</strong>.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
