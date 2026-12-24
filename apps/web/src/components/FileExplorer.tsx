"use client";

import React, { useRef, useState } from "react";
import {
  FileCode2,
  FilePlus2,
  FolderOpen,
  Trash2,
  Upload,
} from "lucide-react";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { importWorkspaceFromZip, supportsFileSystemAccess } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

export function FileExplorer() {
  const {
    files,
    activeFilePath,
    selectFile,
    createFile,
    deleteFile,
    openLocalFolder,
    importFilesToProject,
    workspaceMode,
    localFolderName,
  } = useIdeStore();

  const [creating, setCreating] = useState(false);
  const [newFilename, setNewFilename] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const liveDetection = newFilename.trim()
    ? detectLanguageClient(
        newFilename.trim(),
        files.map((f) => f.path)
      )
    : null;

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFilename.trim()) return;
    await createFile(newFilename.trim());
    setNewFilename("");
    setCreating(false);
  };

  const handleOpenFolder = async () => {
    setLocalError(null);
    try {
      await openLocalFolder();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Could not open local folder");
    }
  };

  const handleZipChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const extracted = await importWorkspaceFromZip(file);
      if (extracted.length > 0) {
        await importFilesToProject(file.name.replace(/\.zip$/i, ""), extracted);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "ZIP import failed");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <aside className="w-64 bg-[#0d1320] border-r border-slate-800 flex flex-col shrink-0 select-none">
      <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          {workspaceMode === "local" ? `Local: ${localFolderName}` : "Explorer"}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            title="New file by extension (e.g. app.py, main.cpp, query.sql)"
            className="p-1 rounded hover:bg-slate-800 text-slate-300"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleOpenFolder()}
            title={
              supportsFileSystemAccess()
                ? "Open Local Folder (File System Access API)"
                : "Local folder picker unavailable in this browser; use ZIP import"
            }
            className="p-1 rounded hover:bg-slate-800 text-slate-300"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zipInputRef.current?.click()}
            title="Import ZIP Archive"
            className="p-1 rounded hover:bg-slate-800 text-slate-300"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <input
            ref={zipInputRef}
            type="file"
            accept=".zip"
            onChange={(e) => void handleZipChange(e)}
            className="hidden"
          />
        </div>
      </div>

      {localError && (
        <div className="mx-2 mt-2 p-2 rounded bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300">
          {localError}
        </div>
      )}

      {/* New File by Extension Input */}
      {creating && (
        <form onSubmit={handleCreateSubmit} className="p-2.5 border-b border-slate-800 bg-[#111827] space-y-1.5">
          <input
            type="text"
            autoFocus
            value={newFilename}
            onChange={(e) => setNewFilename(e.target.value)}
            placeholder="e.g. solver.py, Main.java, app.cpp"
            className="w-full px-2.5 py-1.5 rounded bg-[#0b0f17] border border-sky-500/50 text-xs text-white focus:outline-none"
          />
          {liveDetection && (
            <div className="flex items-center justify-between text-[10px] text-slate-400 px-0.5">
              <span>
                Detected:{" "}
                <strong className="text-sky-400">{liveDetection.language.display_name}</strong>
              </span>
              <span className="font-mono text-slate-500">
                {liveDetection.language.runnable ? liveDetection.language.runtime_id : "text"}
              </span>
            </div>
          )}
        </form>
      )}

      {/* File Tree */}
      <div className="flex-1 overflow-y-auto py-1.5 px-1.5 space-y-0.5">
        {files.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-500">
            No files yet. Click <strong>+</strong> to create a file by extension.
          </div>
        ) : (
          files.map((f) => {
            const active = f.path === activeFilePath;
            const det = detectLanguageClient(f.path);
            return (
              <div
                key={f.path}
                onClick={() => selectFile(f.path)}
                className={`group flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer transition ${
                  active
                    ? "bg-sky-500/15 text-sky-200 border border-sky-500/30"
                    : "text-slate-300 hover:bg-slate-800/70 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  <span className="truncate font-mono text-[12px]">{f.path}</span>
                  {f.dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] text-slate-500 group-hover:hidden">
                    {det.language.language_id}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteFile(f.path);
                    }}
                    title="Delete file"
                    className="hidden group-hover:inline-flex p-0.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer note */}
      <div className="px-3 py-2 border-t border-slate-800 text-[10px] text-slate-500 leading-snug">
        Create files by extension (<code>.py</code>, <code>.cpp</code>, <code>.java</code>, <code>.js</code>,{" "}
        <code>.go</code>, <code>.html</code>, <code>.sql</code>) to auto-provision runtimes.
      </div>
    </aside>
  );
}
