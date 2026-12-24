"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { getExtColor, getExtLabel } from "@/lib/mockData";
import { useIdeStore } from "@/store/useIdeStore";

export function FileExplorer() {
  const {
    files,
    activeFilePath,
    selectFile,
    createFile,
    renameFile,
    deleteFile,
  } = useIdeStore();

  const [creating, setCreating] = useState(false);
  const [newFilename, setNewFilename] = useState("");
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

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

  const handleRenameSubmit = async (e: React.FormEvent, oldPath: string) => {
    e.preventDefault();
    if (renameDraft.trim() && renameDraft.trim() !== oldPath) {
      await renameFile(oldPath, renameDraft.trim());
    }
    setRenamingPath(null);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 select-none bg-[#11141a]">
      {/* Explorer Header */}
      <div className="h-[40px] px-3.5 flex items-center justify-between border-b border-[#232834]">
        <span className="text-[13px] font-semibold text-[#f0f2f5]">Explorer</span>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          title="New file by extension"
          className="p-1 rounded-[6px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Inline New File Input */}
      {creating && (
        <form onSubmit={handleCreateSubmit} className="p-2.5 border-b border-[#232834] bg-[#0a0c10] space-y-1">
          <input
            type="text"
            autoFocus
            value={newFilename}
            onChange={(e) => setNewFilename(e.target.value)}
            placeholder="e.g. utils.py, data.csv"
            className="w-full px-2.5 py-1.5 rounded-[6px] bg-[#11141a] border border-[#F2B441] font-mono text-[12px] text-[#f0f2f5] focus:outline-none"
          />
          {liveDetection && (
            <div className="text-[11px] flex items-center justify-between">
              <span style={{ color: getExtColor(newFilename) }}>
                {liveDetection.source === "fallback"
                  ? "Plain text, can't be run"
                  : liveDetection.language.display_name}
              </span>
              <span className="font-mono text-[#8b949e]">
                {liveDetection.language.runnable ? liveDetection.language.runtime_id : "text"}
              </span>
            </div>
          )}
        </form>
      )}

      {/* File List with Extension Badges */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {files.length === 0 && (
          <div className="px-2.5 py-6 text-center text-[12px] text-[#8b949e] leading-relaxed">
            Workspace is empty.
            <br />
            Click <strong className="text-[#f0f2f5]">+</strong> above to create a file.
          </div>
        )}
        {files.map((f) => {
          const active = f.path === activeFilePath;
          const extLabel = getExtLabel(f.path);
          const extColor = getExtColor(f.path);

          if (renamingPath === f.path) {
            return (
              <form
                key={f.path}
                onSubmit={(e) => void handleRenameSubmit(e, f.path)}
                className="px-1 py-0.5"
              >
                <input
                  type="text"
                  autoFocus
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  onBlur={() => setRenamingPath(null)}
                  className="w-full px-2 py-1 rounded-[6px] bg-[#0a0c10] border border-[#F2B441] font-mono text-[12px] text-[#f0f2f5] focus:outline-none"
                />
              </form>
            );
          }

          return (
            <div
              key={f.path}
              onClick={() => selectFile(f.path)}
              className={`group h-[32px] px-2.5 rounded-[6px] flex items-center justify-between gap-2 cursor-pointer transition ${
                active ? "bg-[#181c24] text-[#f0f2f5]" : "text-[#8b949e] hover:bg-[#181c24]/60 hover:text-[#f0f2f5]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-[34px] h-[18px] rounded-[4px] font-mono text-[10px] font-semibold text-[#0a0c10] flex items-center justify-center shrink-0"
                  style={{ backgroundColor: extColor }}
                >
                  {extLabel}
                </span>
                <span className="font-mono text-[12.5px] truncate">{f.path}</span>
                {f.dirty && <span className="w-1.5 h-1.5 rounded-full bg-[#F2B441] shrink-0" />}
              </div>

              <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRenamingPath(f.path);
                    setRenameDraft(f.path);
                  }}
                  title="Rename file"
                  className="p-1 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void deleteFile(f.path);
                  }}
                  title="Delete file"
                  className="p-1 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#FF7A8A]"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Hint matching 2-code-editor.png */}
      <div className="px-3.5 py-2.5 border-t border-[#232834] text-[11px] text-[#8b949e] leading-snug">
        Type a name with an extension to create a file
      </div>
    </div>
  );
}
