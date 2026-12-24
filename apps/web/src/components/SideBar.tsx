"use client";

import React, { useMemo, useState } from "react";
import {
  Bug,
  Cloud,
  Download,
  FlaskConical,
  GitBranch,
  Play,
  RefreshCw,
  Replace,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { DatabaseExplorer } from "@/components/DatabaseExplorer";
import { FileExplorer } from "@/components/FileExplorer";
import { CLIENT_LANGUAGE_REGISTRY } from "@/lib/languageRegistry";
import { getExtColor, getExtLabel } from "@/lib/mockData";
import { exportWorkspaceAsZip } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

export function SideBar() {
  const {
    sidebarOpen,
    setSidebarOpen,
    activityView,
    files,
    activeFilePath,
    selectFile,
    setActiveMode,
    activeProject,
    localFolderName,
    workspaceMode,
    syncWithCloud,
    breakpoints,
    toggleBreakpoint,
    debugActiveFile,
    isRunningCode,
    searchReplaceOpen,
    setSearchReplaceOpen,
    replaceInFiles,
    challenges,
    selectChallenge,
    setShowChallengePanel,
  } = useIdeStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");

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

  const activeBps = activeFilePath ? breakpoints[activeFilePath] || [] : [];

  const innerContent =
    activityView === "explorer" ? (
      <FileExplorer />
    ) : activityView === "sql" ? (
      <DatabaseExplorer />
    ) : (
      <div className="flex-1 flex flex-col min-h-0 select-none bg-[#11141a]">
        {activityView === "search" && (
          <>
            <div className="h-[40px] px-3.5 flex items-center justify-between border-b border-[#232834]">
              <span className="text-[13px] font-semibold text-[#f0f2f5]">Search</span>
              <button
                type="button"
                onClick={() => setSearchReplaceOpen(!searchReplaceOpen)}
                title="Toggle Replace in Files"
                className={`p-1 rounded hover:bg-[#181c24] ${searchReplaceOpen ? "text-[#F2B441]" : "text-[#8b949e]"}`}
              >
                <Replace className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-2.5 border-b border-[#232834] space-y-2">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] bg-[#0a0c10] border border-[#232834] focus-within:border-[#F2B441]">
                <Search className="w-3.5 h-3.5 text-[#8b949e] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search across files..."
                  className="w-full bg-transparent text-[12px] text-[#f0f2f5] placeholder-[#8b949e]/60 focus:outline-none"
                />
              </div>
              {searchReplaceOpen && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={replaceQuery}
                    onChange={(e) => setReplaceQuery(e.target.value)}
                    placeholder="Replace with..."
                    className="flex-1 px-2.5 py-1.5 rounded-[6px] bg-[#0a0c10] border border-[#232834] focus:border-[#F2B441] text-[12px] text-[#f0f2f5] placeholder-[#8b949e]/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => replaceInFiles(searchQuery, replaceQuery)}
                    disabled={!searchQuery}
                    className="px-2 py-1.5 rounded-[6px] bg-[#F2B441] disabled:opacity-45 text-[#0a0c10] text-[11px] font-semibold"
                  >
                    All
                  </button>
                </div>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {searchQuery.trim() && searchMatches.length === 0 ? (
                <div className="px-2 py-4 text-[12px] text-[#8b949e]">No matches found.</div>
              ) : (
                searchMatches.map((m, idx) => (
                  <button
                    key={`${m.path}-${m.line}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveMode("code");
                      selectFile(m.path);
                    }}
                    className="w-full px-2 py-1.5 rounded-[6px] text-left hover:bg-[#181c24] flex flex-col gap-0.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#f0f2f5]">
                      <span className="truncate">{m.path}</span>
                      <span className="text-[#F2B441]">:{m.line}</span>
                    </div>
                    <code className="text-[11px] text-[#8b949e] truncate">{m.text}</code>
                  </button>
                ))
              )}
            </div>
          </>
        )}

        {activityView === "scm" && (
          <>
            <div className="h-[40px] px-3.5 flex items-center border-b border-[#232834]">
              <span className="text-[13px] font-semibold text-[#f0f2f5] flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#F2B441]" />
                Source Control
              </span>
            </div>
            <div className="p-3 border-b border-[#232834] space-y-2">
              {workspaceMode === "cloud" && activeProject ? (
                <button
                  type="button"
                  onClick={() => void syncWithCloud(false)}
                  className="w-full py-1.5 px-3 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] text-[12px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Commit &amp; Sync Cloud
                </button>
              ) : (
                <div className="text-[11px] text-[#8b949e]">Local folder mode active</div>
              )}
            </div>
            <div className="px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#8b949e]">
              Modified Files ({files.filter((f) => f.dirty).length})
            </div>
            <div className="flex-1 overflow-y-auto px-2 space-y-1">
              {files.filter((f) => f.dirty).length === 0 ? (
                <div className="px-2 py-2 text-[12px] text-[#8b949e]">
                  Working tree clean. No pending changes.
                </div>
              ) : (
                files
                  .filter((f) => f.dirty)
                  .map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => selectFile(f.path)}
                      className="w-full px-2.5 py-1.5 rounded-[6px] hover:bg-[#181c24] text-left flex items-center justify-between text-[12px] font-mono text-[#f0f2f5]"
                    >
                      <span className="truncate">{f.path}</span>
                      <span className="text-[#F2B441] font-bold">M</span>
                    </button>
                  ))
              )}
            </div>
          </>
        )}

        {activityView === "testing" && (
          <>
            <div className="h-[40px] px-3.5 flex items-center justify-between border-b border-[#232834]">
              <span className="text-[13px] font-semibold text-[#f0f2f5] flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-[#72D690]" />
                Testing &amp; Practice
              </span>
            </div>
            <div className="p-3 border-b border-[#232834]">
              <button
                type="button"
                onClick={() => setShowChallengePanel(true)}
                className="w-full py-1.5 px-3 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] text-[12px] font-semibold"
              >
                Open Challenge Browser ({challenges.length})
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {challenges.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => void selectChallenge(ch)}
                  className="w-full px-2.5 py-2 rounded-[6px] bg-[#0a0c10] hover:bg-[#181c24] border border-[#232834] text-left space-y-0.5"
                >
                  <div className="flex items-center justify-between text-[12px] font-medium text-[#f0f2f5]">
                    <span className="truncate">{ch.title}</span>
                    {ch.solved_by_user && <span className="text-[10px] text-[#72D690]">PASS</span>}
                  </div>
                  <div className="text-[10px] text-[#8b949e]">
                    {ch.difficulty} • {ch.topic}
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {activityView === "debug" && (
          <>
            <div className="h-[40px] px-3.5 flex items-center justify-between border-b border-[#232834]">
              <span className="text-[13px] font-semibold text-[#f0f2f5] flex items-center gap-2">
                <Bug className="w-4 h-4 text-[#F2B441]" />
                Run & Debug
              </span>
            </div>
            <div className="p-3 border-b border-[#232834] space-y-2.5">
              <button
                type="button"
                disabled={!activeFilePath || isRunningCode}
                onClick={() => void debugActiveFile()}
                className="w-full py-2 px-3 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] disabled:opacity-45 text-[#0a0c10] text-[12px] font-semibold flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Debug {activeFilePath || "File"}
              </button>
              <p className="text-[11px] text-[#8b949e] leading-relaxed">
                Click the left line margin in the editor to toggle breakpoints, then run Debug to inspect trace steps &amp; local variables.
              </p>
            </div>

            <div className="px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#8b949e]">
              Breakpoints ({activeBps.length})
            </div>
            <div className="flex-1 overflow-y-auto px-2 space-y-1">
              {activeBps.length === 0 ? (
                <div className="px-2 py-2 text-[12px] text-[#8b949e]">
                  No breakpoints set — Debug will capture line-by-line execution trace.
                </div>
              ) : (
                activeBps.map((ln) => (
                  <div
                    key={ln}
                    className="px-2.5 py-1.5 rounded-[6px] bg-[#0a0c10] border border-[#232834] flex items-center justify-between text-[12px] font-mono"
                  >
                    <span className="flex items-center gap-2 text-[#f0f2f5]">
                      <span className="w-2 h-2 rounded-full bg-[#FF7A8A]" />
                      {activeFilePath}:{ln}
                    </span>
                    <button
                      type="button"
                      onClick={() => activeFilePath && toggleBreakpoint(activeFilePath, ln)}
                      className="text-[#8b949e] hover:text-[#FF7A8A]"
                      title="Remove breakpoint"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {activityView === "settings" && (
          <>
            <div className="h-[40px] px-3.5 flex items-center border-b border-[#232834]">
              <span className="text-[13px] font-semibold text-[#f0f2f5]">Workspace &amp; Runtimes</span>
            </div>
            <div className="p-3 border-b border-[#232834] space-y-2">
              {workspaceMode === "cloud" && activeProject && (
                <button
                  type="button"
                  onClick={() => void syncWithCloud(false)}
                  className="w-full py-1.5 px-3 rounded-[6px] bg-[#181c24] hover:bg-[#313852] border border-[#232834] text-[12px] text-[#f0f2f5] flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Sync with Cloud
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  void exportWorkspaceAsZip(activeProject?.name || localFolderName || "workspace", files)
                }
                className="w-full py-1.5 px-3 rounded-[6px] bg-[#181c24] hover:bg-[#313852] border border-[#232834] text-[12px] text-[#f0f2f5] flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Export Workspace ZIP
              </button>
              <div className="text-[11px] text-[#8b949e] flex items-center gap-1.5 pt-1">
                <Cloud className="w-3.5 h-3.5 text-[#6FA8FF]" />
                Storage: {workspaceMode === "local" ? "Local Folder" : "Cloud"}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {CLIENT_LANGUAGE_REGISTRY.map((spec) => (
                <div key={spec.language_id} className="p-2 rounded-[6px] bg-[#0a0c10] border border-[#232834]">
                  <div className="flex items-center justify-between text-[12px] font-medium text-[#f0f2f5]">
                    <span>{spec.display_name}</span>
                    <span
                      className="font-mono text-[10px]"
                      style={{ color: getExtColor(spec.supported_extensions[0] || ".txt") }}
                    >
                      {getExtLabel(spec.supported_extensions[0] || ".txt")}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-[#8b949e] mt-0.5">
                    {spec.runtime_id}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );

  return (
    <>
      {/* Desktop 236px Side Bar */}
      <aside className="hidden md:flex w-[236px] bg-[#11141a] border-r border-[#232834] flex-col shrink-0 min-h-0">
        {innerContent}
      </aside>

      {/* Mobile (<900px) Slide-Over Drawer */}
      <div className="md:hidden fixed inset-0 z-40 flex">
        <div
          className="fixed inset-0 bg-black/50"
          onClick={() => setSidebarOpen(false)}
        />
        <aside className="relative z-50 w-[260px] max-w-[80vw] h-full bg-[#11141a] border-r border-[#232834] flex flex-col">
          <div className="px-3 py-2 border-b border-[#232834] flex justify-end">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="p-1 text-[#8b949e] hover:text-[#f0f2f5]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {innerContent}
        </aside>
      </div>
    </>
  );
}
