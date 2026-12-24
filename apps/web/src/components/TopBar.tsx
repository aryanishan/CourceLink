"use client";

import React from "react";
import {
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
  const langColor = activeFilePath ? getExtColor(activeFilePath) : "#9BA3C0";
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
    <header className="h-[52px] bg-[#1F2435] border-b border-[#343B55] px-3.5 flex items-center justify-between gap-3 select-none shrink-0">
      {/* Left: Brand/Home + Project Name + Storage + Save State */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="md:hidden p-1.5 rounded-[6px] bg-[#272D42] border border-[#343B55] text-[#E9EBF4]"
          title="Toggle Explorer Drawer"
        >
          <Menu className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setActiveScreen("home")}
          title="Back to CourceLink Home"
          className="flex items-center gap-1.5 shrink-0 rounded-[6px] px-1 py-0.5 hover:bg-[#272D42] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          <CourceLinkLogo size={22} />
          <span className="text-[13px] font-semibold text-[#E9EBF4] hidden sm:inline">
            CourceLink
          </span>
        </button>

        <span className="text-[#343B55] hidden sm:inline">/</span>

        <span className="font-mono text-[13px] font-semibold text-[#E9EBF4] truncate max-w-[160px]">
          {projectTitle}
        </span>

        <span className="px-2 py-0.5 rounded-[999px] bg-[#272D42] border border-[#343B55] text-[11px] text-[#9BA3C0] shrink-0">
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
              className="h-[32px] px-2.5 rounded-[6px] bg-[#272D42] border border-[#343B55] text-[12px] text-[#E9EBF4] focus:outline-none focus:border-[#F2B441]"
            >
              <option value="pglite">PostgreSQL (PGlite)</option>
              <option value="sqlite">SQLite (Isolated)</option>
              <option value="duckdb">DuckDB (WASM)</option>
            </select>

            <button
              type="button"
              onClick={() => setShowChallengePanel(true)}
              className="hidden sm:flex h-[32px] px-2.5 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[12px] text-[#E9EBF4] items-center gap-1.5"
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
              className="h-[32px] px-3.5 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] disabled:opacity-50 text-[#171B28] text-[12px] font-semibold flex items-center gap-1.5 transition"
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
                className="h-[32px] px-3 rounded-[6px] bg-[#72D690] text-[#171B28] text-[12px] font-semibold flex items-center gap-1.5"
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
                className="hidden md:inline-flex items-center px-3 h-[30px] rounded-[6px] bg-[#171B28] border text-[12px] font-medium"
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
              className="h-[32px] px-3.5 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] disabled:opacity-45 text-[#171B28] text-[12px] font-semibold flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9EBF4]"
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
              className="h-[32px] px-3 rounded-[6px] bg-[#272D42] hover:bg-[#313852] disabled:opacity-45 border border-[#343B55] text-[#E9EBF4] text-[12px] font-medium flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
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
                  ? "bg-[#272D42] border-[#FF7A8A] text-[#FF7A8A] hover:bg-[#343B55]"
                  : "bg-[#272D42]/60 border-[#343B55] text-[#9BA3C0]/60 cursor-not-allowed"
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
          className="w-[30px] h-[30px] rounded-full bg-[#B79CFF] text-[#171B28] text-[11px] font-semibold flex items-center justify-center shrink-0 ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          {initials}
        </button>
      </div>
    </header>
  );
}
