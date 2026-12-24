"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Code2,
  Database,
  Download,
  FolderPlus,
  HardDrive,
  Loader2,
  LogOut,
  Play,
  RefreshCw,
  Save,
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

  const [switchingProject, setSwitchingProject] = useState(false);

  const detected = activeFilePath
    ? detectLanguageClient(
        activeFilePath,
        files.map((f) => f.path)
      )
    : null;

  const solvedCount = challenges.filter((c) => c.solved_by_user).length;

  const handleProjectChange = async (id: string) => {
    setSwitchingProject(true);
    try {
      await loadProject(id);
    } finally {
      setSwitchingProject(false);
    }
  };

  return (
    <header className="h-12 bg-[#0f1522] border-b border-slate-800 px-3 flex items-center justify-between gap-3 select-none shrink-0">
      {/* Left: Brand, Project selector, Mode switch */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 pr-2 border-r border-slate-800">
          <div className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-500/40 flex items-center justify-center text-sky-400 font-bold text-xs">
            U
          </div>
          <span className="font-semibold text-xs text-slate-100 hidden sm:inline tracking-tight">
            Universal IDE
          </span>
        </div>

        {/* Workspace Picker */}
        <div className="flex items-center gap-1.5">
          {workspaceMode === "local" && localFolderName ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium">
              <HardDrive className="w-3.5 h-3.5" />
              {localFolderName}
            </span>
          ) : (
            <select
              value={activeProject?.id || ""}
              disabled={switchingProject}
              onChange={(e) => void handleProjectChange(e.target.value)}
              aria-label="Active workspace project"
              className="bg-[#161f30] border border-slate-700/80 text-slate-200 text-xs rounded-md px-2.5 py-1 max-w-[190px] focus:outline-none focus:border-sky-500"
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
            className="p-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/70"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mode Toggle: Code Workspace vs SQL Lab */}
        <div className="flex items-center bg-[#090d16] p-0.5 rounded-lg border border-slate-800 ml-1">
          <button
            type="button"
            onClick={() => setActiveMode("code")}
            className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
              activeMode === "code"
                ? "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Code IDE
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("sql")}
            className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition ${
              activeMode === "sql"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            SQL Lab
          </button>
        </div>
      </div>

      {/* Center: Compact Detected Language / SQL Engine Pill + Primary Run/Stop */}
      <div className="flex items-center gap-2">
        {activeMode === "code" ? (
          <>
            {detected && (
              <div
                title={`Runtime: ${detected.language.runtime_id} (${detected.language.runtime_version})`}
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/70 text-[11px] text-slate-300"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                <span className="font-medium text-slate-100">{detected.language.display_name}</span>
                <span className="text-slate-500">•</span>
                <span className="text-slate-400 font-mono">
                  {detected.language.preferred_engine === "browser_worker"
                    ? "Browser Worker"
                    : detected.language.preferred_engine === "browser_preview"
                    ? "Browser Preview"
                    : detected.language.runnable
                    ? detected.language.runtime_version
                    : "Read/Edit"}
                </span>
                {detected.matched_manifest && (
                  <span className="ml-1 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px]">
                    {detected.matched_manifest}
                  </span>
                )}
              </div>
            )}

            {isRunningCode ? (
              <button
                type="button"
                onClick={() => void stopExecution()}
                className="px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                disabled={!activeFilePath}
                onClick={() => void runActiveFile()}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Run
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setShowChallengePanel(true)}
              className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-medium flex items-center gap-1.5 transition"
            >
              <Trophy className="w-3.5 h-3.5" />
              Challenges ({solvedCount}/{challenges.length})
            </button>

            <button
              type="button"
              disabled={isRunningSql}
              onClick={() => void runSqlQuery()}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              {isRunningSql ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              Run SQL ({sqlEngine === "pglite" ? "PG" : sqlEngine === "duckdb" ? "DuckDB" : "SQLite"})
            </button>

            {activeChallenge && (
              <button
                type="button"
                disabled={isRunningSql}
                onClick={() => void submitChallengeAttempt()}
                className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Check Solution
              </button>
            )}
          </>
        )}
      </div>

      {/* Right: Save / Sync Status, ZIP Export, User */}
      <div className="flex items-center gap-2">
        {activeMode === "code" && (
          <>
            <button
              type="button"
              onClick={() => void saveFile()}
              title="Save current file (Ctrl+S)"
              className="px-2.5 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5"
            >
              {saveStatus === "saving" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
              ) : (
                <Save className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span className="hidden sm:inline">
                {saveStatus === "saving" ? "Saving..." : saveStatus === "unsaved" ? "Unsaved*" : "Saved"}
              </span>
            </button>

            {workspaceMode === "cloud" && activeProject && (
              <button
                type="button"
                onClick={() => void syncWithCloud(false)}
                title="Push & verify optimistic sync with cloud"
                className="p-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                void exportWorkspaceAsZip(activeProject?.name || localFolderName || "workspace", files)
              }
              title="Export Workspace as ZIP"
              className="p-1.5 rounded-md bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
          <span className="hidden lg:inline-flex items-center gap-1 text-xs text-slate-400">
            <Cloud className="w-3.5 h-3.5 text-sky-400" />
            {user?.name}
          </span>
          <button
            type="button"
            onClick={() => void logout()}
            title="Sign out"
            className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-rose-300 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
