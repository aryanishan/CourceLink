"use client";

import React from "react";
import {
  CheckCircle2,
  Code2,
  Database,
  Download,
  FolderPlus,
  Loader2,
  LogOut,
  Play,
  RefreshCw,
  Square,
  Trophy,
} from "lucide-react";
import { exportWorkspaceAsZip } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

interface TopBarProps {
  onOpenNewProject: () => void;
}

export function TopBar({ onOpenNewProject }: TopBarProps) {
  const {
    user,
    logout,
    activeMode,
    setActiveMode,
    projects,
    activeProject,
    loadProject,
    workspaceMode,
    localFolderName,
    files,
    activeFilePath,
    saveStatus,
    saveFile,
    syncWithCloud,
    isRunningCode,
    runActiveFile,
    stopExecution,
    sqlEngine,
    isRunningSql,
    runSqlQuery,
    activeChallenge,
    submitChallengeAttempt,
    setShowChallengePanel,
    challenges,
  } = useIdeStore();

  const solvedCount = challenges.filter((c) => c.solved_by_user).length;
  const workspaceTitle =
    workspaceMode === "local" && localFolderName
      ? localFolderName
      : activeProject?.name || "MyProject";

  return (
    <header className="h-[52px] bg-[#0d1117] border-b border-[#1e2532] px-4 flex items-center justify-between gap-3 select-none shrink-0">
      {/* Left: Gold <> Logo + IDE Editor Title + Workspace / Mode Switch */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <Code2 className="w-5 h-5 text-[#f2c94c]" />
          <span className="text-[15px] font-semibold text-white tracking-tight">
            {activeMode === "code" ? "IDE Editor" : "SQL Lab"}
          </span>
        </div>

        {/* Project / Workspace Selector */}
        <div className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-[#1e2532]">
          {workspaceMode === "local" && localFolderName ? (
            <span className="px-2.5 py-1 rounded-md bg-[#161c28] border border-[#2a3346] text-[12px] text-[#e2e8f0]">
              {localFolderName}
            </span>
          ) : (
            <select
              value={activeProject?.id || ""}
              onChange={(e) => void loadProject(e.target.value)}
              aria-label="Active workspace project"
              className="bg-[#161c28] border border-[#2a3346] text-[#cbd5e1] text-[12px] rounded-md px-2.5 py-1 max-w-[170px] focus:outline-none focus:border-[#f2c94c]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={onOpenNewProject}
            title="New Workspace Project"
            className="p-1.5 rounded-md bg-[#161c28] hover:bg-[#1e2636] border border-[#2a3346] text-[#cbd5e1]"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Compact Code / SQL Lab Toggle */}
        <div className="flex items-center bg-[#141923] border border-[#232b3b] rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setActiveMode("code")}
            className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition ${
              activeMode === "code"
                ? "bg-[#1e2636] text-white"
                : "text-[#8b949e] hover:text-white"
            }`}
          >
            Code
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("sql")}
            className={`px-2.5 py-1 rounded-md text-[12px] font-medium flex items-center gap-1 transition ${
              activeMode === "sql"
                ? "bg-[#1e2636] text-white"
                : "text-[#8b949e] hover:text-white"
            }`}
          >
            <Database className="w-3 h-3" />
            SQL Lab
          </button>
        </div>
      </div>

      {/* Right: Save Pill, Gold Run Button, Sync & Utility Icon Buttons */}
      <div className="flex items-center gap-2 shrink-0">
        {activeMode === "code" ? (
          <>
            <button
              type="button"
              onClick={() => void saveFile()}
              title="Save active file (Ctrl+S)"
              className="h-[34px] px-4 rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-[#2a3346] text-[#e2e8f0] text-[13px] font-medium flex items-center gap-1.5 transition"
            >
              {saveStatus === "saving" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saveStatus === "unsaved" ? "Save*" : "Save"}</span>
            </button>

            {isRunningCode ? (
              <button
                type="button"
                onClick={() => void stopExecution()}
                className="h-[34px] px-4 rounded-lg bg-[#ef4444] hover:bg-[#f87171] text-white text-[13px] font-semibold flex items-center gap-1.5 transition"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                disabled={!activeFilePath}
                onClick={() => void runActiveFile()}
                title="Run active file (Ctrl+Enter)"
                className="h-[34px] px-4 rounded-lg bg-[#f2c94c] hover:bg-[#f6d66d] disabled:opacity-45 text-[#0b0e14] text-[13px] font-semibold flex items-center gap-1.5 transition shadow-sm"
              >
                <span>Run</span>
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>
            )}

            <button
              type="button"
              onClick={() => void syncWithCloud(false)}
              title="Sync workspace with cloud"
              className="w-[34px] h-[34px] rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-[#2a3346] text-[#cbd5e1] flex items-center justify-center transition"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => void exportWorkspaceAsZip(workspaceTitle, files)}
              title="Export Workspace as ZIP"
              className="w-[34px] h-[34px] rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-[#2a3346] text-[#cbd5e1] flex items-center justify-center transition"
            >
              <Download className="w-4 h-4" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowChallengePanel(true)}
              className="h-[34px] px-3 rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-[#2a3346] text-[#e2e8f0] text-[13px] font-medium flex items-center gap-1.5 transition"
            >
              <Trophy className="w-3.5 h-3.5 text-[#f2c94c]" />
              Challenges ({solvedCount}/{challenges.length})
            </button>

            <button
              type="button"
              disabled={isRunningSql}
              onClick={() => void runSqlQuery()}
              className="h-[34px] px-4 rounded-lg bg-[#f2c94c] hover:bg-[#f6d66d] disabled:opacity-45 text-[#0b0e14] text-[13px] font-semibold flex items-center gap-1.5 transition"
            >
              {isRunningSql ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              Run ({sqlEngine === "pglite" ? "PG" : sqlEngine === "duckdb" ? "DuckDB" : "SQLite"})
            </button>

            {activeChallenge && (
              <button
                type="button"
                disabled={isRunningSql}
                onClick={() => void submitChallengeAttempt()}
                className="h-[34px] px-3.5 rounded-lg bg-[#238636] hover:bg-[#2ea043] disabled:opacity-45 text-white text-[13px] font-semibold flex items-center gap-1.5 transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Check
              </button>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => void logout()}
          title={`Signed in as ${user?.name} — Sign out`}
          className="w-[34px] h-[34px] rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-[#2a3346] text-[#8b949e] hover:text-[#f87171] flex items-center justify-center transition"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
