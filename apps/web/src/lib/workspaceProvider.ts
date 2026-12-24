import JSZip from "jszip";
import { detectLanguageClient } from "@/lib/languageRegistry";
import type { WorkspaceFile } from "@/types/ide";

// Common WorkspaceProvider abstraction (Section 11)
// Keeps editor independent of local/cloud storage, supports File System Access API,
// ZIP import/export fallback, and IndexedDB autosave recovery snapshots.

export function supportsFileSystemAccess(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

export async function sha256Hex(content: string): Promise<string> {
  const bytes = new TextEncoder().encode(content);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const IGNORED_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "target", "__pycache__"]);

export interface LocalFolderHandleState {
  dirHandle: FileSystemDirectoryHandle;
  fileHandles: Map<string, FileSystemFileHandle>;
}

export async function pickAndReadLocalFolder(): Promise<{
  folderName: string;
  files: WorkspaceFile[];
  handleState: LocalFolderHandleState;
}> {
  if (!supportsFileSystemAccess()) {
    throw new Error("File System Access API is not supported in this browser. Use ZIP import instead.");
  }

  const picker = (window as unknown as {
    showDirectoryPicker: (opts?: { mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;

  const dirHandle = await picker({ mode: "readwrite" });
  const fileHandles = new Map<string, FileSystemFileHandle>();
  const rawEntries: { path: string; content: string }[] = [];

  async function walk(dir: FileSystemDirectoryHandle, prefix: string) {
    for await (const [name, handle] of (dir as unknown as {
      entries: () => AsyncIterable<[string, FileSystemHandle]>;
    }).entries()) {
      if (handle.kind === "directory") {
        if (IGNORED_DIRS.has(name) || name.startsWith(".")) continue;
        await walk(handle as FileSystemDirectoryHandle, prefix ? `${prefix}/${name}` : name);
      } else if (handle.kind === "file") {
        const fh = handle as FileSystemFileHandle;
        const file = await fh.getFile();
        if (file.size > 1_000_000) continue; // skip >1MB binaries in editor explorer
        const path = prefix ? `${prefix}/${name}` : name;
        const text = await file.text();
        fileHandles.set(path, fh);
        rawEntries.push({ path, content: text });
      }
    }
  }

  await walk(dirHandle, "");
  const allPaths = rawEntries.map((e) => e.path);
  const files: WorkspaceFile[] = await Promise.all(
    rawEntries.map(async (entry) => {
      const det = detectLanguageClient(entry.path, allPaths);
      return {
        path: entry.path,
        detected_language: det.language.language_id,
        content: entry.content,
        content_hash: await sha256Hex(entry.content),
        version: 1,
        dirty: false,
      };
    })
  );

  files.sort((a, b) => a.path.localeCompare(b.path));
  return {
    folderName: dirHandle.name,
    files,
    handleState: { dirHandle, fileHandles },
  };
}

export async function writeLocalFile(
  state: LocalFolderHandleState,
  relPath: string,
  content: string
): Promise<void> {
  let fh = state.fileHandles.get(relPath);
  if (!fh) {
    const parts = relPath.split("/").filter(Boolean);
    let currentDir = state.dirHandle;
    for (let i = 0; i < parts.length - 1; i++) {
      currentDir = await currentDir.getDirectoryHandle(parts[i], { create: true });
    }
    fh = await currentDir.getFileHandle(parts[parts.length - 1], { create: true });
    state.fileHandles.set(relPath, fh);
  }
  const writable = await fh.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function exportWorkspaceAsZip(projectName: string, files: WorkspaceFile[]): Promise<void> {
  const zip = new JSZip();
  for (const f of files) {
    zip.file(f.path, f.content);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${projectName.replace(/[^a-zA-Z0-9_-]+/g, "_") || "workspace"}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importWorkspaceFromZip(file: File): Promise<{ path: string; content: string }[]> {
  const zip = await JSZip.loadAsync(file);
  const out: { path: string; content: string }[] = [];
  const entries = Object.entries(zip.files);
  for (const [rawPath, entry] of entries) {
    if (entry.dir) continue;
    const clean = rawPath.replace(/^\/+/, "");
    if (!clean || clean.includes("..") || clean.startsWith("__MACOSX/")) continue;
    const content = await entry.async("string");
    out.push({ path: clean, content });
  }
  return out;
}

// IndexedDB snapshot backup for crash recovery of unsaved edits
const IDB_NAME = "courcelink_recovery";
const IDB_STORE = "snapshots";

function openSnapshotDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveRecoverySnapshot(projectId: string, files: WorkspaceFile[]): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  try {
    const db = await openSnapshotDB();
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put({ updatedAt: Date.now(), files }, projectId);
  } catch {
    // non-fatal
  }
}
