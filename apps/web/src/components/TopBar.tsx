"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bug,
  CheckCircle2,
  ChevronDown,
  Code2,
  FileCode2,
  Loader2,
  Menu,
  Play,
  Square,
} from "lucide-react";
import { CourceLinkLogo } from "@/components/CourceLinkLogo";
import { VSCodeMenuBar } from "@/components/VSCodeMenuBar";
import { detectLanguageClient, getRunExtensionLabel } from "@/lib/languageRegistry";
import { type SQLEngineChoice, useIdeStore } from "@/store/useIdeStore";

interface TopBarProps {
  onOpenNewProject: () => void;
}

export function TopBar({ onOpenNewProject }: TopBarProps) {
  const {
    user,
    activeMode,
    setActiveScreen,
    goBack,
    sidebarOpen,
    setSidebarOpen,
    activeProject,
    workspaceMode,
    localFolderName,
    files,
    activeFilePath,
    editorSplitRight,
    activeEditorGroup,
    splitActiveFilePath,
    saveStatus,
    syncConflicts,
    runMode,
    setRunMode,
    isRunningCode,
    isDebugging,
    debugPaused,
    runActiveFile,
    debugActiveFile,
    stopExecution,
    sqlEngine,
    setSqlEngine,
    isRunningSql,
    activeChallenge,
    submitChallengeAttempt,
  } = useIdeStore();

  const [runMenuOpen, setRunMenuOpen] = useState(false);
  const runDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (runDropdownRef.current && !runDropdownRef.current.contains(e.target as Node)) {
        setRunMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  const effectiveFilePath =
    editorSplitRight && activeEditorGroup === 2 && splitActiveFilePath
      ? splitActiveFilePath
      : activeFilePath;

  const detected = effectiveFilePath
    ? detectLanguageClient(
        effectiveFilePath,
        files.map((f) => f.path)
      )
    : null;

  const isSqlContext = activeMode === "sql" || detected?.language.language_id === "sql";
  const projectTitle =
    workspaceMode === "local" && localFolderName
      ? localFolderName
      : activeProject?.name || "Workspace";
  const runExtLabel = getRunExtensionLabel(effectiveFilePath);
  const isBusy = isRunningCode || isRunningSql || isDebugging || debugPaused;

  const initials = (user?.name || "YN")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handlePrimaryPlay = () => {
    if (!effectiveFilePath && !isSqlContext) return;
    if (runMode === "debug") {
      void debugActiveFile();
    } else if (runMode === "run_code") {
      void runActiveFile("run_code");
    } else {
      void runActiveFile("run_extension");
    }
  };

  const primaryTitle =
    runMode === "debug"
      ? "Debug line by line (F5)"
      : runMode === "run_code"
      ? "Run Code (ignore extension)"
      : `${runExtLabel} (Ctrl+Enter)`;

  return (
    <header className="h-[46px] bg-[#11141a] border-b border-[#232834] px-3 flex items-center justify-between gap-2 select-none shrink-0">
      {/* Left: Back Icon + App Icon + VS Code Menu Bar + Compact Workspace Info */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="md:hidden w-[30px] h-[30px] rounded-[6px] bg-[#181c24] border border-[#232834] text-[#f0f2f5] flex items-center justify-center"
          title="Toggle Explorer Drawer"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Back button: icon only */}
        <button
          type="button"
          onClick={() => goBack()}
          title="Go back"
          aria-label="Go back"
          className="w-[30px] h-[30px] rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[#F2B441] flex items-center justify-center shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        {/* App logo: icon only (no name) */}
        <button
          type="button"
          onClick={() => setActiveScreen("home")}
          title="CourceLink Home"
          aria-label="CourceLink Home"
          className="w-[30px] h-[30px] rounded-[6px] hover:bg-[#181c24] flex items-center justify-center shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          <CourceLinkLogo size={22} />
        </button>

        {/* Full VS Code Navbar Menu Bar */}
        <VSCodeMenuBar onOpenNewProject={onOpenNewProject} />

        {/* Subtle Project Title + Save State */}
        <div className="hidden xl:flex items-center gap-2 pl-2 ml-1 border-l border-[#232834] min-w-0">
          <span className="font-mono text-[12px] font-medium text-[#8b949e] truncate max-w-[140px]">
            {projectTitle}
          </span>
          {syncConflicts.length > 0 ? (
            <button
              type="button"
              onClick={onOpenNewProject}
              className="text-[11px] text-[#FF7A8A] font-medium shrink-0"
            >
              • Conflict
            </button>
          ) : (
            <span
              className={`text-[11px] shrink-0 ${
                saveStatus === "error"
                  ? "text-[#FF7A8A]"
                  : saveStatus === "unsaved"
                  ? "text-[#F2B441]"
                  : "text-[#72D690]"
              }`}
            >
              {saveStatus === "saving"
                ? "• Saving..."
                : saveStatus === "error"
                ? "• Failed"
                : saveStatus === "unsaved"
                ? "• Unsaved"
                : "• Saved"}
            </span>
          )}
        </div>
      </div>

      {/* Right: Optional SQL Engine Selector + Run Split Icon Button + Stop + Profile */}
      <div className="flex items-center gap-2 shrink-0">
        {isSqlContext && (
          <>
            <select
              value={sqlEngine}
              onChange={(e) => void setSqlEngine(e.target.value as SQLEngineChoice)}
              aria-label="SQL Engine"
              className="h-[30px] px-2 rounded-[6px] bg-[#181c24] border border-[#232834] text-[12px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
            >
              <option value="pglite">PostgreSQL</option>
              <option value="mysql">MySQL</option>
              <option value="sqlite">SQLite</option>
              <option value="duckdb">DuckDB</option>
            </select>

            {activeChallenge && (
              <button
                type="button"
                disabled={isRunningSql}
                onClick={() => void submitChallengeAttempt()}
                className="h-[30px] px-2.5 rounded-[6px] bg-[#72D690] text-[#0a0c10] text-[12px] font-semibold flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Check
              </button>
            )}
          </>
        )}

        {/* Icon-Only Run Button + Dropdown Arrow (Debug | Run Code | Run <Ext> File) */}
        <div ref={runDropdownRef} className="relative flex items-center">
          <div className="flex items-center rounded-[6px] overflow-hidden border border-[#F2B441]/80 bg-[#F2B441]">
            <button
              type="button"
              disabled={(!activeFilePath && !isSqlContext) || (isRunningCode && !debugPaused) || isRunningSql}
              onClick={handlePrimaryPlay}
              title={primaryTitle}
              aria-label={primaryTitle}
              className="h-[30px] w-[34px] flex items-center justify-center text-[#0a0c10] hover:bg-[#f5bf5b] disabled:opacity-50 transition focus-visible:outline-none"
            >
              {(isRunningCode && !debugPaused) || isRunningSql ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : runMode === "debug" ? (
                <Bug className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
            </button>

            <span className="w-[1px] h-[18px] bg-[#0a0c10]/20" />

            <button
              type="button"
              disabled={!activeFilePath && !isSqlContext}
              onClick={() => setRunMenuOpen(!runMenuOpen)}
              title="More Run & Debug Options"
              aria-label="Run Options"
              className="h-[30px] w-[22px] flex items-center justify-center text-[#0a0c10] hover:bg-[#f5bf5b] disabled:opacity-50 transition focus-visible:outline-none"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {runMenuOpen && (
            <div className="absolute right-0 top-full mt-1.5 z-50 w-[265px] py-1.5 rounded-[8px] bg-[#11141a] border border-[#232834] shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setRunMenuOpen(false);
                  setRunMode("debug");
                  void debugActiveFile();
                }}
                className="w-full px-3 py-2 text-left hover:bg-[#181c24] flex items-start gap-2.5 transition"
              >
                <Bug className="w-4 h-4 text-[#F2B441] mt-0.5 shrink-0" />
                <div>
                  <div className="text-[12.5px] font-medium text-[#f0f2f5] flex items-center gap-2">
                    <span>Debug {activeFilePath ? activeFilePath.split("/").pop() : "File"}</span>
                    {runMode === "debug" && (
                      <span className="text-[10px] text-[#F2B441] font-mono">ACTIVE</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#8b949e]">
                    Execute &amp; step line-by-line as written
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRunMenuOpen(false);
                  setRunMode("run_code");
                  void runActiveFile("run_code");
                }}
                className="w-full px-3 py-2 text-left hover:bg-[#181c24] flex items-start gap-2.5 transition"
              >
                <Code2 className="w-4 h-4 text-[#6FA8FF] mt-0.5 shrink-0" />
                <div>
                  <div className="text-[12.5px] font-medium text-[#f0f2f5] flex items-center gap-2">
                    <span>Run Code</span>
                    {runMode === "run_code" && (
                      <span className="text-[10px] text-[#F2B441] font-mono">ACTIVE</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#8b949e]">
                    Run code directly, ignoring extension
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRunMenuOpen(false);
                  setRunMode("run_extension");
                  void runActiveFile("run_extension");
                }}
                className="w-full px-3 py-2 text-left hover:bg-[#181c24] flex items-start gap-2.5 transition"
              >
                <FileCode2 className="w-4 h-4 text-[#72D690] mt-0.5 shrink-0" />
                <div>
                  <div className="text-[12.5px] font-medium text-[#f0f2f5] flex items-center gap-2">
                    <span>{runExtLabel}</span>
                    {runMode === "run_extension" && (
                      <span className="text-[10px] text-[#F2B441] font-mono">ACTIVE</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#8b949e]">
                    Run strictly using file extension
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Stop Button */}
        <button
          type="button"
          disabled={!isBusy}
          onClick={() => void stopExecution()}
          title="Stop execution or debug session (Shift+F5)"
          className={`h-[30px] px-2.5 rounded-[6px] border text-[12px] font-medium flex items-center gap-1.5 transition ${
            isBusy
              ? "bg-[#181c24] border-[#FF7A8A] text-[#FF7A8A] hover:bg-[#232834]"
              : "bg-[#181c24]/60 border-[#232834] text-[#8b949e]/60 cursor-not-allowed"
          }`}
        >
          <Square className="w-3 h-3 fill-current" />
          <span className="hidden sm:inline">Stop</span>
        </button>

        {/* Profile Button */}
        <button
          type="button"
          onClick={() => setActiveScreen("profile")}
          title={user ? `${user.name} — Open Profile` : "Profile"}
          className="w-[30px] h-[30px] rounded-full bg-[#B79CFF] text-[#0a0c10] text-[11px] font-semibold flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          {initials}
        </button>
      </div>
    </header>
  );
}
