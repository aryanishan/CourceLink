"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Cloud,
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

  return (
    <aside className="w-[260px] bg-[#181818] border-r border-[#2b2b2b] flex flex-col shrink-0 min-h-0">
      {activityView === "explorer" && <FileExplorer />}

      {activityView === "sql" && <DatabaseExplorer />}

      {activityView === "search" && (
        <div className="flex-1 flex flex-col min-h-0 select-none">
          <div className="h-[35px] px-4 flex items-center text-[11px] tracking-wider text-[#bbbbbb] uppercase">
            Search
          </div>
          <div className="px-3 pb-2">
            <div className="flex items-center bg-[#2a2a2a] border border-[#3c3c3c] focus-within:border-[#0078d4] px-2 py-1">
              <Search className="w-3.5 h-3.5 text-[#858585] mr-1.5 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across workspace files"
                className="w-full bg-transparent text-[12px] text-[#cccccc] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-1">
            {searchQuery.trim() && searchMatches.length === 0 ? (
              <div className="px-3 py-4 text-[12px] text-[#858585]">No results found.</div>
            ) : (
              searchMatches.map((m, idx) => (
                <button
                  key={`${m.path}-${m.line}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveMode("code");
                    selectFile(m.path);
                  }}
                  className="w-full px-2.5 py-1.5 text-left hover:bg-[#2a2d2e] flex flex-col gap-0.5"
                >
                  <div className="flex items-center gap-1.5 text-[11px] text-[#cccccc]">
                    <FileTypeIcon filename={m.path} />
                    <span className="truncate font-medium">{m.path}</span>
                    <span className="text-[#858585] ml-auto">:{m.line}</span>
                  </div>
                  <code className="text-[11px] font-mono text-[#858585] truncate pl-5">
                    {m.text}
                  </code>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {activityView === "practice" && (
        <div className="flex-1 flex flex-col min-h-0 select-none">
          <div className="h-[35px] px-4 flex items-center justify-between text-[11px] tracking-wider text-[#bbbbbb] uppercase">
            <span>SQL Practice</span>
            <Trophy className="w-3.5 h-3.5 text-[#cca700]" />
          </div>
          <div className="flex-1 overflow-y-auto border-t border-[#2b2b2b] divide-y divide-[#2b2b2b]">
            {challenges.map((c) => {
              const active = activeChallenge?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void selectChallenge(c)}
                  className={`w-full px-3 py-2.5 text-left transition ${
                    active ? "bg-[#04395e] text-white" : "hover:bg-[#2a2d2e] text-[#cccccc]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-semibold text-[#4fc1ff]">
                      {c.difficulty} • {c.topic}
                    </span>
                    {c.solved_by_user && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#89d185] shrink-0" />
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
        <div className="flex-1 flex flex-col min-h-0 select-none">
          <div className="h-[35px] px-4 flex items-center text-[11px] tracking-wider text-[#bbbbbb] uppercase">
            Source & Workspace Sync
          </div>
          <div className="p-3 border-t border-[#2b2b2b] space-y-2">
            <div className="text-[12px] text-[#cccccc] flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#0078d4]" />
              <span>
                Mode: <strong>{workspaceMode === "local" ? "Local Folder" : "Cloud"}</strong>
              </span>
            </div>
            {workspaceMode === "cloud" && activeProject && (
              <button
                type="button"
                onClick={() => void syncWithCloud(false)}
                className="w-full py-1.5 px-3 bg-[#0078d4] hover:bg-[#1a8ad4] text-white text-[12px] font-medium flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Sync All Files
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                void exportWorkspaceAsZip(activeProject?.name || localFolderName || "workspace", files)
              }
              className="w-full py-1.5 px-3 bg-[#2a2a2a] hover:bg-[#333333] border border-[#3c3c3c] text-[#cccccc] text-[12px] flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Export Workspace ZIP
            </button>
          </div>

          <div className="px-3 py-1.5 text-[11px] font-bold uppercase text-[#858585] border-t border-[#2b2b2b]">
            Modified Files ({files.filter((f) => f.dirty).length})
          </div>
          <div className="flex-1 overflow-y-auto">
            {files.filter((f) => f.dirty).length === 0 ? (
              <div className="px-3 py-3 text-[12px] text-[#858585]">All files are saved.</div>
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
                    className="h-[24px] px-3 flex items-center justify-between hover:bg-[#2a2d2e] cursor-pointer text-[12px]"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <FileTypeIcon filename={f.path} />
                      {f.path}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void saveFile(f.path);
                      }}
                      className="text-[11px] text-[#e2c08d] hover:underline"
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
        <div className="flex-1 flex flex-col min-h-0 select-none">
          <div className="h-[35px] px-4 flex items-center text-[11px] tracking-wider text-[#bbbbbb] uppercase">
            Language Registry
          </div>
          <div className="flex-1 overflow-y-auto border-t border-[#2b2b2b] divide-y divide-[#2b2b2b]">
            {CLIENT_LANGUAGE_REGISTRY.map((spec) => (
              <div key={spec.language_id} className="px-3 py-2 space-y-0.5">
                <div className="flex items-center justify-between text-[12px] font-medium text-[#cccccc]">
                  <span>{spec.display_name}</span>
                  <span className="text-[10px] font-mono text-[#4fc1ff]">
                    {spec.supported_extensions.join(" ")}
                  </span>
                </div>
                <div className="text-[10px] text-[#858585] font-mono">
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
