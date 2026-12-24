"use client";

import React, { useMemo, useState } from "react";
import { Bug, Cloud, Download, Play, RefreshCw, Search, Trash2, X } from "lucide-react";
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

  const activeBps = activeFilePath ? breakpoints[activeFilePath] || [] : [];

  const innerContent =
    activityView === "explorer" ? (
      <FileExplorer />
    ) : activityView === "sql" ? (
      <DatabaseExplorer />
    ) : (
      <div className="flex-1 flex flex-col min-h-0 select-none bg-[#1F2435]">
        {activityView === "search" && (
          <>
            <div className="h-[40px] px-3.5 flex items-center justify-between border-b border-[#343B55]">
              <span className="text-[13px] font-semibold text-[#E9EBF4]">Search</span>
            </div>
            <div className="p-2.5 border-b border-[#343B55]">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] bg-[#171B28] border border-[#343B55] focus-within:border-[#F2B441]">
                <Search className="w-3.5 h-3.5 text-[#9BA3C0] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search across files..."
                  className="w-full bg-transparent text-[12px] text-[#E9EBF4] placeholder-[#9BA3C0]/60 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {searchQuery.trim() && searchMatches.length === 0 ? (
                <div className="px-2 py-4 text-[12px] text-[#9BA3C0]">No matches found.</div>
              ) : (
                searchMatches.map((m, idx) => (
                  <button
                    key={`${m.path}-${m.line}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveMode("code");
                      selectFile(m.path);
                    }}
                    className="w-full px-2 py-1.5 rounded-[6px] text-left hover:bg-[#272D42] flex flex-col gap-0.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#E9EBF4]">
                      <span className="truncate">{m.path}</span>
                      <span className="text-[#F2B441]">:{m.line}</span>
                    </div>
                    <code className="text-[11px] text-[#9BA3C0] truncate">{m.text}</code>
                  </button>
                ))
              )}
            </div>
          </>
        )}

        {activityView === "debug" && (
          <>
            <div className="h-[40px] px-3.5 flex items-center justify-between border-b border-[#343B55]">
              <span className="text-[13px] font-semibold text-[#E9EBF4] flex items-center gap-2">
                <Bug className="w-4 h-4 text-[#F2B441]" />
                Run & Debug
              </span>
            </div>
            <div className="p-3 border-b border-[#343B55] space-y-2.5">
              <button
                type="button"
                disabled={!activeFilePath || isRunningCode}
                onClick={() => void debugActiveFile()}
                className="w-full py-2 px-3 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] disabled:opacity-45 text-[#171B28] text-[12px] font-semibold flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Debug {activeFilePath || "File"}
              </button>
              <p className="text-[11px] text-[#9BA3C0] leading-relaxed">
                Click the left line margin in the editor to toggle breakpoints, then run Debug to inspect trace steps &amp; local variables.
              </p>
            </div>

            <div className="px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#9BA3C0]">
              Breakpoints ({activeBps.length})
            </div>
            <div className="flex-1 overflow-y-auto px-2 space-y-1">
              {activeBps.length === 0 ? (
                <div className="px-2 py-2 text-[12px] text-[#9BA3C0]">
                  No breakpoints set — Debug will capture line-by-line execution trace.
                </div>
              ) : (
                activeBps.map((ln) => (
                  <div
                    key={ln}
                    className="px-2.5 py-1.5 rounded-[6px] bg-[#171B28] border border-[#343B55] flex items-center justify-between text-[12px] font-mono"
                  >
                    <span className="flex items-center gap-2 text-[#E9EBF4]">
                      <span className="w-2 h-2 rounded-full bg-[#FF7A8A]" />
                      {activeFilePath}:{ln}
                    </span>
                    <button
                      type="button"
                      onClick={() => activeFilePath && toggleBreakpoint(activeFilePath, ln)}
                      className="text-[#9BA3C0] hover:text-[#FF7A8A]"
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
            <div className="h-[40px] px-3.5 flex items-center border-b border-[#343B55]">
              <span className="text-[13px] font-semibold text-[#E9EBF4]">Workspace &amp; Runtimes</span>
            </div>
            <div className="p-3 border-b border-[#343B55] space-y-2">
              {workspaceMode === "cloud" && activeProject && (
                <button
                  type="button"
                  onClick={() => void syncWithCloud(false)}
                  className="w-full py-1.5 px-3 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[12px] text-[#E9EBF4] flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Sync with Cloud
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  void exportWorkspaceAsZip(activeProject?.name || localFolderName || "workspace", files)
                }
                className="w-full py-1.5 px-3 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[12px] text-[#E9EBF4] flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Export Workspace ZIP
              </button>
              <div className="text-[11px] text-[#9BA3C0] flex items-center gap-1.5 pt-1">
                <Cloud className="w-3.5 h-3.5 text-[#6FA8FF]" />
                Storage: {workspaceMode === "local" ? "Local Folder" : "Cloud"}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {CLIENT_LANGUAGE_REGISTRY.map((spec) => (
                <div key={spec.language_id} className="p-2 rounded-[6px] bg-[#171B28] border border-[#343B55]">
                  <div className="flex items-center justify-between text-[12px] font-medium text-[#E9EBF4]">
                    <span>{spec.display_name}</span>
                    <span
                      className="font-mono text-[10px]"
                      style={{ color: getExtColor(spec.supported_extensions[0] || ".txt") }}
                    >
                      {getExtLabel(spec.supported_extensions[0] || ".txt")}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-[#9BA3C0] mt-0.5">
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
      <aside className="hidden md:flex w-[236px] bg-[#1F2435] border-r border-[#343B55] flex-col shrink-0 min-h-0">
        {innerContent}
      </aside>

      {/* Mobile (<900px) Slide-Over Drawer */}
      <div className="md:hidden fixed inset-0 z-40 flex">
        <div
          className="fixed inset-0 bg-black/50"
          onClick={() => setSidebarOpen(false)}
        />
        <aside className="relative z-50 w-[260px] max-w-[80vw] h-full bg-[#1F2435] border-r border-[#343B55] flex flex-col">
          <div className="px-3 py-2 border-b border-[#343B55] flex justify-end">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="p-1 text-[#9BA3C0] hover:text-[#E9EBF4]"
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
