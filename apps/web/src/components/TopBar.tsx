"use client";

import React from "react";
import {
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  Download,
  FolderPlus,
  Loader2,
  LogOut,
  PanelBottom,
  PanelLeft,
  Play,
  RefreshCw,
  Search,
  Square,
  Trophy,
} from "lucide-react";
import { detectLanguageClient } from "@/lib/languageRegistry";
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
    sidebarOpen,
    setSidebarOpen,
    bottomCollapsed,
    setBottomCollapsed,
    setCommandPaletteOpen,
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
      : activeProject?.name || "Workspace";

  const detected = activeFilePath
    ? detectLanguageClient(
        activeFilePath,
        files.map((f) => f.path)
      )
    : null;

  return (
    <header className="h-[46px] bg-[#0d1117] border-b border-[#1e2532] px-3 flex items-center justify-between gap-3 select-none shrink-0">
      {/* Left: Brand + Workspace Picker + Code/SQL Mode */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 shrink-0 pr-1">
          <div className="w-7 h-7 rounded-lg bg-[#f2c94c]/15 border border-[#f2c94c]/40 flex items-center justify-center">
            <Code2 className="w-4 h-4 text-[#f2c94c]" />
          </div>
          <span className="text-[14px] font-semibold text-white tracking-tight hidden sm:inline">
            Universal IDE
          </span>
        </div>

        <div className="hidden md:flex items-center gap-1.5 pl-2 border-l border-[#1e2532]">
          {workspaceMode === "local" && localFolderName ? (
            <span className="px-2.5 py-1 rounded-md bg-[#161c28] border border-[#2a3346] text-[12px] text-[#e2e8f0]">
              {localFolderName}
            </span>
          ) : (
            <select
              value={activeProject?.id || ""}
              onChange={(e) => void loadProject(e.target.value)}
              aria-label="Active workspace project"
              className="bg-[#141923] border border-[#232b3b] text-[#cbd5e1] text-[12px] rounded-md px-2 py-1 max-w-[165px] focus:outline-none focus:border-[#38bdf8]"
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
            title="New Cloud Workspace"
            className="p-1.5 rounded-md bg-[#141923] hover:bg-[#1e2636] border border-[#232b3b] text-[#94a3b8] hover:text-white"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center bg-[#141923] border border-[#232b3b] rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setActiveMode("code")}
            className={`px-2.5 py-0.5 rounded-md text-[12px] font-medium transition ${
              activeMode === "code"
                ? "bg-[#1e293b] text-white"
                : "text-[#64748b] hover:text-white"
            }`}
          >
            Code
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("sql")}
            className={`px-2.5 py-0.5 rounded-md text-[12px] font-medium flex items-center gap-1 transition ${
              activeMode === "sql"
                ? "bg-[#1e293b] text-[#38bdf8]"
                : "text-[#64748b] hover:text-white"
            }`}
          >
            <Database className="w-3 h-3" />
            SQL Lab
          </button>
        </div>
      </div>

      {/* Center: Quick Open Command Pill + Signature Auto-Runtime Capsule */}
      <div className="hidden lg:flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          title="Quick Open & Commands (Ctrl+P)"
          className="h-[28px] w-[220px] px-2.5 rounded-lg bg-[#141923] hover:bg-[#19202d] border border-[#232b3b] text-[12px] text-[#94a3b8] flex items-center justify-between transition"
        >
          <span className="flex items-center gap-1.5 truncate">
            <Search className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
            <span className="truncate">{workspaceTitle}</span>
          </span>
          <kbd className="text-[10px] text-[#64748b] font-mono">Ctrl+P</kbd>
        </button>

        {activeMode === "code" && detected && (
          <div
            title={`Auto-resolved runtime: ${detected.language.runtime_id}`}
            className="h-[28px] px-2.5 rounded-lg bg-[#111927] border border-[#1e2f48] text-[11px] flex items-center gap-1.5"
          >
            <Cpu className="w-3 h-3 text-[#38bdf8]" />
            <span className="text-[#94a3b8]">Auto:</span>
            <span className="text-[#e2e8f0] font-medium">{detected.language.display_name}</span>
            <span className="text-[#475569]">•</span>
            <span className="text-[#38bdf8] font-mono">
              {detected.language.preferred_engine === "browser_worker"
                ? "Browser Worker"
                : detected.language.preferred_engine === "browser_preview"
                ? "Sandbox Preview"
                : detected.language.runnable
                ? detected.language.runtime_version
                : "Read/Edit"}
            </span>
          </div>
        )}
      </div>

      {/* Right: Save, Gold Run CTA, Layout Toggles, Sync & Account */}
      <div className="flex items-center gap-1.5 shrink-0">
        {activeMode === "code" ? (
          <>
            <button
              type="button"
              onClick={() => void saveFile()}
              title="Save active file (Ctrl+S)"
              className="h-[30px] px-3 rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-[#2a3346] text-[#e2e8f0] text-[12px] font-medium flex items-center gap-1.5 transition"
            >
              {saveStatus === "saving" && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>{saveStatus === "unsaved" ? "Save*" : "Save"}</span>
            </button>

            {isRunningCode ? (
              <button
                type="button"
                onClick={() => void stopExecution()}
                className="h-[30px] px-3.5 rounded-lg bg-[#ef4444] hover:bg-[#f87171] text-white text-[12px] font-semibold flex items-center gap-1.5 transition"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                disabled={!activeFilePath}
                onClick={() => void runActiveFile()}
                title="Run active file (Ctrl+Enter)"
                className="h-[30px] px-3.5 rounded-lg bg-[#f2c94c] hover:bg-[#f6d66d] disabled:opacity-45 text-[#0b0e14] text-[12px] font-semibold flex items-center gap-1.5 transition shadow-sm"
              >
                <span>Run</span>
                <Play className="w-3 h-3 fill-current" />
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowChallengePanel(true)}
              className="h-[30px] px-2.5 rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-[#2a3346] text-[#e2e8f0] text-[12px] font-medium flex items-center gap-1.5 transition"
            >
              <Trophy className="w-3.5 h-3.5 text-[#f2c94c]" />
              <span className="hidden sm:inline">Challenges</span> ({solvedCount}/{challenges.length})
            </button>

            <button
              type="button"
              disabled={isRunningSql}
              onClick={() => void runSqlQuery()}
              className="h-[30px] px-3.5 rounded-lg bg-[#f2c94c] hover:bg-[#f6d66d] disabled:opacity-45 text-[#0b0e14] text-[12px] font-semibold flex items-center gap-1.5 transition"
            >
              {isRunningSql ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Play className="w-3 h-3 fill-current" />
              )}
              Run ({sqlEngine === "pglite" ? "PG" : sqlEngine === "duckdb" ? "DuckDB" : "SQLite"})
            </button>

            {activeChallenge && (
              <button
                type="button"
                disabled={isRunningSql}
                onClick={() => void submitChallengeAttempt()}
                className="h-[30px] px-3 rounded-lg bg-[#238636] hover:bg-[#2ea043] disabled:opacity-45 text-white text-[12px] font-semibold flex items-center gap-1.5 transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Check
              </button>
            )}
          </>
        )}

        <div className="hidden sm:flex items-center gap-1 pl-1.5 ml-0.5 border-l border-[#1e2532]">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title="Toggle Side Bar (Ctrl+B)"
            className={`p-1.5 rounded-md hover:bg-[#161c28] ${
              sidebarOpen ? "text-[#e2e8f0]" : "text-[#64748b]"
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setBottomCollapsed(!bottomCollapsed)}
            title="Toggle Output Panel (Ctrl+J)"
            className={`p-1.5 rounded-md hover:bg-[#161c28] ${
              !bottomCollapsed ? "text-[#e2e8f0]" : "text-[#64748b]"
            }`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void syncWithCloud(false)}
            title="Sync Workspace"
            className="p-1.5 rounded-md hover:bg-[#161c28] text-[#94a3b8] hover:text-white"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void exportWorkspaceAsZip(workspaceTitle, files)}
            title="Export ZIP"
            className="p-1.5 rounded-md hover:bg-[#161c28] text-[#94a3b8] hover:text-white"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          title={`Signed in as ${user?.name} — Sign out`}
          className="p-1.5 rounded-md hover:bg-[#161c28] text-[#64748b] hover:text-[#f87171]"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}
