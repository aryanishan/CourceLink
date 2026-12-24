"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  Folder,
  FolderOpen,
  Trash2,
  Upload,
} from "lucide-react";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { importWorkspaceFromZip, supportsFileSystemAccess } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";
import type { WorkspaceFile } from "@/types/ide";

interface TreeNode {
  name: string;
  fullPath: string;
  isDir: boolean;
  file?: WorkspaceFile;
  children: TreeNode[];
}

function buildFileTree(files: WorkspaceFile[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const f of files) {
    const parts = f.path.split("/").filter(Boolean);
    let level = root;
    let currentPath = "";

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isLast = i === parts.length - 1;
      let existing = level.find((n) => n.name === part && n.isDir === !isLast);

      if (!existing) {
        existing = {
          name: part,
          fullPath: currentPath,
          isDir: !isLast,
          file: isLast ? f : undefined,
          children: [],
        };
        level.push(existing);
      }
      level = existing.children;
    }
  }

  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const n of nodes) {
      if (n.isDir) sortNodes(n.children);
    }
  };
  sortNodes(root);
  return root;
}

export function FileExplorer() {
  const {
    files,
    activeFilePath,
    selectFile,
    createFile,
    deleteFile,
    openLocalFolder,
    openLocalFolderFromInput,
    importFilesToProject,
    workspaceMode,
    localFolderName,
    activeProject,
  } = useIdeStore();

  const [sectionOpen, setSectionOpen] = useState(true);
  const [expandedDirs, setExpandedDirs] = useState<Record<string, boolean>>({});
  const [creating, setCreating] = useState(false);
  const [newFilename, setNewFilename] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [localInfo, setLocalInfo] = useState<string | null>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const tree = useMemo(() => buildFileTree(files), [files]);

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
    setLocalInfo(null);
    if (!supportsFileSystemAccess()) {
      folderInputRef.current?.click();
      return;
    }
    try {
      await openLocalFolder();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setLocalError(err instanceof Error ? err.message : "Could not open local folder");
    }
  };

  const handleFolderInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);
    try {
      await openLocalFolderFromInput(fileList);
      setLocalInfo(
        "Loaded via browser folder fallback (2-way disk writes require localhost or HTTPS). Use Export ZIP or Cloud Sync to persist changes."
      );
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Could not read local folder");
    } finally {
      e.target.value = "";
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

  const workspaceLabel = (
    workspaceMode === "local" && localFolderName
      ? localFolderName
      : activeProject?.name || "WORKSPACE"
  ).toUpperCase();

  const renderNode = (node: TreeNode, depth: number) => {
    const padLeft = 10 + depth * 12;
    if (node.isDir) {
      const isOpen = expandedDirs[node.fullPath] ?? true;
      return (
        <div key={node.fullPath}>
          <div
            onClick={() =>
              setExpandedDirs((prev) => ({ ...prev, [node.fullPath]: !isOpen }))
            }
            style={{ paddingLeft: `${padLeft}px` }}
            className="h-[22px] pr-2 flex items-center gap-1.5 text-[13px] text-[#cccccc] hover:bg-[#2a2d2e] cursor-pointer"
          >
            {isOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#858585] shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#858585] shrink-0" />
            )}
            <Folder className="w-3.5 h-3.5 text-[#dcb67a] shrink-0" />
            <span className="truncate">{node.name}</span>
          </div>
          {isOpen && node.children.map((child) => renderNode(child, depth + 1))}
        </div>
      );
    }

    const active = node.fullPath === activeFilePath;
    return (
      <div
        key={node.fullPath}
        onClick={() => selectFile(node.fullPath)}
        style={{ paddingLeft: `${padLeft + 10}px` }}
        className={`group h-[22px] pr-2 flex items-center justify-between text-[13px] cursor-pointer ${
          active
            ? "bg-[#04395e] text-white"
            : "text-[#cccccc] hover:bg-[#2a2d2e]"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <FileTypeIcon filename={node.name} />
          <span className="truncate">{node.name}</span>
          {node.file?.dirty && (
            <span className="w-1.5 h-1.5 rounded-full bg-[#e2c08d] shrink-0" title="Unsaved changes" />
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {node.file?.dirty && (
            <span className="text-[11px] font-semibold text-[#e2c08d] group-hover:hidden">M</span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void deleteFile(node.fullPath);
            }}
            title="Delete file"
            className="hidden group-hover:inline-flex p-0.5 rounded hover:bg-[#3c3c3c] text-[#cccccc] hover:text-[#f48771]"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 select-none">
      {/* Side Bar Header */}
      <div className="h-[35px] px-4 flex items-center justify-between text-[11px] font-normal tracking-wider text-[#bbbbbb] uppercase">
        <span>Explorer</span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            title="New File by Extension"
            className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleOpenFolder()}
            title={
              supportsFileSystemAccess()
                ? "Open Local Folder (2-way disk access)"
                : "Open Local Folder (browser upload fallback on HTTP)"
            }
            className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
          <input
            ref={folderInputRef}
            type="file"
            multiple
            {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
            onChange={(e) => void handleFolderInputChange(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => zipInputRef.current?.click()}
            title="Import ZIP Archive"
            className="p-1 rounded hover:bg-[#2a2d2e] text-[#cccccc]"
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
        <div className="mx-2 mb-2 p-2 rounded bg-[#5a1d1d] border border-[#be1100] text-[11px] text-[#f48771]">
          {localError}
        </div>
      )}
      {localInfo && (
        <div className="mx-2 mb-2 p-2 rounded bg-[#1b2b3a] border border-[#0078d4] text-[11px] text-[#9cdcfe] flex items-start justify-between gap-2">
          <span>{localInfo}</span>
          <button
            type="button"
            onClick={() => setLocalInfo(null)}
            className="text-[#9cdcfe] hover:text-white font-bold shrink-0"
          >
            ×
          </button>
        </div>
      )}

      {/* Workspace Section Header */}
      <div
        onClick={() => setSectionOpen(!sectionOpen)}
        className="h-[22px] px-1.5 flex items-center justify-between bg-[#181818] hover:bg-[#2a2d2e] text-[11px] font-bold tracking-wide text-[#cccccc] cursor-pointer border-t border-[#2b2b2b]"
      >
        <div className="flex items-center gap-1 min-w-0">
          {sectionOpen ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="truncate">{workspaceLabel}</span>
        </div>
      </div>

      {/* Inline New File Input */}
      {creating && (
        <form onSubmit={handleCreateSubmit} className="px-2.5 py-1.5 bg-[#1f1f1f] border-y border-[#2b2b2b] space-y-1">
          <input
            type="text"
            autoFocus
            value={newFilename}
            onChange={(e) => setNewFilename(e.target.value)}
            placeholder="e.g. app.py, src/main.cpp, query.sql"
            className="w-full px-2 py-1 bg-[#2a2a2a] border border-[#0078d4] text-[12px] text-white focus:outline-none"
          />
          {liveDetection && (
            <div className="flex items-center justify-between text-[10px] text-[#858585]">
              <span>
                Detected: <span className="text-[#4fc1ff]">{liveDetection.language.display_name}</span>
              </span>
              <span className="font-mono">
                {liveDetection.language.runnable ? liveDetection.language.runtime_id : "text"}
              </span>
            </div>
          )}
        </form>
      )}

      {/* File Tree */}
      {sectionOpen && (
        <div className="flex-1 overflow-y-auto py-0.5">
          {tree.length === 0 ? (
            <div className="px-4 py-6 text-[12px] text-[#858585] text-center">
              No files in workspace. Click New File above to create one by extension.
            </div>
          ) : (
            tree.map((node) => renderNode(node, 0))
          )}
        </div>
      )}
    </div>
  );
}
