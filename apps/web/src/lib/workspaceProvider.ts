import JSZip from "jszip";
import { detectLanguageClient } from "@/lib/languageRegistry";
import type { WorkspaceFile } from "@/types/ide";

// Common WorkspaceProvider abstraction (Section 11)
// Keeps editor independent of local/cloud storage, supports File System Access API
// (in secure contexts like localhost/HTTPS), <input webkitdirectory> fallback (for plain HTTP LAN IPs),
// ZIP import/export fallback, and IndexedDB autosave recovery snapshots.

export function supportsFileSystemAccess(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

export function safeUuid(): string {
  if (typeof globalThis !== "undefined" && globalThis.crypto) {
    if (typeof globalThis.crypto.randomUUID === "function") {
      return globalThis.crypto.randomUUID();
    }
    if (typeof globalThis.crypto.getRandomValues === "function") {
      const buf = new Uint8Array(16);
      globalThis.crypto.getRandomValues(buf);
      buf[6] = (buf[6] & 0x0f) | 0x40;
      buf[8] = (buf[8] & 0x3f) | 0x80;
      const hex = Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Pure-JS SHA-256 fallback when crypto.subtle is unavailable (e.g. non-localhost HTTP)
function sha256Fallback(bytes: Uint8Array): string {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 8) >> 6) + 1;
  const padded = new Uint8Array(padLen * 64);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, bitLen >>> 0, false);
  view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000) >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }

  return H.map((x) => x.toString(16).padStart(8, "0")).join("");
}

export async function sha256Hex(content: string): Promise<string> {
  const bytes = new TextEncoder().encode(content);
  if (typeof globalThis !== "undefined" && globalThis.crypto?.subtle) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return sha256Fallback(bytes);
}

const HIDDEN_VCS_DIRS = new Set([".git"]);

// Heavy vendor/cache directories appear in Explorer with shallow level-1 folder listing
// so huge dependency trees never stall opening or blow up RAM.
const SHALLOW_VENDOR_DIRS = new Set([
  "node_modules",
  ".next",
  ".turbo",
  ".cache",
  "__pycache__",
  ".venv",
  "venv",
]);

const BUILD_OUTPUT_DIRS = new Set(["dist", "build", "target", "out"]);

const IGNORED_FILES = new Set([".DS_Store", "Thumbs.db"]);

export interface LocalFolderHandleState {
  dirHandle: FileSystemDirectoryHandle;
  fileHandles: Map<string, FileSystemFileHandle>;
}

function isProbablyBinaryText(content: string): boolean {
  return content.includes("\u0000");
}

export async function pickAndReadLocalFolder(): Promise<{
  folderName: string;
  files: WorkspaceFile[];
  folders: string[];
  handleState: LocalFolderHandleState;
}> {
  if (!supportsFileSystemAccess()) {
    throw new Error("File System Access API requires localhost or HTTPS.");
  }

  const picker = (window as unknown as {
    showDirectoryPicker: (opts?: { mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;

  const dirHandle = await picker({ mode: "readwrite" });
  const fileHandles = new Map<string, FileSystemFileHandle>();
  const rawEntries: { path: string; content: string }[] = [];
  const discoveredFolders: string[] = [];

  async function walkShallowVendor(dir: FileSystemDirectoryHandle, prefix: string) {
    let count = 0;
    for await (const [name, handle] of (dir as unknown as {
      entries: () => AsyncIterable<[string, FileSystemHandle]>;
    }).entries()) {
      if (handle.kind === "directory") {
        discoveredFolders.push(`${prefix}/${name}`);
        count++;
        if (count >= 150) break;
      }
    }
  }

  async function walk(dir: FileSystemDirectoryHandle, prefix: string, depthLimit = -1) {
    let buildFileCount = 0;
    for await (const [name, handle] of (dir as unknown as {
      entries: () => AsyncIterable<[string, FileSystemHandle]>;
    }).entries()) {
      if (handle.kind === "directory") {
        if (HIDDEN_VCS_DIRS.has(name)) continue;
        const folderPath = prefix ? `${prefix}/${name}` : name;
        discoveredFolders.push(folderPath);
        if (SHALLOW_VENDOR_DIRS.has(name)) {
          await walkShallowVendor(handle as FileSystemDirectoryHandle, folderPath);
        } else if (depthLimit !== 0) {
          const nextLimit = BUILD_OUTPUT_DIRS.has(name) ? 2 : depthLimit > 0 ? depthLimit - 1 : -1;
          await walk(handle as FileSystemDirectoryHandle, folderPath, nextLimit);
        }
      } else if (handle.kind === "file") {
        if (IGNORED_FILES.has(name)) continue;
        if (depthLimit >= 0) {
          buildFileCount++;
          if (buildFileCount > 120) continue;
        }
        const fh = handle as FileSystemFileHandle;
        try {
          const file = await fh.getFile();
          if (file.size > 1_000_000) continue; // skip >1MB binaries in editor explorer
          const text = await file.text();
          if (isProbablyBinaryText(text)) continue;
          const path = prefix ? `${prefix}/${name}` : name;
          fileHandles.set(path, fh);
          rawEntries.push({ path, content: text });
        } catch {
          // skip unreadable system/locked files cleanly
        }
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
  discoveredFolders.sort((a, b) => a.localeCompare(b));
  return {
    folderName: dirHandle.name,
    files,
    folders: discoveredFolders,
    handleState: { dirHandle, fileHandles },
  };
}

// Universal folder-upload fallback (<input type="file" webkitdirectory />) that works on HTTP LAN IPs and all browsers.
export async function readFilesFromDirectoryInput(fileList: FileList): Promise<{
  folderName: string;
  files: WorkspaceFile[];
  folders: string[];
}> {
  const rawEntries: { path: string; content: string }[] = [];
  const folderSet = new Set<string>();
  let folderName = "local-folder";

  for (const file of Array.from(fileList)) {
    const relFull = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const parts = relFull.split("/").filter(Boolean);
    if (parts.length > 1) {
      folderName = parts[0];
    }
    const relPath = parts.length > 1 ? parts.slice(1).join("/") : parts[0];
    if (!relPath) continue;
    const segments = relPath.split("/");
    const fileName = segments[segments.length - 1];
    if (IGNORED_FILES.has(fileName)) continue;
    if (segments.slice(0, -1).some((seg) => HIDDEN_VCS_DIRS.has(seg))) continue;

    const shallowIdx = segments.slice(0, -1).findIndex((seg) => SHALLOW_VENDOR_DIRS.has(seg));
    if (shallowIdx >= 0) {
      // Keep the vendor folder and its level-1 package folders visible in Explorer without ingesting thousands of files
      folderSet.add(segments.slice(0, shallowIdx + 1).join("/"));
      if (shallowIdx + 1 < segments.length - 1) {
        folderSet.add(segments.slice(0, shallowIdx + 2).join("/"));
      }
      continue;
    }

    for (let i = 1; i < segments.length; i++) {
      folderSet.add(segments.slice(0, i).join("/"));
    }

    if (file.size > 1_000_000) continue;
    try {
      const content = await file.text();
      if (isProbablyBinaryText(content)) continue;
      rawEntries.push({ path: relPath, content });
    } catch {
      // skip unreadable file
    }
  }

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
  const folders = Array.from(folderSet).sort((a, b) => a.localeCompare(b));
  return { folderName, files, folders };
}

type WebkitEntry = {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (cb: (f: File) => void, err?: (e: unknown) => void) => void;
  createReader?: () => {
    readEntries: (cb: (entries: WebkitEntry[]) => void, err?: (e: unknown) => void) => void;
  };
};

// Recursively read dragged-and-dropped local folders or files using webkitGetAsEntry
export async function readFilesFromDataTransfer(dataTransfer: DataTransfer): Promise<{
  folderName: string | null;
  files: WorkspaceFile[];
  folders: string[];
  hasDirectory: boolean;
}> {
  const items = Array.from(dataTransfer.items || []);
  const entries = items
    .map((item) =>
      (item as unknown as { webkitGetAsEntry?: () => WebkitEntry | null }).webkitGetAsEntry?.() ?? null
    )
    .filter((entry): entry is WebkitEntry => entry !== null);

  const rawEntries: { path: string; content: string }[] = [];
  const folderSet = new Set<string>();
  let folderName: string | null = null;
  let hasDirectory = false;

  const readFileEntry = (entry: WebkitEntry): Promise<File | null> =>
    new Promise((resolve) => {
      if (!entry.file) {
        resolve(null);
        return;
      }
      entry.file(
        (f) => resolve(f),
        () => resolve(null)
      );
    });

  const readAllDirEntries = (entry: WebkitEntry): Promise<WebkitEntry[]> =>
    new Promise((resolve) => {
      const reader = entry.createReader?.();
      if (!reader) {
        resolve([]);
        return;
      }
      const collected: WebkitEntry[] = [];
      const next = () => {
        reader.readEntries(
          (batch) => {
            if (!batch.length) {
              resolve(collected);
              return;
            }
            collected.push(...batch);
            next();
          },
          () => resolve(collected)
        );
      };
      next();
    });

  async function walkEntry(entry: WebkitEntry, prefix: string, depthLimit = -1) {
    if (entry.isDirectory) {
      if (HIDDEN_VCS_DIRS.has(entry.name)) return;
      const folderPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      folderSet.add(folderPath);
      if (SHALLOW_VENDOR_DIRS.has(entry.name)) {
        const children = await readAllDirEntries(entry);
        let cnt = 0;
        for (const child of children) {
          if (child.isDirectory) {
            folderSet.add(`${folderPath}/${child.name}`);
            cnt++;
            if (cnt >= 150) break;
          }
        }
        return;
      }
      if (depthLimit === 0) return;
      const nextLimit = BUILD_OUTPUT_DIRS.has(entry.name) ? 2 : depthLimit > 0 ? depthLimit - 1 : -1;
      const children = await readAllDirEntries(entry);
      for (const child of children) {
        await walkEntry(child, folderPath, nextLimit);
      }
    } else if (entry.isFile) {
      if (IGNORED_FILES.has(entry.name)) return;
      const file = await readFileEntry(entry);
      if (!file || file.size > 1_000_000) return;
      try {
        const text = await file.text();
        if (isProbablyBinaryText(text)) return;
        const path = prefix ? `${prefix}/${entry.name}` : entry.name;
        rawEntries.push({ path, content: text });
      } catch {
        // skip unreadable file
      }
    }
  }

  if (entries.length > 0) {
    if (entries.length === 1 && entries[0].isDirectory) {
      hasDirectory = true;
      folderName = entries[0].name;
      const children = await readAllDirEntries(entries[0]);
      for (const child of children) {
        await walkEntry(child, "");
      }
    } else {
      for (const entry of entries) {
        if (entry.isDirectory) hasDirectory = true;
        await walkEntry(entry, "");
      }
    }
  } else {
    for (const file of Array.from(dataTransfer.files || [])) {
      if (IGNORED_FILES.has(file.name) || file.size > 1_000_000) continue;
      try {
        const text = await file.text();
        if (!isProbablyBinaryText(text)) {
          rawEntries.push({ path: file.name, content: text });
        }
      } catch {
        // ignore
      }
    }
  }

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
  const folders = Array.from(folderSet).sort((a, b) => a.localeCompare(b));
  return { folderName, files, folders, hasDirectory };
}

export async function createLocalFolder(
  state: LocalFolderHandleState,
  folderPath: string
): Promise<void> {
  const parts = folderPath.split("/").filter(Boolean);
  let currentDir = state.dirHandle;
  for (const part of parts) {
    currentDir = await currentDir.getDirectoryHandle(part, { create: true });
  }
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
