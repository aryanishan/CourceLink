"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  Folder,
  FolderOpen,
  Search,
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
    for (const n of nodes) if (n.isDir) sortNodes(n.children);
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

  const [rootOpen, setRootOpen] = useState(true);
  const [expandedDirs, setExpandedDirs] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [newFilename, setNewFilename] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [localInfo, setLocalInfo] = useState<string | null>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return files;
    return files.filter((f) => f.path.toLowerCase().includes(q));
  }, [files, searchQuery]);

  const tree = useMemo(() => buildFileTree(filteredFiles), [filteredFiles]);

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
      setLocalInfo("Opened via browser folder fallback. Use Export ZIP or Sync to save.");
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

  const workspaceLabel =
    workspaceMode === "local" && localFolderName
      ? localFolderName
      : activeProject?.name || "MyProject";

  const renderNode = (node: TreeNode, depth: number) => {
    const padLeft = 16 + depth * 14;
    if (node.isDir) {
      const isOpen = expandedDirs[node.fullPath] ?? true;
      return (
        <div key={node.fullPath}>
          <div
            onClick={() =>
              setExpandedDirs((prev) => ({ ...prev, [node.fullPath]: !isOpen }))
            }
            style={{ paddingLeft: `${padLeft}px` }}
            className="h-[30px] pr-2 flex items-center gap-2 text-[13px] text-[#cbd5e1] hover:bg-[#161c28] rounded-md cursor-pointer"
          >
            {isOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
            )}
            <Folder className="w-4 h-4 text-[#f2c94c] fill-[#f2c94c]/20 shrink-0" />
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
        style={{ paddingLeft: `${padLeft + 12}px` }}
        className={`group h-[30px] pr-2 flex items-center justify-between text-[13px] rounded-md cursor-pointer transition ${
          active
            ? "bg-[#1a2744]/90 text-white font-medium"
            : "text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-[#161c28]"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <FileTypeIcon filename={node.name} />
          <span className="truncate">{node.name}</span>
          {node.file?.dirty && (
            <span className="w-1.5 h-1.5 rounded-full bg-[#f2c94c] shrink-0" title="Unsaved" />
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void deleteFile(node.fullPath);
          }}
          title="Delete file"
          className="hidden group-hover:inline-flex p-1 rounded hover:bg-[#232b3b] text-[#64748b] hover:text-[#f87171]"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    );
  };

  return (
    <aside className="w-64 bg-[#0d1117] border-r border-[#1e2532] flex flex-col shrink-0 select-none">
      {/* Header */}
      <div className="h-[42px] px-3.5 flex items-center justify-between text-[13px] font-medium text-[#e2e8f0]">
        <div className="flex items-center gap-2">
          <Folder className="w-4 h-4 text-[#94a3b8]" />
          <span>Explorer</span>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            title="New File by Extension"
            className="p-1.5 rounded-md hover:bg-[#161c28] text-[#94a3b8] hover:text-white"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleOpenFolder()}
            title="Open Local Folder"
            className="p-1.5 rounded-md hover:bg-[#161c28] text-[#94a3b8] hover:text-white"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => zipInputRef.current?.click()}
            title="Import ZIP Archive"
            className="p-1.5 rounded-md hover:bg-[#161c28] text-[#94a3b8] hover:text-white"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <input
            ref={folderInputRef}
            type="file"
            multiple
            {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
            onChange={(e) => void handleFolderInputChange(e)}
            className="hidden"
          />
          <input
            ref={zipInputRef}
            type="file"
            accept=".zip"
            onChange={(e) => void handleZipChange(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* Search files... */}
      <div className="px-3 pb-2.5">
        <div className="flex items-center gap-2 bg-[#141923] border border-[#232b3b] focus-within:border-[#3b82f6] rounded-lg px-2.5 py-1.5">
          <Search className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files..."
            className="w-full bg-transparent text-[12px] text-[#e2e8f0] placeholder-[#64748b] focus:outline-none"
          />
        </div>
      </div>

      {localError && (
        <div className="mx-3 mb-2 p-2 rounded-lg bg-[#3b151a] border border-[#ef4444]/40 text-[11px] text-[#fca5a5]">
          {localError}
        </div>
      )}
      {localInfo && (
        <div className="mx-3 mb-2 p-2 rounded-lg bg-[#162238] border border-[#3b82f6]/40 text-[11px] text-[#93c5fd] flex items-start justify-between gap-2">
          <span>{localInfo}</span>
          <button type="button" onClick={() => setLocalInfo(null)} className="font-bold shrink-0">
            ×
          </button>
        </div>
      )}

      {/* Inline New File Input */}
      {creating && (
        <form onSubmit={handleCreateSubmit} className="mx-3 mb-2 p-2 rounded-lg bg-[#141923] border border-[#3b82f6]/60 space-y-1">
          <input
            type="text"
            autoFocus
            value={newFilename}
            onChange={(e) => setNewFilename(e.target.value)}
            placeholder="e.g. main.cpp, solver.py"
            className="w-full bg-transparent text-[12px] text-white placeholder-[#64748b] focus:outline-none"
          />
          {liveDetection && (
            <div className="flex items-center justify-between text-[10px] text-[#64748b]">
              <span>
                Language: <span className="text-[#f2c94c]">{liveDetection.language.display_name}</span>
              </span>
              <span className="font-mono">
                {liveDetection.language.runnable ? liveDetection.language.runtime_id : "text"}
              </span>
            </div>
          )}
        </form>
      )}

      {/* Collapsible Root Folder & Tree */}
      <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-0.5">
        <div
          onClick={() => setRootOpen(!rootOpen)}
          className="h-[30px] px-1.5 flex items-center gap-2 text-[13px] font-medium text-[#e2e8f0] hover:bg-[#161c28] rounded-md cursor-pointer"
        >
          {rootOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[#64748b] shrink-0" />
          )}
          <FolderOpen className="w-4 h-4 text-[#f2c94c] fill-[#f2c94c]/25 shrink-0" />
          <span className="truncate">{workspaceLabel}</span>
        </div>

        {rootOpen && (
          <div className="space-y-0.5">
            {tree.length === 0 ? (
              <div className="px-4 py-4 text-[12px] text-[#64748b]">
                No matching files.
              </div>
            ) : (
              tree.map((node) => renderNode(node, 0))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
