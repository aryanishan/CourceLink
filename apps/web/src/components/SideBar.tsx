"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Cpu,
  Download,
  RefreshCw,
  Search,
  Trophy,
} from "lucide-react";
import { DatabaseExplorer } from "@/components/DatabaseExplorer";
import { FileExplorer } from "@/components/FileExplorer";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { CLIENT_LANGUAGE_REGISTRY } from "@/lib/languageRegistry";
import { exportWorkspaceAsZip } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

export function SideBar() {
  const {
    sidebarOpen,
    activityView,
    files,
    selectFile,
    setActiveMode,
    challenges,
    selectChallenge,
    activeChallenge,
    activeProject,
    localFolderName,
    workspaceMode,
    syncWithCloud,
    saveFile,
  } = useIdeStore();

  const [searchQuery, setSearchQuery] = useState("");

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { path: string; line: number; text: string }[] = [];
    for (const f of files) {
      const lines = f.content.split(/\r?\n/);
      lines.forEach((lineText, idx) => {
        if (lineText.toLowerCase().includes(q)) {
          results.push({ path: f.path, line: idx + 1, text: lineText.trim() });
        }
      });
    }
    return results.slice(0, 80);
  }, [files, searchQuery]);

  if (!sidebarOpen) return null;

  if (activityView === "explorer") {
    return <FileExplorer />;
  }

  if (activityView === "sql") {
    return <DatabaseExplorer />;
  }

  return (
    <aside className="w-64 bg-[#0d1117] border-r border-[#1e2532] flex flex-col shrink-0 min-h-0 select-none">
      {activityView === "search" && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="h-[42px] px-3.5 flex items-center gap-2 text-[13px] font-medium text-[#e2e8f0] border-b border-[#1e2532]">
            <Search className="w-4 h-4 text-[#94a3b8]" />
            <span>Global Search</span>
          </div>
          <div className="p-3">
            <div className="flex items-center gap-2 bg-[#141923] border border-[#232b3b] focus-within:border-[#38bdf8] rounded-lg px-2.5 py-1.5">
              <Search className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across all files..."
                className="w-full bg-transparent text-[12px] text-[#e2e8f0] placeholder-[#64748b] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-1">
            {searchQuery.trim() && searchMatches.length === 0 ? (
              <div className="px-2 py-4 text-[12px] text-[#64748b]">No matches found.</div>
            ) : (
              searchMatches.map((m, idx) => (
                <button
                  key={`${m.path}-${m.line}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveMode("code");
                    selectFile(m.path);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-md text-left hover:bg-[#161c28] flex flex-col gap-0.5 transition"
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-[#e2e8f0]">
                    <FileTypeIcon filename={m.path} />
                    <span className="truncate font-medium">{m.path}</span>
                    <span className="text-[#38bdf8] ml-auto font-mono">:{m.line}</span>
                  </div>
                  <code className="text-[11px] font-mono text-[#64748b] truncate pl-5">
                    {m.text}
                  </code>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {activityView === "practice" && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="h-[42px] px-3.5 flex items-center justify-between text-[13px] font-medium text-[#e2e8f0] border-b border-[#1e2532]">
            <span className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#f2c94c]" />
              SQL Practice
            </span>
            <span className="text-[11px] text-[#8b949e]">
              {challenges.filter((c) => c.solved_by_user).length}/{challenges.length}
            </span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {challenges.map((c) => {
              const active = activeChallenge?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void selectChallenge(c)}
                  className={`w-full p-2.5 rounded-lg border text-left transition ${
                    active
                      ? "bg-[#1a2744]/85 border-[#38bdf8]/50 text-white"
                      : "bg-[#111620] border-[#1e2532] hover:border-[#2a3346] text-[#cbd5e1]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-semibold text-[#38bdf8]">
                      {c.difficulty} • {c.topic}
                    </span>
                    {c.solved_by_user && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#3fb950] shrink-0" />
                    )}
                  </div>
                  <div className="text-[12px] font-medium mt-0.5">{c.title}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activityView === "sync" && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="h-[42px] px-3.5 flex items-center gap-2 text-[13px] font-medium text-[#e2e8f0] border-b border-[#1e2532]">
            <Cloud className="w-4 h-4 text-[#38bdf8]" />
            <span>Workspace Sync</span>
          </div>
          <div className="p-3 border-b border-[#1e2532] space-y-2">
            <div className="text-[12px] text-[#94a3b8]">
              Storage:{" "}
              <span className="text-[#e2e8f0] font-medium">
                {workspaceMode === "local" ? "Local Folder" : "Cloud Workspace"}
              </span>
            </div>
            {workspaceMode === "cloud" && activeProject && (
              <button
                type="button"
                onClick={() => void syncWithCloud(false)}
                className="w-full py-1.5 px-3 rounded-lg bg-[#f2c94c] hover:bg-[#f6d66d] text-[#0b0e14] text-[12px] font-semibold flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Sync All Files
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                void exportWorkspaceAsZip(activeProject?.name || localFolderName || "workspace", files)
              }
              className="w-full py-1.5 px-3 rounded-lg bg-[#161c28] hover:bg-[#1e2636] border border-[#2a3346] text-[#e2e8f0] text-[12px] flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export ZIP
            </button>
          </div>

          <div className="px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748b]">
            Unsaved Files ({files.filter((f) => f.dirty).length})
          </div>
          <div className="flex-1 overflow-y-auto px-2 space-y-0.5">
            {files.filter((f) => f.dirty).length === 0 ? (
              <div className="px-2 py-2 text-[12px] text-[#64748b]">All changes saved.</div>
            ) : (
              files
                .filter((f) => f.dirty)
                .map((f) => (
                  <div
                    key={f.path}
                    onClick={() => {
                      setActiveMode("code");
                      selectFile(f.path);
                    }}
                    className="h-[28px] px-2 rounded-md flex items-center justify-between hover:bg-[#161c28] cursor-pointer text-[12px]"
                  >
                    <span className="flex items-center gap-1.5 truncate text-[#e2e8f0]">
                      <FileTypeIcon filename={f.path} />
                      {f.path}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void saveFile(f.path);
                      }}
                      className="text-[11px] text-[#f2c94c] hover:underline"
                    >
                      Save
                    </button>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {activityView === "settings" && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="h-[42px] px-3.5 flex items-center gap-2 text-[13px] font-medium text-[#e2e8f0] border-b border-[#1e2532]">
            <Cpu className="w-4 h-4 text-[#38bdf8]" />
            <span>Runtime Registry</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {CLIENT_LANGUAGE_REGISTRY.map((spec) => (
              <div
                key={spec.language_id}
                className="p-2 rounded-lg bg-[#111620] border border-[#1e2532] space-y-0.5"
              >
                <div className="flex items-center justify-between text-[12px] font-medium text-[#e2e8f0]">
                  <span>{spec.display_name}</span>
                  <span className="text-[10px] font-mono text-[#38bdf8]">
                    {spec.supported_extensions.join(" ")}
                  </span>
                </div>
                <div className="text-[10px] text-[#64748b] font-mono">
                  {spec.runtime_id} ({spec.runtime_version})
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
