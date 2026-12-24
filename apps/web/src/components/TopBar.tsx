"use client";

import React from "react";
import {
  ArrowLeft,
  Bug,
  CheckCircle2,
  Loader2,
  Menu,
  Play,
  Square,
  Trophy,
} from "lucide-react";
import { CourceLinkLogo } from "@/components/CourceLinkLogo";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { getExtColor } from "@/lib/mockData";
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
    saveStatus,
    syncConflicts,
    isRunningCode,
    isDebugging,
    runActiveFile,
    debugActiveFile,
    stopExecution,
    sqlEngine,
    setSqlEngine,
    isRunningSql,
    runSqlQuery,
    activeChallenge,
    submitChallengeAttempt,
    setShowChallengePanel,
    challenges,
  } = useIdeStore();

  const detected = activeFilePath
    ? detectLanguageClient(
        activeFilePath,
        files.map((f) => f.path)
      )
    : null;

  const isSqlContext = activeMode === "sql" || detected?.language.language_id === "sql";
  const langColor = activeFilePath ? getExtColor(activeFilePath) : "#8b949e";
  const projectTitle =
    workspaceMode === "local" && localFolderName
      ? localFolderName
      : activeProject?.name || "student-grades";
  const storageLabel = workspaceMode === "local" ? "Local" : "Cloud";
  const solvedCount = challenges.filter((c) => c.solved_by_user).length;

  const initials = (user?.name || "YN")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="h-[52px] bg-[#11141a] border-b border-[#232834] px-3.5 flex items-center justify-between gap-3 select-none shrink-0">
      {/* Left: Brand/Home + Project Name + Storage + Save State */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="md:hidden p-1.5 rounded-[6px] bg-[#181c24] border border-[#232834] text-[#f0f2f5]"
          title="Toggle Explorer Drawer"
        >
          <Menu className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => goBack()}
          title="Go back to previous page"
          className="h-[28px] px-2.5 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[12px] font-medium text-[#f0f2f5] flex items-center gap-1.5 shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#F2B441]" />
          <span className="hidden sm:inline">Back</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveScreen("home")}
          title="CourceLink Home"
          className="flex items-center gap-1.5 shrink-0 rounded-[6px] px-1 py-0.5 hover:bg-[#181c24] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          <CourceLinkLogo size={22} />
          <span className="text-[13px] font-semibold text-[#f0f2f5] hidden sm:inline">
            CourceLink
          </span>
        </button>

        <span className="text-[#232834] hidden sm:inline">/</span>

        <span className="font-mono text-[13px] font-semibold text-[#f0f2f5] truncate max-w-[160px]">
          {projectTitle}
        </span>

        <span className="px-2 py-0.5 rounded-[999px] bg-[#181c24] border border-[#232834] text-[11px] text-[#8b949e] shrink-0">
          {storageLabel}
        </span>

        {syncConflicts.length > 0 ? (
          <button
            type="button"
            onClick={onOpenNewProject}
            className="text-[12px] text-[#FF7A8A] font-medium shrink-0"
          >
            • Conflict
          </button>
        ) : (
          <span
            className={`text-[12px] shrink-0 hidden sm:inline ${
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
              ? "• Save failed"
              : saveStatus === "unsaved"
              ? "• Unsaved"
              : "• Saved"}
          </span>
        )}
      </div>

      {/* Right: Detected Language OR SQL Engine Selector, Run, Debug, Stop, Avatar */}
      <div className="flex items-center gap-2 shrink-0">
        {isSqlContext ? (
          <>
            <select
              value={sqlEngine}
              onChange={(e) => void setSqlEngine(e.target.value as SQLEngineChoice)}
              aria-label="SQL Engine"
              className="h-[32px] px-2.5 rounded-[6px] bg-[#181c24] border border-[#232834] text-[12px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
            >
              <option value="pglite">PostgreSQL (PGlite)</option>
              <option value="sqlite">SQLite (Isolated)</option>
              <option value="duckdb">DuckDB (WASM)</option>
            </select>

            <button
              type="button"
              onClick={() => setShowChallengePanel(true)}
              className="hidden sm:flex h-[32px] px-2.5 rounded-[6px] bg-[#181c24] hover:bg-[#313852] border border-[#232834] text-[12px] text-[#f0f2f5] items-center gap-1.5"
            >
              <Trophy className="w-3.5 h-3.5 text-[#F2B441]" />
              <span>
                Practice ({solvedCount}/{challenges.length})
              </span>
            </button>

            <button
              type="button"
              disabled={isRunningSql}
              onClick={() => void runSqlQuery()}
              className="h-[32px] px-3.5 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] disabled:opacity-50 text-[#0a0c10] text-[12px] font-semibold flex items-center gap-1.5 transition"
            >
              {isRunningSql ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>Run</span>
              <span className="font-mono text-[11px] opacity-80 hidden sm:inline">Ctrl Enter</span>
            </button>

            {activeChallenge && (
              <button
                type="button"
                disabled={isRunningSql}
                onClick={() => void submitChallengeAttempt()}
                className="h-[32px] px-3 rounded-[6px] bg-[#72D690] text-[#0a0c10] text-[12px] font-semibold flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Check
              </button>
            )}
          </>
        ) : (
          <>
            {detected && (
              <span
                className="hidden md:inline-flex items-center px-3 h-[30px] rounded-[6px] bg-[#0a0c10] border text-[12px] font-medium"
                style={{ borderColor: langColor, color: langColor }}
              >
                {detected.source === "fallback"
                  ? "Plain text (read/edit)"
                  : `${detected.language.display_name} (auto-detected)`}
              </span>
            )}

            <button
              type="button"
              disabled={!activeFilePath || isRunningCode}
              onClick={() => void runActiveFile()}
              className="h-[32px] px-3.5 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] disabled:opacity-45 text-[#0a0c10] text-[12px] font-semibold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0f2f5]"
            >
              {isRunningCode && !isDebugging ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              <span>Run</span>
              <span className="font-mono text-[11px] opacity-80 hidden sm:inline">Ctrl Enter</span>
            </button>

            <button
              type="button"
              disabled={!activeFilePath || isRunningCode}
              onClick={() => void debugActiveFile()}
              title="Debug active file with breakpoints & variable trace"
              className="h-[32px] px-3 rounded-[6px] bg-[#181c24] hover:bg-[#313852] disabled:opacity-45 border border-[#232834] text-[#f0f2f5] text-[12px] font-medium flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
            >
              {isDebugging ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F2B441]" />
              ) : (
                <Bug className="w-3.5 h-3.5 text-[#F2B441]" />
              )}
              <span className="hidden sm:inline">Debug</span>
            </button>

            <button
              type="button"
              disabled={!isRunningCode}
              onClick={() => void stopExecution()}
              className={`h-[32px] px-3 rounded-[6px] border text-[12px] font-medium flex items-center gap-1.5 transition ${
                isRunningCode
                  ? "bg-[#181c24] border-[#FF7A8A] text-[#FF7A8A] hover:bg-[#232834]"
                  : "bg-[#181c24]/60 border-[#232834] text-[#8b949e]/60 cursor-not-allowed"
              }`}
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setActiveScreen("profile")}
          title={user ? `${user.name} — Open Profile` : "Profile"}
          className="w-[30px] h-[30px] rounded-full bg-[#B79CFF] text-[#0a0c10] text-[11px] font-semibold flex items-center justify-center shrink-0 ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          {initials}
        </button>
      </div>
    </header>
  );
}
