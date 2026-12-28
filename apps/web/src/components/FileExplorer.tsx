"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Braces,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  Clock,
  Copy,
  FilePlus,
  FolderOpen,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";
import { FileTypeIcon, FolderTypeIcon } from "@/components/FileTypeIcon";
import { extractCodeOutline } from "@/lib/codeOutline";
import { editorBridge } from "@/lib/editorBridge";
import { detectLanguageClient } from "@/lib/languageRegistry";
import { getExtColor } from "@/lib/mockData";
import {
  readFilesFromDataTransfer,
  supportsFileSystemAccess,
} from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";
import type { WorkspaceFile } from "@/types/ide";

interface TreeNode {
  name: string;
  path: string;
  type: "folder" | "file";
  file?: WorkspaceFile;
  children?: TreeNode[];
}

function buildExplorerTree(files: WorkspaceFile[], explicitFolders: string[]): TreeNode[] {
  const rootMap = new Map<string, TreeNode>();

  const ensureFolder = (dirPath: string): TreeNode => {
    const existing = rootMap.get(`d:${dirPath}`);
    if (existing) return existing;
    const parts = dirPath.split("/").filter(Boolean);
    const name = parts[parts.length - 1] || dirPath;
    const node: TreeNode = { name, path: dirPath, type: "folder", children: [] };
    rootMap.set(`d:${dirPath}`, node);

    if (parts.length > 1) {
      const parentPath = parts.slice(0, -1).join("/");
      const parent = ensureFolder(parentPath);
      if (!parent.children!.some((c) => c.type === "folder" && c.path === dirPath)) {
        parent.children!.push(node);
      }
    }
    return node;
  };

  for (const dir of explicitFolders) {
    const clean = dir.trim().replace(/^\/+|\/+$/g, "");
    if (clean) ensureFolder(clean);
  }

  const topNodes: TreeNode[] = [];

  for (const dirNode of rootMap.values()) {
    if (!dirNode.path.includes("/")) {
      topNodes.push(dirNode);
    }
  }

  for (const f of files) {
    const clean = f.path.replace(/^\/+/, "");
    const parts = clean.split("/").filter(Boolean);
    if (parts.length === 0) continue;
    const fileNode: TreeNode = {
      name: parts[parts.length - 1],
      path: clean,
      type: "file",
      file: f,
    };

    if (parts.length === 1) {
      topNodes.push(fileNode);
    } else {
      const parentPath = parts.slice(0, -1).join("/");
      const hadParent = rootMap.has(`d:${parentPath}`);
      const parent = ensureFolder(parentPath);
      if (!hadParent) {
        // Ensure top-level ancestor is included in topNodes
        const topAncestor = rootMap.get(`d:${parts[0]}`);
        if (topAncestor && !topNodes.some((n) => n.type === "folder" && n.path === parts[0])) {
          topNodes.push(topAncestor);
        }
      }
      parent.children!.push(fileNode);
    }
  }

  const sortNodes = (nodes: TreeNode[]): TreeNode[] => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });
    for (const n of nodes) {
      if (n.children) sortNodes(n.children);
    }
    return nodes;
  };

  return sortNodes(topNodes);
}

export function FileExplorer() {
  const {
    files,
    folders,
    activeFilePath,
    activeProject,
    workspaceMode,
    localFolderName,
    selectFile,
    createFile,
    createFolder,
    renameFile,
    renameFolder,
    deleteFile,
    deleteFolder,
    openLocalFolder,
    openLocalFolderFromInput,
    openLocalFolderEntries,
    openLocalFiles,
    setIdeNotice,
    fileTimeline,
  } = useIdeStore();

  const [rootExpanded, setRootExpanded] = useState(true);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [selectedFolderPath, setSelectedFolderPath] = useState<string>("");
  const [creatingMode, setCreatingMode] = useState<"file" | "folder" | null>(null);
  const [createInFolder, setCreateInFolder] = useState<string>("");
  const [newItemName, setNewItemName] = useState("");
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    path: string;
    type: "file" | "folder";
  } | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const filePickerRef = useRef<HTMLInputElement>(null);
  const folderPickerRef = useRef<HTMLInputElement>(null);

  const tree = useMemo(() => buildExplorerTree(files, folders), [files, folders]);
  const activeFileObj = files.find((f) => f.path === activeFilePath) || null;
  const outlineSymbols = useMemo(
    () => (outlineOpen && activeFileObj ? extractCodeOutline(activeFileObj.path, activeFileObj.content) : []),
    [outlineOpen, activeFileObj]
  );
  const activeTimeline = activeFilePath ? fileTimeline[activeFilePath] || [] : [];

  const workspaceLabel =
    workspaceMode === "local" && localFolderName
      ? localFolderName
      : activeProject?.name || localFolderName || "Workspace";

  // Auto-expand ancestor folders of activeFilePath
  useEffect(() => {
    if (!activeFilePath || !activeFilePath.includes("/")) return;
    const parts = activeFilePath.split("/").filter(Boolean);
    if (parts.length <= 1) return;
    setRootExpanded(true);
    setExpandedFolders((prev) => {
      const next = { ...prev };
      let changed = false;
      for (let i = 1; i < parts.length; i++) {
        const dir = parts.slice(0, i).join("/");
        if (!next[dir]) {
          next[dir] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [activeFilePath]);

  // Close "..." menu & right-click context menu on outside click
  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      setContextMenu(null);
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  const targetFolderForToolbar = useMemo(() => {
    if (selectedFolderPath) return selectedFolderPath;
    if (activeFilePath && activeFilePath.includes("/")) {
      return activeFilePath.split("/").slice(0, -1).join("/");
    }
    return "";
  }, [selectedFolderPath, activeFilePath]);

  const startCreate = (mode: "file" | "folder", folderPrefix: string) => {
    if (creatingMode === mode && createInFolder === folderPrefix) {
      setCreatingMode(null);
      setNewItemName("");
      setMenuOpen(false);
      return;
    }
    setRootExpanded(true);
    if (folderPrefix) {
      setExpandedFolders((prev) => ({ ...prev, [folderPrefix]: true }));
    }
    setCreateInFolder(folderPrefix);
    setCreatingMode(mode);
    setNewItemName("");
    setMenuOpen(false);
  };

  const fullNewItemPath = useMemo(() => {
    const trimmed = newItemName.trim().replace(/^\/+/, "");
    if (!trimmed) return "";
    return createInFolder ? `${createInFolder}/${trimmed}` : trimmed;
  }, [createInFolder, newItemName]);

  const liveDetection =
    creatingMode === "file" && fullNewItemPath
      ? detectLanguageClient(
          fullNewItemPath,
          files.map((f) => f.path)
        )
      : null;

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullNewItemPath) return;
    if (creatingMode === "folder") {
      await createFolder(fullNewItemPath);
      setExpandedFolders((prev) => ({ ...prev, [fullNewItemPath]: true }));
      setSelectedFolderPath(fullNewItemPath);
    } else {
      await createFile(fullNewItemPath);
    }
    setNewItemName("");
    setCreatingMode(null);
  };

  const handleRenameSubmit = async (
    e: React.FormEvent,
    oldPath: string,
    kind: "file" | "folder"
  ) => {
    e.preventDefault();
    const trimmed = renameDraft.trim().replace(/^\/+|\/+$/g, "");
    if (trimmed && trimmed !== oldPath) {
      if (kind === "folder") {
        await renameFolder(oldPath, trimmed);
      } else {
        await renameFile(oldPath, trimmed);
      }
    }
    setRenamingKey(null);
  };

  const collapseAllFolders = () => {
    setExpandedFolders({});
    setMenuOpen(false);
  };

  const expandAllFolders = () => {
    const next: Record<string, boolean> = {};
    const collect = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        if (n.type === "folder") {
          next[n.path] = true;
          if (n.children) collect(n.children);
        }
      }
    };
    collect(tree);
    setRootExpanded(true);
    setExpandedFolders(next);
    setMenuOpen(false);
  };

  const triggerOpenLocalFolder = async () => {
    setMenuOpen(false);
    if (!supportsFileSystemAccess()) {
      folderPickerRef.current?.click();
      return;
    }
    try {
      await openLocalFolder();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setIdeNotice(err instanceof Error ? err.message : "Could not open local folder.");
    }
  };

  const handleLocalFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;
    const entries: { path: string; content: string }[] = [];
    for (const f of picked) {
      if (f.size > 1_000_000) continue;
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      const content = await f.text();
      entries.push({ path: rel, content });
    }
    await openLocalFiles(entries);
    e.target.value = "";
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const res = await readFilesFromDataTransfer(e.dataTransfer);
    if (res.files.length === 0 && res.folders.length === 0) return;

    if (res.hasDirectory && res.folderName) {
      openLocalFolderEntries(res.folderName, res.files, res.folders, null);
      setExpandedFolders({});
    } else {
      await openLocalFiles(
        res.files.map((f) => ({ path: f.path, content: f.content })),
        res.folderName || undefined
      );
    }
  };

  const renderInlineCreateRow = (depth: number) => {
    const indentPx = 10 + depth * 14;
    return (
      <form
        onSubmit={(e) => void handleCreateSubmit(e)}
        style={{ paddingLeft: `${indentPx}px` }}
        className="relative pr-2 py-1 space-y-1"
      >
        {Array.from({ length: depth }).map((_, idx) => (
          <span
            key={idx}
            style={{ left: `${16 + idx * 14}px` }}
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#232834]"
          />
        ))}
        <div className="flex items-center gap-1.5">
          {creatingMode === "folder" ? (
            <FolderTypeIcon name={newItemName || "folder"} isOpen={false} />
          ) : (
            <FileTypeIcon filename={newItemName || "file.txt"} />
          )}
          <input
            type="text"
            autoFocus
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            onBlur={() => {
              setCreatingMode(null);
              setNewItemName("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setCreatingMode(null);
                setNewItemName("");
              }
            }}
            placeholder={creatingMode === "folder" ? "Folder name..." : "e.g. main.py, app.cpp"}
            className="flex-1 min-w-0 px-2 py-1 rounded-[4px] bg-[#0a0c10] border border-[#F2B441] font-mono text-[12px] text-[#f0f2f5] focus:outline-none"
          />
        </div>
        {liveDetection && (
          <div className="text-[10.5px] flex items-center justify-between pl-5">
            <span style={{ color: getExtColor(fullNewItemPath) }}>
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
    );
  };

  const renderNodes = (nodes: TreeNode[], depth: number): React.ReactNode => {
    return nodes.map((node) => {
      const indentPx = 10 + depth * 14;
      const isFolder = node.type === "folder";
      const isOpen = isFolder ? Boolean(expandedFolders[node.path]) : false;
      const isActive = !isFolder && node.path === activeFilePath;
      const isSelectedFolder = isFolder && node.path === selectedFolderPath;
      const renameKey = `${node.type}:${node.path}`;

      if (renamingKey === renameKey) {
        return (
          <div key={renameKey}>
            <form
              onSubmit={(e) => void handleRenameSubmit(e, node.path, node.type)}
              style={{ paddingLeft: `${indentPx}px` }}
              className="relative pr-2 py-0.5 flex items-center gap-1.5"
            >
              {Array.from({ length: depth }).map((_, idx) => (
                <span
                  key={idx}
                  style={{ left: `${16 + idx * 14}px` }}
                  className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#232834]"
                />
              ))}
              {isFolder ? (
                <FolderTypeIcon name={node.name} isOpen={isOpen} />
              ) : (
                <FileTypeIcon filename={node.name} />
              )}
              <input
                type="text"
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onBlur={() => setRenamingKey(null)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setRenamingKey(null);
                }}
                className="flex-1 min-w-0 px-1.5 py-0.5 rounded-[4px] bg-[#0a0c10] border border-[#F2B441] font-mono text-[12px] text-[#f0f2f5] focus:outline-none"
              />
            </form>
            {isFolder && isOpen && node.children && renderNodes(node.children, depth + 1)}
          </div>
        );
      }

      if (isFolder) {
        return (
          <div key={renameKey}>
            <div
              onClick={() => {
                setSelectedFolderPath(node.path);
                setExpandedFolders((prev) => ({ ...prev, [node.path]: !prev[node.path] }));
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setContextMenu({ x: e.clientX, y: e.clientY, path: node.path, type: "folder" });
              }}
              style={{ paddingLeft: `${indentPx}px` }}
              className={`group relative h-[26px] pr-2 flex items-center justify-between gap-1 cursor-pointer transition ${
                isSelectedFolder
                  ? "bg-[#181c24]/80 text-[#f0f2f5]"
                  : "text-[#c9d1d9] hover:bg-[#181c24]/60 hover:text-[#f0f2f5]"
              }`}
            >
              {/* Indent vertical guides matching VS Code */}
              {Array.from({ length: depth }).map((_, idx) => (
                <span
                  key={idx}
                  style={{ left: `${16 + idx * 14}px` }}
                  className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#232834]"
                />
              ))}

              <div className="flex items-center gap-1.5 min-w-0">
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[#8b949e] shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[#8b949e] shrink-0" />
                )}
                <FolderTypeIcon name={node.name} isOpen={isOpen} />
                <span className="text-[12.5px] truncate">{node.name}</span>
              </div>

              <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startCreate("file", node.path);
                  }}
                  title="New File inside folder"
                  className="p-0.5 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
                >
                  <FilePlus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startCreate("folder", node.path);
                  }}
                  title="New Subfolder"
                  className="p-0.5 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
                >
                  <FolderPlus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRenamingKey(renameKey);
                    setRenameDraft(node.path);
                  }}
                  title="Rename folder"
                  className="p-0.5 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void deleteFolder(node.path);
                  }}
                  title="Delete folder"
                  className="p-0.5 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#FF7A8A]"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>

            {isOpen && (
              <div>
                {creatingMode && createInFolder === node.path && renderInlineCreateRow(depth + 1)}
                {node.children && renderNodes(node.children, depth + 1)}
              </div>
            )}
          </div>
        );
      }

      const f = node.file!;
      return (
        <div
          key={renameKey}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(
              "application/x-courcelink-file",
              JSON.stringify({ path: f.path, source: "explorer" })
            );
            e.dataTransfer.setData("text/plain", f.path);
            e.dataTransfer.effectAllowed = "copyMove";
          }}
          onClick={() => {
            const parentDir = node.path.includes("/")
              ? node.path.split("/").slice(0, -1).join("/")
              : "";
            setSelectedFolderPath(parentDir);
            selectFile(f.path);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setContextMenu({ x: e.clientX, y: e.clientY, path: f.path, type: "file" });
          }}
          style={{ paddingLeft: `${indentPx + 14}px` }}
          className={`group relative h-[26px] pr-2 flex items-center justify-between gap-1.5 cursor-pointer transition ${
            isActive
              ? "bg-[#181c24] text-[#f0f2f5]"
              : "text-[#c9d1d9] hover:bg-[#181c24]/60 hover:text-[#f0f2f5]"
          }`}
          title={f.path}
        >
          {/* Indent vertical guides */}
          {Array.from({ length: depth }).map((_, idx) => (
            <span
              key={idx}
              style={{ left: `${16 + idx * 14}px` }}
              className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#232834]"
            />
          ))}

          <div className="flex items-center gap-1.5 min-w-0">
            <FileTypeIcon filename={f.path} />
            <span className="text-[12.5px] truncate">{node.name}</span>
            {f.dirty && <span className="w-1.5 h-1.5 rounded-full bg-[#F2B441] shrink-0" />}
          </div>

          <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setRenamingKey(renameKey);
                setRenameDraft(f.path);
              }}
              title="Rename file"
              className="p-0.5 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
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
              className="p-0.5 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#FF7A8A]"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>
      );
    });
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => void handleDrop(e)}
      className={`flex-1 flex flex-col min-h-0 select-none bg-[#11141a] transition ${
        isDragOver ? "ring-2 ring-inset ring-[#F2B441]/70 bg-[#181c24]/40" : ""
      }`}
    >
      {/* Hidden pickers for Local File & Folder Opening */}
      <input
        ref={filePickerRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => void handleLocalFilePick(e)}
      />
      <input
        ref={folderPickerRef}
        type="file"
        multiple
        {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
        className="hidden"
        onChange={(e) => {
          const fl = e.target.files;
          if (fl && fl.length > 0) {
            void openLocalFolderFromInput(fl);
            setExpandedFolders({});
          }
          e.target.value = "";
        }}
      />

      {/* VS Code Explorer Header */}
      <div className="h-[38px] px-3.5 flex items-center justify-between border-b border-[#232834]">
        <span className="text-[12px] font-semibold tracking-wide text-[#f0f2f5]">Explorer</span>
        <div ref={menuRef} className="relative flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => startCreate("file", targetFolderForToolbar)}
            title="New File..."
            className="p-1 rounded-[5px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
          >
            <FilePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => startCreate("folder", targetFolderForToolbar)}
            title="New Folder..."
            className="p-1 rounded-[5px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void triggerOpenLocalFolder()}
            title="Open Local Folder..."
            className="p-1 rounded-[5px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#F2B441]"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={collapseAllFolders}
            title="Collapse Folders in Explorer"
            className="p-1 rounded-[5px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
          >
            <ChevronsDownUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            title="Views and More Actions..."
            className="p-1 rounded-[5px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 z-50 w-[195px] py-1 rounded-[6px] bg-[#181c24] border border-[#232834] shadow-2xl text-[12px] text-[#f0f2f5]">
              <button
                type="button"
                onClick={() => void triggerOpenLocalFolder()}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232834] flex items-center justify-between"
              >
                <span>Open Folder...</span>
                <span className="text-[10px] text-[#8b949e]">Local</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  filePickerRef.current?.click();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232834]"
              >
                Open File...
              </button>
              <div className="my-1 h-px bg-[#232834]" />
              <button
                type="button"
                onClick={() => startCreate("file", "")}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232834]"
              >
                New File at Root...
              </button>
              <button
                type="button"
                onClick={() => startCreate("folder", "")}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232834]"
              >
                New Folder at Root...
              </button>
              <div className="my-1 h-px bg-[#232834]" />
              <button
                type="button"
                onClick={expandAllFolders}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232834]"
              >
                Expand All Folders
              </button>
              <button
                type="button"
                onClick={collapseAllFolders}
                className="w-full px-3 py-1.5 text-left hover:bg-[#232834]"
              >
                Collapse Folders
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Root Folder Section (like VS Code "v CourceLink") */}
      <div className="flex-1 overflow-y-auto py-1">
        <div
          onClick={() => {
            setSelectedFolderPath("");
            setRootExpanded((v) => !v);
          }}
          className="group h-[26px] px-2 flex items-center justify-between gap-1 cursor-pointer hover:bg-[#181c24]/60 text-[#f0f2f5]"
        >
          <div className="flex items-center gap-1 min-w-0">
            {rootExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#8b949e] shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#8b949e] shrink-0" />
            )}
            <span className="text-[12px] font-bold tracking-wide truncate">
              {workspaceLabel}
            </span>
          </div>
          <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                startCreate("file", "");
              }}
              title="New File at Root"
              className="p-0.5 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
            >
              <FilePlus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                startCreate("folder", "");
              }}
              title="New Folder at Root"
              className="p-0.5 rounded hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
            >
              <FolderPlus className="w-3 h-3" />
            </button>
          </div>
        </div>

        {rootExpanded && (
          <div>
            {creatingMode && createInFolder === "" && renderInlineCreateRow(0)}

            {tree.length === 0 && !creatingMode && (
              <div className="px-4 py-6 text-center text-[11.5px] text-[#8b949e] space-y-2.5">
                <p>No files in this workspace yet.</p>
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => void triggerOpenLocalFolder()}
                    className="px-2.5 py-1.5 rounded-[5px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] text-[11.5px] font-semibold"
                  >
                    Open Local Folder
                  </button>
                  <button
                    type="button"
                    onClick={() => startCreate("file", "")}
                    className="px-2.5 py-1.5 rounded-[5px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[#f0f2f5] text-[11.5px]"
                  >
                    New File
                  </button>
                </div>
              </div>
            )}

            {renderNodes(tree, 0)}
          </div>
        )}
      </div>

      {/* VS Code Outline Section */}
      <div className="border-t border-[#232834] shrink-0">
        <button
          type="button"
          onClick={() => setOutlineOpen((v) => !v)}
          className="w-full h-[26px] px-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#8b949e] hover:text-[#f0f2f5] hover:bg-[#181c24]/60"
        >
          <span className="flex items-center gap-1">
            {outlineOpen ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Outline</span>
          </span>
          {outlineSymbols.length > 0 && (
            <span className="text-[10px] font-mono text-[#F2B441]">{outlineSymbols.length}</span>
          )}
        </button>
        {outlineOpen && (
          <div className="max-h-36 overflow-y-auto px-2 pb-1.5 space-y-0.5">
            {outlineSymbols.length === 0 ? (
              <div className="px-3 py-1.5 text-[11px] text-[#8b949e]">
                {activeFileObj ? "No symbols found in active editor." : "Open a file to inspect outline."}
              </div>
            ) : (
              outlineSymbols.map((sym, idx) => (
                <button
                  key={`${sym.name}-${sym.line}-${idx}`}
                  type="button"
                  onClick={() => editorBridge.revealLine(sym.line, 1)}
                  className="w-full px-2 py-1 rounded-[4px] hover:bg-[#181c24] text-left flex items-center justify-between gap-2 text-[11.5px]"
                >
                  <span className="flex items-center gap-1.5 min-w-0 text-[#f0f2f5]">
                    <Braces className="w-3 h-3 text-[#F2B441] shrink-0" />
                    <span className="truncate font-mono">{sym.name}</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#8b949e] shrink-0">:{sym.line}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* VS Code Timeline Section */}
      <div className="border-t border-[#232834] shrink-0">
        <button
          type="button"
          onClick={() => setTimelineOpen((v) => !v)}
          className="w-full h-[26px] px-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#8b949e] hover:text-[#f0f2f5] hover:bg-[#181c24]/60"
        >
          <span className="flex items-center gap-1">
            {timelineOpen ? (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Timeline</span>
          </span>
        </button>
        {timelineOpen && (
          <div className="max-h-32 overflow-y-auto px-2 pb-1.5 space-y-1">
            {!activeFileObj ? (
              <div className="px-3 py-1.5 text-[11px] text-[#8b949e]">No active file.</div>
            ) : activeTimeline.length === 0 ? (
              <div className="px-2 py-1 flex items-center gap-2 text-[11px] text-[#8b949e]">
                <Clock className="w-3 h-3 text-[#72D690] shrink-0" />
                <span>{activeFileObj.dirty ? "Modified working tree" : "Saved snapshot ready"}</span>
              </div>
            ) : (
              activeTimeline.map((ev) => (
                <div
                  key={ev.id}
                  className="px-2 py-0.5 flex items-center justify-between gap-2 text-[11px] text-[#c9d1d9]"
                >
                  <span className="truncate">{ev.label}</span>
                  <span className="font-mono text-[10px] text-[#8b949e] shrink-0">{ev.time}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Right-click Explorer Context Menu */}
      {contextMenu && (
        <div
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onMouseDown={(e) => e.stopPropagation()}
          className="fixed z-50 w-48 py-1 rounded-[6px] bg-[#181c24] border border-[#232834] shadow-2xl text-[12px] text-[#f0f2f5]"
        >
          {contextMenu.type === "folder" && (
            <>
              <button
                type="button"
                onClick={() => {
                  const p = contextMenu.path;
                  setContextMenu(null);
                  startCreate("file", p);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#F2B441] hover:text-[#0a0c10] flex items-center gap-2"
              >
                <FilePlus className="w-3.5 h-3.5" /> New File...
              </button>
              <button
                type="button"
                onClick={() => {
                  const p = contextMenu.path;
                  setContextMenu(null);
                  startCreate("folder", p);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-[#F2B441] hover:text-[#0a0c10] flex items-center gap-2"
              >
                <FolderPlus className="w-3.5 h-3.5" /> New Folder...
              </button>
              <div className="my-1 h-px bg-[#232834]" />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(contextMenu.path);
              setIdeNotice(`Copied path: ${contextMenu.path}`);
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#F2B441] hover:text-[#0a0c10] flex items-center gap-2"
          >
            <Copy className="w-3.5 h-3.5" /> Copy Relative Path
          </button>
          <button
            type="button"
            onClick={() => {
              setRenamingKey(`${contextMenu.type}:${contextMenu.path}`);
              setRenameDraft(contextMenu.path);
              setContextMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#F2B441] hover:text-[#0a0c10] flex items-center gap-2"
          >
            <Pencil className="w-3.5 h-3.5" /> Rename
          </button>
          <button
            type="button"
            onClick={() => {
              const target = contextMenu;
              setContextMenu(null);
              if (target.type === "folder") void deleteFolder(target.path);
              else void deleteFile(target.path);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-[#FF7A8A] hover:text-[#0a0c10] flex items-center gap-2 text-[#FF7A8A]"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
      )}

      {/* Footer Hint */}
      <div className="px-3 py-2 border-t border-[#232834] text-[11px] text-[#8b949e] leading-snug flex items-center justify-between gap-2">
        <span className="truncate">
          {workspaceMode === "local"
            ? "Local folder • Drag folder or + to add"
            : "Drop a local folder or + to create"}
        </span>
      </div>
    </div>
  );
}
