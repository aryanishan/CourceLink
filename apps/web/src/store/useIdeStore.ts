"use client";

import { create } from "zustand";
import { api, setToken } from "@/lib/api";
import {
  detectLanguageClient,
  detectLanguageFromContent,
} from "@/lib/languageRegistry";
import { EDITOR_THEMES, type EditorThemeId } from "@/lib/editorThemes";
import {
  buildCssPreviewHarness,
  buildHtmlPreviewSrcDoc,
  runJavaScriptInWorker,
} from "@/lib/browserRuntimes";
import type {
  DuckDBBrowserEngine,
  MySQLBrowserEngine,
  PGliteBrowserEngine,
} from "@/lib/browserSqlEngines";
import {
  createLocalFolder,
  type LocalFolderHandleState,
  pickAndReadLocalFolder,
  readFilesFromDirectoryInput,
  safeUuid,
  saveRecoverySnapshot,
  sha256Hex,
  writeLocalFile,
} from "@/lib/workspaceProvider";
import type {
  ChallengeAttempt,
  DatasetDefinition,
  DebugStep,
  ProfileStats,
  Project,
  SQLChallenge,
  SQLQueryResult,
  SQLTableSchema,
  SyncConflict,
  User,
  WorkspaceFile,
  WorkspaceType,
} from "@/types/ide";

export interface IdeSettings {
  theme: EditorThemeId;
  fontSize: number;
  fontFamily: string;
  fontWeight: "400" | "500" | "600" | "700";
  fontItalic: boolean;
  fontLigatures: boolean;
  lineHeight: number;
  tabSize: 2 | 4 | 8;
  insertSpaces: boolean;
  lineNumbers: "on" | "off" | "relative" | "interval";
  cursorStyle: "line" | "block" | "underline" | "line-thin" | "block-outline";
  cursorBlinking: "blink" | "smooth" | "phase" | "expand" | "solid";
  renderWhitespace: "none" | "boundary" | "selection" | "all";
  bracketPairColorization: boolean;
  autoClosingBrackets: "always" | "languageDefined" | "beforeWhitespace" | "never";
  smoothScrolling: boolean;
  formatOnSave: boolean;
  autoSaveDelay: number;
  layoutDensity: "default" | "compact";
  terminalFontSize: number;
  terminalDefaultShell: TerminalShell;
}

export const DEFAULT_IDE_SETTINGS: IdeSettings = {
  theme: "courcelink-dark",
  fontSize: 13.5,
  fontFamily: "'JetBrains Mono', 'Cascadia Mono', Consolas, monospace",
  fontWeight: "400",
  fontItalic: false,
  fontLigatures: false,
  lineHeight: 20,
  tabSize: 4,
  insertSpaces: true,
  lineNumbers: "on",
  cursorStyle: "line",
  cursorBlinking: "blink",
  renderWhitespace: "selection",
  bracketPairColorization: true,
  autoClosingBrackets: "languageDefined",
  smoothScrolling: true,
  formatOnSave: false,
  autoSaveDelay: 1200,
  layoutDensity: "default",
  terminalFontSize: 12.5,
  terminalDefaultShell: "powershell",
};

function loadSavedSettings(): IdeSettings {
  if (typeof window === "undefined") return DEFAULT_IDE_SETTINGS;
  try {
    const raw = localStorage.getItem("courcelink_settings");
    if (!raw) return DEFAULT_IDE_SETTINGS;
    return { ...DEFAULT_IDE_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_IDE_SETTINGS;
  }
}

function persistSettings(s: IdeSettings) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("courcelink_settings", JSON.stringify(s));
  } catch {
    // ignore storage quota errors
  }
}

function resolveJavaExecTarget(filePath: string, content: string): string {
  const m = /\bpublic\s+class\s+([A-Za-z_$][A-Za-z0-9_$]*)/.exec(content);
  if (!m) return filePath;
  const dirIdx = filePath.lastIndexOf("/");
  const prefix = dirIdx >= 0 ? filePath.slice(0, dirIdx + 1) : "";
  return `${prefix}${m[1]}.java`;
}

export interface FileTimelineEvent {
  id: string;
  label: string;
  time: string;
}

function loadSavedInstalledThemes(): string[] {
  const defaults = EDITOR_THEMES.filter((t) => t.defaultInstalled).map((t) => t.id);
  if (typeof window === "undefined") return defaults;
  try {
    const raw = localStorage.getItem("courcelink_installed_themes");
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return Array.from(new Set([...defaults, ...parsed.filter((x) => typeof x === "string")]));
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

function persistInstalledThemes(ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("courcelink_installed_themes", JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

export type ActiveMode = "code" | "sql";
export type ActiveScreen = "home" | "editor" | "sql" | "practice" | "profile";
export type SQLEngineChoice = "pglite" | "mysql" | "sqlite" | "duckdb";
export type ActivityView = "explorer" | "search" | "scm" | "sql" | "debug" | "settings" | "testing";
export type RunMode = "debug" | "run_code" | "run_extension";
export type IdeModalType =
  | "welcome"
  | "playground"
  | "walkthrough"
  | "license"
  | "process_explorer"
  | "about"
  | "shortcuts"
  | "tasks"
  | "launch_config"
  | "feedback"
  | null;

export type TerminalShell = "powershell" | "cmd";

export interface TerminalEntry {
  id: string;
  text: string;
  kind: "input" | "output" | "error" | "info";
}

export interface TerminalSession {
  id: string;
  name: string;
  shell: TerminalShell;
  cwdRel: string;
  entries: TerminalEntry[];
  history: string[];
  isBusy: boolean;
}

export interface QueryHistoryEntry {
  id: string;
  engine: SQLEngineChoice;
  sql: string;
  status: "success" | "error" | "cancelled";
  durationMs: number;
  rowCount: number;
  timestamp: string;
}

export interface SavedQuery {
  id: string;
  name: string;
  engine: SQLEngineChoice;
  sql: string;
}

interface IdeState {
  // Auth
  user: User | null;
  authLoading: boolean;
  authError: string | null;

  // Shell & Workspace
  activeScreen: ActiveScreen;
  screenHistory: ActiveScreen[];
  activeMode: ActiveMode;
  sidebarOpen: boolean;
  activityView: ActivityView;
  commandPaletteOpen: boolean;
  cursorPosition: { line: number; column: number };
  bottomPanelHeight: number;
  autoSaveEnabled: boolean;
  wordWrap: boolean;
  minimapEnabled: boolean;
  statusBarVisible: boolean;
  columnSelection: boolean;
  ctrlClickMultiCursor: boolean;
  editorSplitRight: boolean;
  activeEditorGroup: 1 | 2;
  splitTabs: string[];
  splitActiveFilePath: string | null;
  splitRatio: number;
  editorGroups: EditorGroup[];
  activeGroupIndex: number;
  searchReplaceOpen: boolean;
  activeIdeModal: IdeModalType;
  settingsOpen: boolean;
  editorSettings: IdeSettings;
  installedThemeIds: string[];
  fileTimeline: Record<string, FileTimelineEvent[]>;
  ideNotice: string | null;
  profileStats: ProfileStats | null;
  projects: Project[];
  activeProject: Project | null;
  workspaceMode: WorkspaceType;
  localFolderName: string | null;
  localHandles: LocalFolderHandleState | null;
  files: WorkspaceFile[];
  folders: string[];
  openTabs: string[];
  activeFilePath: string | null;
  saveStatus: "saved" | "saving" | "unsaved" | "error";
  syncConflicts: SyncConflict[];

  // Code Execution & Interactive Debugger
  runMode: RunMode;
  isRunningCode: boolean;
  activeJobId: string | null;
  execStatus: string;
  execRuntimeLabel: string;
  execDurationSec: string | null;
  execCompletedOk: boolean;
  stdout: string;
  stderr: string;
  stdin: string;
  htmlPreviewDoc: string | null;
  liveServerActive: boolean;
  liveServerEntryPath: string | null;
  liveServerPort: number;
  bottomTabCode: "output" | "stdin" | "errors" | "debug" | "terminal" | "preview";
  bottomCollapsed: boolean;
  breakpoints: Record<string, number[]>;
  breakpointsDisabled: boolean;
  debugSteps: DebugStep[];
  debugStepIndex: number;
  debugPaused: boolean;
  debugActiveLine: number | null;
  debugSummary: string | null;
  isDebugging: boolean;
  terminalEntries: TerminalEntry[];
  terminalSessions: TerminalSession[];
  activeTerminalId: string;
  terminalSplitOpen: boolean;

  // SQL Lab
  sqlEngine: SQLEngineChoice;
  sqlEngineReady: boolean;
  sqlEngineLoading: boolean;
  datasets: DatasetDefinition[];
  selectedDatasetId: string;
  sqliteSessionId: string | null;
  sqlSchema: SQLTableSchema[];
  sqlContent: string;
  sqlResult: SQLQueryResult | null;
  isRunningSql: boolean;
  queryHistory: QueryHistoryEntry[];
  savedQueries: SavedQuery[];
  bottomTabSql: "output" | "results" | "messages" | "history" | "saved" | "grader" | "terminal";

  // SQL Practice Challenges
  challenges: SQLChallenge[];
  activeChallenge: SQLChallenge | null;
  lastAttempt: ChallengeAttempt | null;
  showChallengePanel: boolean;

  // Actions
  bootstrap: () => Promise<void>;
  demoLogin: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setActiveScreen: (screen: ActiveScreen) => void;
  goBack: () => void;
  setActiveMode: (mode: ActiveMode) => void;
  setSidebarOpen: (open: boolean) => void;
  setActivityView: (view: ActivityView) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setCursorPosition: (pos: { line: number; column: number }) => void;
  setBottomPanelHeight: (height: number) => void;
  setBottomCollapsed: (collapsed: boolean) => void;
  setBottomTabCode: (tab: "output" | "stdin" | "errors" | "debug" | "terminal" | "preview") => void;
  setBottomTabSql: (tab: "output" | "results" | "messages" | "history" | "saved" | "grader" | "terminal") => void;
  setStdin: (stdin: string) => void;
  setRunMode: (mode: RunMode) => void;
  setAutoSaveEnabled: (enabled: boolean) => void;
  setWordWrap: (wrap: boolean) => void;
  setMinimapEnabled: (enabled: boolean) => void;
  setStatusBarVisible: (visible: boolean) => void;
  setColumnSelection: (enabled: boolean) => void;
  setCtrlClickMultiCursor: (enabled: boolean) => void;
  setEditorSplitRight: (split: boolean) => void;
  setActiveEditorGroup: (group: 1 | 2) => void;
  setSplitRatio: (ratio: number) => void;
  selectSplitFile: (path: string) => void;
  closeSplitTab: (path: string) => void;
  reorderTab: (group: 1 | 2, fromPath: string, toPath: string) => void;
  openFileInGroup: (path: string, group: 1 | 2) => void;
  setActiveGroupIndex: (idx: number) => void;
  splitGroupRight: (fromIndex?: number, filePath?: string) => void;
  closeEditorGroup: (groupIdx: number) => void;
  openFileInGroupIndex: (path: string, groupIdx: number) => void;
  closeTabInGroup: (path: string, groupIdx: number) => void;
  reorderTabInGroup: (groupIdx: number, fromPath: string, toPath: string) => void;
  resizeAdjacentGroups: (leftIdx: number, leftFractionOfPair: number) => void;
  equalizeEditorGroups: () => void;
  setSearchReplaceOpen: (open: boolean) => void;
  setActiveIdeModal: (modal: IdeModalType) => void;
  setSettingsOpen: (open: boolean) => void;
  updateSettings: (partial: Partial<IdeSettings>) => void;
  resetSettings: () => void;
  installTheme: (themeId: string, activate?: boolean) => void;
  uninstallTheme: (themeId: string) => void;
  recordFileEvent: (path: string, label: string) => void;
  setIdeNotice: (notice: string | null) => void;
  closeAllTabs: () => void;
  saveAllFiles: () => Promise<void>;
  revertActiveFile: () => void;
  duplicateWorkspace: () => Promise<void>;
  replaceInFiles: (findStr: string, replaceStr: string) => void;
  runTerminalCommand: (cmd: string) => Promise<void>;
  setTerminalSplitOpen: (open: boolean) => void;
  createTerminalSession: (shell?: TerminalShell) => void;
  selectTerminalSession: (id: string) => void;
  closeTerminalSession: (id: string) => void;
  clearActiveTerminal: () => void;
  appendToActiveTerminal: (text: string, kind?: TerminalEntry["kind"]) => void;
  sendLiveStdin: (line: string, eof?: boolean) => Promise<void>;
  runSelectedCode: (selectedText: string) => Promise<void>;
  loadProfileStats: () => Promise<void>;
  updateProfileName: (name: string) => Promise<void>;

  loadProject: (projectId: string) => Promise<void>;
  createProject: (name: string, description: string, template: string) => Promise<void>;
  openLocalFolder: () => Promise<void>;
  openLocalFolderFromInput: (fileList: FileList) => Promise<void>;
  openLocalFolderEntries: (
    folderName: string,
    files: WorkspaceFile[],
    folders: string[],
    handleState?: LocalFolderHandleState | null
  ) => void;
  openLocalFiles: (
    entries: { path: string; content: string }[],
    folderName?: string
  ) => Promise<void>;
  importFilesToProject: (name: string, entries: { path: string; content: string }[]) => Promise<void>;
  selectFile: (path: string, group?: 1 | 2) => void;
  closeTab: (path: string) => void;
  createFile: (path: string) => Promise<void>;
  createFolder: (folderPath: string) => Promise<void>;
  renameFile: (oldPath: string, newPath: string) => Promise<void>;
  renameFolder: (oldPrefix: string, newPrefix: string) => Promise<void>;
  deleteFile: (path: string) => Promise<void>;
  deleteFolder: (folderPath: string) => Promise<void>;
  updateFileContent: (path: string, content: string) => void;
  saveFile: (path?: string) => Promise<void>;
  syncWithCloud: (force?: boolean) => Promise<void>;
  resolveConflict: (path: string, resolution: "keep_local" | "keep_cloud") => Promise<void>;

  toggleBreakpoint: (path: string, line: number) => void;
  enableAllBreakpoints: () => void;
  disableAllBreakpoints: () => void;
  removeAllBreakpoints: () => void;
  runActiveFile: (modeOverride?: "run_code" | "run_extension") => Promise<void>;
  startLiveServer: (targetPath?: string) => void;
  stopLiveServer: () => void;
  openLiveServerInBrowser: (targetPath?: string) => void;
  debugActiveFile: () => Promise<void>;
  debugContinue: () => void;
  debugStepOver: () => void;
  debugStepInto: () => void;
  debugStepOut: () => void;
  debugRestart: () => Promise<void>;
  stopExecution: () => Promise<void>;

  // SQL Lab actions
  initSqlLab: () => Promise<void>;
  setSqlEngine: (engine: SQLEngineChoice) => Promise<void>;
  setDatasetId: (datasetId: string) => Promise<void>;
  resetSqlDatabase: () => Promise<void>;
  setSqlContent: (sql: string) => void;
  runSqlQuery: (overrideSql?: string) => Promise<void>;
  previewSqlTable: (tableName: string) => Promise<void>;
  importCsvToSql: (tableName: string, csvText: string) => Promise<void>;
  saveCurrentSqlQuery: (name: string) => void;

  // Practice actions
  selectChallenge: (challenge: SQLChallenge | null) => Promise<void>;
  submitChallengeAttempt: () => Promise<void>;
  setShowChallengePanel: (open: boolean) => void;
}

let pgliteSingleton: PGliteBrowserEngine | null = null;
let mysqlSingleton: MySQLBrowserEngine | null = null;
let duckdbSingleton: DuckDBBrowserEngine | null = null;
let activeEventSource: EventSource | null = null;
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;
let snapshotTimer: ReturnType<typeof setTimeout> | null = null;
let liveReloadTimer: ReturnType<typeof setTimeout> | null = null;
const warmedShellKeys = new Set<string>();
const syncedWorkspaceKeys = new Set<string>();

export interface EditorGroup {
  id: string;
  tabs: string[];
  activeFilePath: string | null;
  weight: number;
}

function makeInitialGroups(filePath: string | null): EditorGroup[] {
  return [{ id: "group-1", tabs: filePath ? [filePath] : [], activeFilePath: filePath, weight: 1 }];
}

function syncGroupFields(groups: EditorGroup[], activeGroupIndex: number) {
  const safeGroups = groups.length > 0 ? groups : makeInitialGroups(null);
  const safeIdx = Math.max(0, Math.min(safeGroups.length - 1, activeGroupIndex));
  const primary = safeGroups[0];
  const secondary = safeGroups[1];
  const totalWeight = safeGroups.reduce((acc, g) => acc + g.weight, 0) || 1;
  return {
    editorGroups: safeGroups,
    activeGroupIndex: safeIdx,
    editorSplitRight: safeGroups.length > 1,
    activeEditorGroup: (safeIdx === 0 ? 1 : 2) as 1 | 2,
    openTabs: primary.tabs,
    activeFilePath: primary.activeFilePath,
    splitTabs: secondary?.tabs || [],
    splitActiveFilePath: safeGroups[safeIdx]?.activeFilePath ?? secondary?.activeFilePath ?? null,
    splitRatio: Math.round((primary.weight / totalWeight) * 1000) / 10,
  };
}

function resolveLiveServerDocument(files: WorkspaceFile[], targetPath: string | null): { doc: string; entryPath: string } | null {
  const lower = (targetPath || "").toLowerCase();
  const targetFile = targetPath ? files.find((f) => f.path === targetPath) : null;

  if (targetFile && (lower.endsWith(".html") || lower.endsWith(".htm"))) {
    return {
      doc: buildHtmlPreviewSrcDoc(targetFile.content, files, targetFile.path),
      entryPath: targetFile.path,
    };
  }

  // If invoked on CSS or another file, prefer nearest index.html / sibling HTML in the workspace
  const folderPrefix = targetPath && targetPath.includes("/")
    ? targetPath.slice(0, targetPath.lastIndexOf("/") + 1)
    : "";
  const htmlFile =
    (folderPrefix && files.find((f) => f.path === `${folderPrefix}index.html`)) ||
    (folderPrefix && files.find((f) => f.path.startsWith(folderPrefix) && /\.html?$/i.test(f.path))) ||
    files.find((f) => f.path.toLowerCase() === "index.html") ||
    files.find((f) => /\.html?$/i.test(f.path));

  if (htmlFile) {
    return {
      doc: buildHtmlPreviewSrcDoc(htmlFile.content, files, htmlFile.path),
      entryPath: htmlFile.path,
    };
  }

  if (targetFile && lower.endsWith(".css")) {
    return {
      doc: buildCssPreviewHarness(targetFile),
      entryPath: targetFile.path,
    };
  }

  return null;
}

const MAX_OUTPUT_CHARS = 120_000;
const MAX_INLINE_UPLOAD_BYTES = 2 * 1024 * 1024;
const PROJECT_MANIFEST_NAMES = new Set([
  "package.json",
  "requirements.txt",
  "pyproject.toml",
  "go.mod",
  "go.sum",
  "cargo.toml",
  "pom.xml",
  "makefile",
  "tsconfig.json",
  "cmakelists.txt",
]);

function appendBoundedOutput(prev: string, chunk: string): string {
  const combined = prev + chunk;
  if (combined.length <= MAX_OUTPUT_CHARS) return combined;
  return "[...earlier output truncated to preserve memory...]\n" + combined.slice(-MAX_OUTPUT_CHARS);
}

function findNearestManifestScope(files: WorkspaceFile[], activeFilePath: string): string {
  const pathSet = new Set(files.map((f) => f.path));
  const parts = activeFilePath.split("/").filter(Boolean);
  for (let i = parts.length - 1; i >= 1; i--) {
    const dirPrefix = parts.slice(0, i).join("/") + "/";
    for (const m of PROJECT_MANIFEST_NAMES) {
      if (pathSet.has(dirPrefix + m)) {
        return dirPrefix;
      }
    }
  }
  return activeFilePath.includes("/")
    ? activeFilePath.slice(0, activeFilePath.lastIndexOf("/") + 1)
    : "";
}

function selectTerminalSyncFiles(files: WorkspaceFile[]): { path: string; content: string }[] {
  if (files.length <= 24) {
    return files.map((f) => ({ path: f.path, content: f.content }));
  }
  const out: { path: string; content: string }[] = [];
  const seen = new Set<string>();
  let bytes = 0;
  const push = (f: WorkspaceFile) => {
    if (seen.has(f.path)) return;
    if (f.content.length > 128 * 1024 && !f.dirty) return;
    if (bytes + f.content.length > 512 * 1024 && out.length >= 2) return;
    seen.add(f.path);
    out.push({ path: f.path, content: f.content });
    bytes += f.content.length;
  };
  // Include modified files + anchor manifests first for verified local resolution & minimal bandwidth
  for (const f of files) {
    const base = (f.path.split("/").pop() || f.path).toLowerCase();
    if (f.dirty || base === "package.json" || base === "go.mod" || base === "readme.md") {
      push(f);
    }
  }
  for (const f of files) {
    if (out.length >= 24) break;
    push(f);
  }
  return out;
}

function selectExecutionContextFiles(
  files: WorkspaceFile[],
  activeFilePath: string,
  execTargetPath: string
): { path: string; content: string }[] {
  const scopePrefix = findNearestManifestScope(files, activeFilePath);
  const out: { path: string; content: string }[] = [];
  let usedBytes = 0;

  // Pass 1: always include the active execution target
  const active = files.find((f) => f.path === activeFilePath);
  if (active) {
    out.push({ path: execTargetPath, content: active.content });
    usedBytes += active.content.length;
  }

  // Pass 2: include files in the nearest project/manifest scope and root manifests (O(N))
  for (const f of files) {
    if (f.path === activeFilePath) continue;
    const base = (f.path.split("/").pop() || f.path).toLowerCase();
    const inScope = scopePrefix ? f.path.startsWith(scopePrefix) : !f.path.includes("/");
    if (!inScope && !PROJECT_MANIFEST_NAMES.has(base)) continue;
    if (usedBytes + f.content.length > MAX_INLINE_UPLOAD_BYTES) continue;
    out.push({ path: f.path, content: f.content });
    usedBytes += f.content.length;
  }

  return out;
}

export const useIdeStore = create<IdeState>((set, get) => ({
  user: null,
  authLoading: true,
  authError: null,

  activeScreen: "home",
  screenHistory: [],
  activeMode: "code",
  sidebarOpen: true,
  activityView: "explorer",
  commandPaletteOpen: false,
  cursorPosition: { line: 1, column: 1 },
  bottomPanelHeight: 252,
  autoSaveEnabled: true,
  wordWrap: false,
  minimapEnabled: false,
  statusBarVisible: true,
  columnSelection: false,
  ctrlClickMultiCursor: false,
  editorSplitRight: false,
  activeEditorGroup: 1,
  splitTabs: [],
  splitActiveFilePath: null,
  splitRatio: 50,
  editorGroups: makeInitialGroups(null),
  activeGroupIndex: 0,
  searchReplaceOpen: false,
  activeIdeModal: null,
  settingsOpen: false,
  editorSettings: loadSavedSettings(),
  installedThemeIds: loadSavedInstalledThemes(),
  fileTimeline: {},
  ideNotice: null,
  profileStats: null,
  projects: [],
  activeProject: null,
  workspaceMode: "cloud",
  localFolderName: null,
  localHandles: null,
  files: [],
  folders: [],
  openTabs: [],
  activeFilePath: null,
  saveStatus: "saved",
  syncConflicts: [],

  runMode: "run_extension",
  isRunningCode: false,
  activeJobId: null,
  execStatus: "idle",
  execRuntimeLabel: "",
  execDurationSec: null,
  execCompletedOk: false,
  stdout: "",
  stderr: "",
  stdin: "",
  htmlPreviewDoc: null,
  liveServerActive: false,
  liveServerEntryPath: null,
  liveServerPort: 5500,
  bottomTabCode: "output",
  bottomCollapsed: true,
  breakpoints: {},
  breakpointsDisabled: false,
  debugSteps: [],
  debugStepIndex: -1,
  debugPaused: false,
  debugActiveLine: null,
  debugSummary: null,
  isDebugging: false,
  terminalEntries: [
    {
      id: "term-welcome",
      text: "CourceLink Integrated Terminal (PowerShell) — runs real commands inside your workspace.",
      kind: "info",
    },
  ],
  terminalSessions: [
    {
      id: "term-1",
      name: "powershell",
      shell: "powershell",
      cwdRel: "",
      entries: [
        {
          id: "term-1-init",
          text: "PS CourceLink> Terminal ready (PowerShell). Type 'cmd' for Command Prompt, or any command (e.g. python, g++, node, dir).\n",
          kind: "info",
        },
      ],
      history: [],
      isBusy: false,
    },
  ],
  activeTerminalId: "term-1",
  terminalSplitOpen: false,

  sqlEngine: "pglite",
  sqlEngineReady: false,
  sqlEngineLoading: false,
  datasets: [],
  selectedDatasetId: "employees_hr",
  sqliteSessionId: null,
  sqlSchema: [],
  sqlContent:
    "-- Universal IDE SQL Lab (PostgreSQL via PGlite WASM)\nSELECT d.dept_name, COUNT(e.emp_id) AS headcount, ROUND(AVG(e.salary), 2) AS avg_salary\nFROM departments d\nLEFT JOIN employees e ON d.dept_id = e.dept_id\nGROUP BY d.dept_id, d.dept_name\nORDER BY avg_salary DESC;\n",
  sqlResult: null,
  isRunningSql: false,
  queryHistory: [],
  savedQueries: [
    {
      id: "sq-1",
      name: "Department Salary Overview",
      engine: "pglite",
      sql: "SELECT d.dept_name, COUNT(e.emp_id) AS headcount, ROUND(AVG(e.salary), 2) AS avg_salary\nFROM departments d\nLEFT JOIN employees e ON d.dept_id = e.dept_id\nGROUP BY d.dept_id, d.dept_name\nORDER BY avg_salary DESC;",
    },
  ],
  bottomTabSql: "output",

  challenges: [],
  activeChallenge: null,
  lastAttempt: null,
  showChallengePanel: false,

  bootstrap: async () => {
    set({ authLoading: true, authError: null });
    try {
      const dsRes = await api.listDatasets().catch(() => ({ datasets: [] }));
      set({ datasets: dsRes.datasets });

      const meRes = await api.me();
      set({ user: meRes.user, authLoading: false });
      const { projects } = await api.listProjects();
      set({ projects });
      if (projects.length > 0) {
        await get().loadProject(projects[0].id);
      }
      const chRes = await api.listChallenges().catch(() => ({ challenges: [] }));
      set({ challenges: chRes.challenges });
    } catch {
      set({ user: null, authLoading: false });
    }
  },

  demoLogin: async () => {
    set({ authLoading: true, authError: null });
    try {
      const res = await api.demoLogin();
      setToken(res.token);
      set({ user: res.user, authLoading: false });
      const dsRes = await api.listDatasets().catch(() => ({ datasets: [] }));
      const { projects } = await api.listProjects();
      const chRes = await api.listChallenges().catch(() => ({ challenges: [] }));
      set({ datasets: dsRes.datasets, projects, challenges: chRes.challenges });
      if (projects.length > 0) {
        await get().loadProject(projects[0].id);
      }
    } catch (e) {
      set({
        authLoading: false,
        authError: e instanceof Error ? e.message : "Demo sign-in failed",
      });
    }
  },

  login: async (email, password) => {
    set({ authLoading: true, authError: null });
    try {
      const res = await api.login(email, password);
      setToken(res.token);
      set({ user: res.user, authLoading: false });
      const { projects } = await api.listProjects();
      const chRes = await api.listChallenges().catch(() => ({ challenges: [] }));
      set({ projects, challenges: chRes.challenges });
      if (projects.length > 0) await get().loadProject(projects[0].id);
    } catch (e) {
      set({
        authLoading: false,
        authError: e instanceof Error ? e.message : "Login failed",
      });
    }
  },

  register: async (email, name, password) => {
    set({ authLoading: true, authError: null });
    try {
      const res = await api.register(email, name, password);
      setToken(res.token);
      set({ user: res.user, authLoading: false });
      const { projects } = await api.listProjects();
      const chRes = await api.listChallenges().catch(() => ({ challenges: [] }));
      set({ projects, challenges: chRes.challenges });
      if (projects.length > 0) await get().loadProject(projects[0].id);
    } catch (e) {
      set({
        authLoading: false,
        authError: e instanceof Error ? e.message : "Registration failed",
      });
    }
  },

  logout: async () => {
    await api.logout().catch(() => {});
    setToken(null);
    set({ user: null, projects: [], activeProject: null, files: [], openTabs: [], activeFilePath: null });
  },

  setActiveScreen: (screen) => {
    const prev = get().activeScreen;
    if (prev !== screen) {
      set((s) => ({
        screenHistory: [...s.screenHistory, prev].slice(-20),
        activeScreen: screen,
      }));
    }
    if (screen === "sql" || screen === "practice") {
      // Open/activate a .sql file in the unified editor so SQL behaves just like any other language
      const sqlFile = get().files.find((f) => f.path.toLowerCase().endsWith(".sql"));
      if (sqlFile) {
        get().selectFile(sqlFile.path);
      } else {
        set({ activeMode: "sql", activityView: "sql" });
        if (!get().sqlEngineReady && !get().sqlEngineLoading) {
          void get().initSqlLab();
        }
      }
      if (screen === "practice") {
        set({ showChallengePanel: true });
      }
    } else if (screen === "editor") {
      const curPath = get().activeFilePath;
      if (curPath) {
        get().selectFile(curPath);
      } else {
        set({ activeMode: "code" });
      }
    } else if (screen === "profile") {
      void get().loadProfileStats();
    }
  },

  goBack: () => {
    const hist = get().screenHistory;
    const target: ActiveScreen = hist.length > 0 ? hist[hist.length - 1] : "home";
    const nextHist = hist.length > 0 ? hist.slice(0, -1) : [];
    set({
      screenHistory: nextHist,
      activeScreen: target,
    });
    if (target === "profile") {
      void get().loadProfileStats();
    }
  },

  loadProfileStats: async () => {
    try {
      const res = await api.getMyStats();
      set({ profileStats: res.stats });
    } catch {
      // non-fatal; UI handles fallback/empty cleanly
    }
  },

  updateProfileName: async (name) => {
    const res = await api.updateMe(name);
    set({ user: res.user });
  },

  setActiveMode: (mode) => {
    set((s) => ({
      activeMode: mode,
      activeScreen: mode === "sql" ? "sql" : s.activeScreen === "sql" ? "editor" : s.activeScreen,
      activityView:
        mode === "sql" ? "sql" : s.activityView === "sql" ? "explorer" : s.activityView,
    }));
    if (mode === "sql" && !get().sqlEngineReady && !get().sqlEngineLoading) {
      void get().initSqlLab();
    }
  },

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setActivityView: (view) => {
    const cur = get();
    if (cur.sidebarOpen && cur.activityView === view) {
      set({ sidebarOpen: false });
      return;
    }
    set({ activityView: view, sidebarOpen: true });
    if (view === "sql" && !cur.sqlEngineReady && !cur.sqlEngineLoading) {
      void get().initSqlLab();
    }
  },
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setCursorPosition: (cursorPosition) => set({ cursorPosition }),
  setBottomPanelHeight: (h) => set({ bottomPanelHeight: Math.max(120, Math.min(560, h)) }),
  setBottomCollapsed: (collapsed) => set({ bottomCollapsed: collapsed }),
  setBottomTabCode: (tab) => {
    set((s) => ({
      bottomTabCode: tab,
      bottomTabSql: tab === "terminal" ? "terminal" : s.bottomTabSql,
      bottomCollapsed: false,
    }));
    if (tab === "terminal") {
      const st = get();
      const sess = st.terminalSessions.find((t) => t.id === st.activeTerminalId) || st.terminalSessions[0];
      if (sess) {
        const projKey = st.activeProject?.id || st.localFolderName || "default";
        const warmKey = `${projKey}|${sess.id}|${sess.shell}`;
        if (!warmedShellKeys.has(warmKey)) {
          warmedShellKeys.add(warmKey);
          const syncFiles = syncedWorkspaceKeys.has(projKey)
            ? st.files.filter((f) => f.dirty).map((f) => ({ path: f.path, content: f.content }))
            : selectTerminalSyncFiles(st.files);
          syncedWorkspaceKeys.add(projKey);
          void api.warmTerminal(projKey, sess.shell, sess.cwdRel, syncFiles, sess.id).catch(() => {});
        }
      }
    }
  },
  setBottomTabSql: (tab) => set({ bottomTabSql: tab, bottomCollapsed: false }),
  setStdin: (stdin) => set({ stdin }),
  setRunMode: (runMode) => set({ runMode }),
  setAutoSaveEnabled: (autoSaveEnabled) => set({ autoSaveEnabled }),
  setWordWrap: (wordWrap) => set({ wordWrap }),
  setMinimapEnabled: (minimapEnabled) => set({ minimapEnabled }),
  setStatusBarVisible: (statusBarVisible) => set({ statusBarVisible }),
  setColumnSelection: (columnSelection) => set({ columnSelection }),
  setCtrlClickMultiCursor: (ctrlClickMultiCursor) => set({ ctrlClickMultiCursor }),
  setActiveGroupIndex: (idx) =>
    set((s) => syncGroupFields(s.editorGroups, idx)),

  openFileInGroupIndex: (path, groupIdx) => {
    const st = get();
    if (groupIdx >= st.editorGroups.length) {
      st.splitGroupRight(st.editorGroups.length - 1, path);
      return;
    }
    const targetIdx = Math.max(0, Math.min(st.editorGroups.length - 1, groupIdx));
    const nextGroups = st.editorGroups.map((g, i) =>
      i === targetIdx
        ? {
            ...g,
            tabs: g.tabs.includes(path) ? g.tabs : [...g.tabs, path],
            activeFilePath: path,
          }
        : g
    );
    const det = detectLanguageClient(path);
    const isSql = det.language.language_id === "sql";
    const fileObj = st.files.find((x) => x.path === path);
    set((s) => ({
      ...syncGroupFields(nextGroups, targetIdx),
      activeMode: isSql ? "sql" : "code",
      sqlContent: isSql && fileObj ? fileObj.content : s.sqlContent,
    }));
    if (isSql && !get().sqlEngineReady && !get().sqlEngineLoading) {
      void get().initSqlLab();
    }
  },

  splitGroupRight: (fromIndex, filePath) => {
    const s = get();
    const srcIdx = Math.max(0, Math.min(s.editorGroups.length - 1, fromIndex ?? s.activeGroupIndex));
    const srcGroup = s.editorGroups[srcIdx];
    const usedPaths = new Set(s.editorGroups.map((g) => g.activeFilePath).filter(Boolean));
    const candidate =
      (filePath && s.files.some((f) => f.path === filePath) ? filePath : null) ||
      s.files.find((f) => !usedPaths.has(f.path))?.path ||
      srcGroup?.activeFilePath ||
      s.files[0]?.path ||
      null;

    const newGroup: EditorGroup = {
      id: `group-${safeUuid().slice(0, 6)}`,
      tabs: candidate ? [candidate] : [],
      activeFilePath: candidate,
      weight: srcGroup ? srcGroup.weight : 1,
    };

    const nextGroups = s.editorGroups.map((g, i) =>
      i === srcIdx ? { ...g, weight: Math.max(0.25, g.weight) } : g
    );
    nextGroups.splice(srcIdx + 1, 0, newGroup);
    // Keep all groups proportional and comfortable on new split
    const equalized = nextGroups.map((g) => ({ ...g, weight: 1 }));
    set(syncGroupFields(equalized, srcIdx + 1));
  },

  closeEditorGroup: (groupIdx) => {
    const s = get();
    if (s.editorGroups.length <= 1) return;
    const nextGroups = s.editorGroups.filter((_, i) => i !== groupIdx);
    const nextActive = Math.min(s.activeGroupIndex >= groupIdx ? Math.max(0, s.activeGroupIndex - 1) : s.activeGroupIndex, nextGroups.length - 1);
    set(syncGroupFields(nextGroups, nextActive));
  },

  closeTabInGroup: (path, groupIdx) => {
    const s = get();
    const targetIdx = Math.max(0, Math.min(s.editorGroups.length - 1, groupIdx));
    const grp = s.editorGroups[targetIdx];
    if (!grp) return;
    const nextTabs = grp.tabs.filter((t) => t !== path);
    if (nextTabs.length === 0 && s.editorGroups.length > 1) {
      s.closeEditorGroup(targetIdx);
      return;
    }
    const nextActiveFile =
      grp.activeFilePath === path ? nextTabs[nextTabs.length - 1] ?? null : grp.activeFilePath;
    const nextGroups = s.editorGroups.map((g, i) =>
      i === targetIdx ? { ...g, tabs: nextTabs, activeFilePath: nextActiveFile } : g
    );
    const focusedFile = nextGroups[s.activeGroupIndex]?.activeFilePath ?? null;
    const isSql = focusedFile ? detectLanguageClient(focusedFile).language.language_id === "sql" : false;
    set({
      ...syncGroupFields(nextGroups, s.activeGroupIndex),
      activeMode: isSql ? "sql" : "code",
    });
  },

  reorderTabInGroup: (groupIdx, fromPath, toPath) => {
    if (!fromPath || !toPath || fromPath === toPath) return;
    set((s) => {
      const targetIdx = Math.max(0, Math.min(s.editorGroups.length - 1, groupIdx));
      const grp = s.editorGroups[targetIdx];
      if (!grp) return {};
      const list = grp.tabs.slice();
      const fromIdx = list.indexOf(fromPath);
      const toIdx = list.indexOf(toPath);
      if (fromIdx === -1 || toIdx === -1) return {};
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      const nextGroups = s.editorGroups.map((g, i) => (i === targetIdx ? { ...g, tabs: list } : g));
      return syncGroupFields(nextGroups, s.activeGroupIndex);
    });
  },

  resizeAdjacentGroups: (leftIdx, leftFractionOfPair) => {
    set((s) => {
      if (leftIdx < 0 || leftIdx + 1 >= s.editorGroups.length) return {};
      const gLeft = s.editorGroups[leftIdx];
      const gRight = s.editorGroups[leftIdx + 1];
      const pairSum = gLeft.weight + gRight.weight;
      const clampedFrac = Math.min(0.85, Math.max(0.15, leftFractionOfPair));
      const nextLeftW = pairSum * clampedFrac;
      const nextRightW = pairSum * (1 - clampedFrac);
      const nextGroups = s.editorGroups.map((g, i) =>
        i === leftIdx ? { ...g, weight: nextLeftW } : i === leftIdx + 1 ? { ...g, weight: nextRightW } : g
      );
      return syncGroupFields(nextGroups, s.activeGroupIndex);
    });
  },

  equalizeEditorGroups: () => {
    set((s) => syncGroupFields(s.editorGroups.map((g) => ({ ...g, weight: 1 })), s.activeGroupIndex));
  },

  setActiveEditorGroup: (activeEditorGroup) =>
    set((s) => syncGroupFields(s.editorGroups, activeEditorGroup === 2 && s.editorGroups.length > 1 ? 1 : 0)),
  setSplitRatio: (ratio) => {
    get().resizeAdjacentGroups(0, ratio / 100);
  },
  selectSplitFile: (path) => {
    const s = get();
    if (s.editorGroups.length <= 1) {
      s.splitGroupRight(0, path);
    } else {
      const target = s.activeGroupIndex > 0 ? s.activeGroupIndex : 1;
      s.openFileInGroupIndex(path, target);
    }
  },
  openFileInGroup: (path, group) => {
    get().openFileInGroupIndex(path, group === 2 ? Math.max(1, get().activeGroupIndex || 1) : 0);
  },
  reorderTab: (group, fromPath, toPath) => {
    get().reorderTabInGroup(group === 2 ? 1 : 0, fromPath, toPath);
  },
  closeSplitTab: (path) => {
    get().closeTabInGroup(path, 1);
  },
  setEditorSplitRight: (editorSplitRight) => {
    if (!editorSplitRight) {
      set((s) => syncGroupFields(s.editorGroups.slice(0, 1), 0));
      return;
    }
    get().splitGroupRight(get().activeGroupIndex);
  },
  setSearchReplaceOpen: (searchReplaceOpen) => set({ searchReplaceOpen }),
  setActiveIdeModal: (activeIdeModal) => set({ activeIdeModal }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  updateSettings: (partial) =>
    set((s) => {
      const next = { ...s.editorSettings, ...partial };
      persistSettings(next);
      let nextInstalled = s.installedThemeIds;
      if (partial.theme && !nextInstalled.includes(partial.theme)) {
        nextInstalled = [...nextInstalled, partial.theme];
        persistInstalledThemes(nextInstalled);
      }
      return { editorSettings: next, installedThemeIds: nextInstalled };
    }),
  resetSettings: () => {
    persistSettings(DEFAULT_IDE_SETTINGS);
    set({ editorSettings: DEFAULT_IDE_SETTINGS, wordWrap: false, minimapEnabled: false, autoSaveEnabled: true });
  },
  installTheme: (themeId, activate = false) =>
    set((s) => {
      const nextInstalled = s.installedThemeIds.includes(themeId)
        ? s.installedThemeIds
        : [...s.installedThemeIds, themeId];
      persistInstalledThemes(nextInstalled);
      if (activate) {
        const nextSettings = { ...s.editorSettings, theme: themeId };
        persistSettings(nextSettings);
        return { installedThemeIds: nextInstalled, editorSettings: nextSettings };
      }
      return { installedThemeIds: nextInstalled };
    }),
  uninstallTheme: (themeId) =>
    set((s) => {
      if (themeId === "courcelink-dark") return {};
      const nextInstalled = s.installedThemeIds.filter((id) => id !== themeId);
      persistInstalledThemes(nextInstalled);
      if (s.editorSettings.theme === themeId) {
        const nextSettings = { ...s.editorSettings, theme: "courcelink-dark" };
        persistSettings(nextSettings);
        return { installedThemeIds: nextInstalled, editorSettings: nextSettings };
      }
      return { installedThemeIds: nextInstalled };
    }),
  recordFileEvent: (path, label) =>
    set((s) => {
      const existing = s.fileTimeline[path] || [];
      const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      return {
        fileTimeline: {
          ...s.fileTimeline,
          [path]: [{ id: safeUuid(), label, time }, ...existing].slice(0, 20),
        },
      };
    }),
  setIdeNotice: (ideNotice) => set({ ideNotice }),
  setTerminalSplitOpen: (terminalSplitOpen) => set({ terminalSplitOpen }),

  closeAllTabs: () => set(syncGroupFields(makeInitialGroups(null), 0)),
  saveAllFiles: async () => {
    const dirtyFiles = get().files.filter((f) => f.dirty);
    for (const f of dirtyFiles) {
      await get().saveFile(f.path);
    }
    set({ saveStatus: "saved", ideNotice: dirtyFiles.length ? `Saved ${dirtyFiles.length} file(s).` : "All files already saved." });
  },
  revertActiveFile: () => {
    const { activeFilePath, activeProject } = get();
    if (!activeFilePath) return;
    if (activeProject) {
      void get().loadProject(activeProject.id);
      set({ ideNotice: `Reverted ${activeFilePath} to saved state.` });
    }
  },
  duplicateWorkspace: async () => {
    const { activeProject, files } = get();
    const copyName = `${activeProject?.name || "workspace"}-copy`;
    await get().importFilesToProject(
      copyName,
      files.map((f) => ({ path: f.path, content: f.content }))
    );
    set({ ideNotice: `Duplicated workspace as "${copyName}".` });
  },
  replaceInFiles: (findStr, replaceStr) => {
    if (!findStr) return;
    let count = 0;
    set((s) => ({
      files: s.files.map((f) => {
        if (!f.content.includes(findStr)) return f;
        const occurrences = f.content.split(findStr).length - 1;
        count += occurrences;
        return { ...f, content: f.content.split(findStr).join(replaceStr), dirty: true };
      }),
      saveStatus: "unsaved",
      ideNotice: `Replaced ${count} occurrence(s) of "${findStr}".`,
    }));
  },
  createTerminalSession: (shell = "powershell") => {
    const id = `term-${safeUuid().slice(0, 8)}`;
    const session: TerminalSession = {
      id,
      name: shell,
      shell,
      cwdRel: "",
      entries: [
        {
          id: `${id}-init`,
          text:
            shell === "cmd"
              ? "Microsoft Windows [Command Prompt] — scoped to CourceLink workspace.\n"
              : "Windows PowerShell — scoped to CourceLink workspace.\n",
          kind: "info",
        },
      ],
      history: [],
      isBusy: false,
    };
    set((s) => ({
      terminalSessions: [...s.terminalSessions, session],
      activeTerminalId: id,
      terminalEntries: session.entries,
      bottomTabCode: "terminal",
      bottomTabSql: "terminal",
      bottomCollapsed: false,
    }));
    const st = get();
    const projKey = st.activeProject?.id || st.localFolderName || "default";
    warmedShellKeys.add(`${projKey}|${id}|${shell}`);
    const syncFiles = syncedWorkspaceKeys.has(projKey)
      ? st.files.filter((f) => f.dirty).map((f) => ({ path: f.path, content: f.content }))
      : selectTerminalSyncFiles(st.files);
    syncedWorkspaceKeys.add(projKey);
    void api.warmTerminal(projKey, shell, "", syncFiles, id).catch(() => {});
  },
  selectTerminalSession: (id) => {
    const found = get().terminalSessions.find((t) => t.id === id);
    if (!found) return;
    set({
      activeTerminalId: id,
      terminalEntries: found.entries,
      bottomTabCode: "terminal",
      bottomTabSql: "terminal",
      bottomCollapsed: false,
    });
  },
  closeTerminalSession: (id) => {
    set((s) => {
      if (s.terminalSessions.length <= 1) {
        const resetSession: TerminalSession = {
          ...s.terminalSessions[0],
          entries: [],
          cwdRel: "",
        };
        return {
          terminalSessions: [resetSession],
          activeTerminalId: resetSession.id,
          terminalEntries: [],
        };
      }
      const next = s.terminalSessions.filter((t) => t.id !== id);
      const nextActive = s.activeTerminalId === id ? next[next.length - 1] : next.find((t) => t.id === s.activeTerminalId) || next[0];
      return {
        terminalSessions: next,
        activeTerminalId: nextActive.id,
        terminalEntries: nextActive.entries,
      };
    });
  },
  clearActiveTerminal: () => {
    set((s) => {
      const updated = s.terminalSessions.map((t) =>
        t.id === s.activeTerminalId ? { ...t, entries: [] } : t
      );
      return { terminalSessions: updated, terminalEntries: [] };
    });
  },
  appendToActiveTerminal: (text, kind = "output") => {
    if (!text) return;
    const norm = text.replace(/\r\n/g, "\n");
    set((s) => {
      const updated = s.terminalSessions.map((t) => {
        if (t.id !== s.activeTerminalId) return t;
        const entries = [...t.entries];
        const last = entries[entries.length - 1];
        if (last && last.kind === kind && kind !== "input" && entries.length > 0) {
          const merged = last.text + norm;
          entries[entries.length - 1] = {
            ...last,
            text: merged.length > 100_000 ? merged.slice(-100_000) : merged,
          };
        } else {
          entries.push({ id: safeUuid(), text: norm.length > 100_000 ? norm.slice(-100_000) : norm, kind });
        }
        return { ...t, entries: entries.slice(-400) };
      });
      const active = updated.find((t) => t.id === s.activeTerminalId);
      return {
        terminalSessions: updated,
        terminalEntries: active?.entries || s.terminalEntries,
      };
    });
  },
  sendLiveStdin: async (line, eof = false) => {
    const jobId = get().activeJobId;
    if (!jobId) return;
    if (!eof) {
      get().appendToActiveTerminal(`${line}\n`, "input");
    } else {
      get().appendToActiveTerminal("^D\n", "info");
    }
    try {
      await api.sendExecutionStdin(jobId, eof ? "" : `${line}\n`, eof);
    } catch (e) {
      get().appendToActiveTerminal(
        `${e instanceof Error ? e.message : "Failed to send input to process"}\n`,
        "error"
      );
    }
  },
  runTerminalCommand: async (rawCmd) => {
    const cmd = rawCmd.trim();
    if (!cmd) return;
    const {
      activeTerminalId,
      terminalSessions,
      activeProject,
      localFolderName,
      files,
      appendToActiveTerminal,
      clearActiveTerminal,
    } = get();
    const sess = terminalSessions.find((t) => t.id === activeTerminalId) || terminalSessions[0];
    if (!sess) return;

    const projLabel = activeProject?.name || localFolderName || "Workspace";
    const locSuffix = sess.cwdRel ? `\\${sess.cwdRel.replace(/\//g, "\\")}` : "";
    const promptPrefix =
      sess.shell === "cmd"
        ? `C:\\CourceLink\\${projLabel}${locSuffix}>`
        : `PS CourceLink\\${projLabel}${locSuffix}>`;

    appendToActiveTerminal(`${promptPrefix} ${cmd}\n`, "input");

    // Save in command history
    set((s) => ({
      terminalSessions: s.terminalSessions.map((t) =>
        t.id === sess.id ? { ...t, history: [...t.history, cmd].slice(-100) } : t
      ),
      bottomTabCode: "terminal",
      bottomTabSql: "terminal",
      bottomCollapsed: false,
    }));

    const parts = cmd.split(/\s+/);
    const op = parts[0].toLowerCase();
    const arg = parts.slice(1).join(" ");

    if (op === "clear" || op === "cls") {
      clearActiveTerminal();
      return;
    }
    if (op === "cmd" && parts.length === 1) {
      set((s) => ({
        terminalSessions: s.terminalSessions.map((t) =>
          t.id === sess.id ? { ...t, shell: "cmd", name: "cmd" } : t
        ),
      }));
      appendToActiveTerminal("Switched shell to Command Prompt (cmd).\n", "info");
      return;
    }
    if ((op === "powershell" || op === "pwsh") && parts.length === 1) {
      set((s) => ({
        terminalSessions: s.terminalSessions.map((t) =>
          t.id === sess.id ? { ...t, shell: "powershell", name: "powershell" } : t
        ),
      }));
      appendToActiveTerminal("Switched shell to Windows PowerShell.\n", "info");
      return;
    }
    if (op === "run" || op === "run-code" || op === "debug") {
      if (arg && files.some((f) => f.path === arg)) get().selectFile(arg);
      if (op === "debug") {
        await get().debugActiveFile();
      } else {
        await get().runActiveFile(op === "run-code" ? "run_code" : "run_extension");
      }
      return;
    }

    // Pure directory navigation (cd) uses fast cwd update
    const terminalProjectKey = activeProject?.id || localFolderName || "default";
    const alreadySynced = syncedWorkspaceKeys.has(terminalProjectKey);
    const terminalSyncFiles = alreadySynced
      ? files.filter((f) => f.dirty).map((f) => ({ path: f.path, content: f.content }))
      : selectTerminalSyncFiles(files);
    syncedWorkspaceKeys.add(terminalProjectKey);
    if (op === "cd" || op === "cd..") {
      try {
        const { result } = await api.execTerminal(
          terminalProjectKey,
          sess.shell,
          sess.cwdRel,
          cmd,
          terminalSyncFiles,
          sess.id
        );
        if (result.stdout) appendToActiveTerminal(result.stdout, "output");
        if (result.stderr) appendToActiveTerminal(result.stderr, "error");
        set((s) => ({
          terminalSessions: s.terminalSessions.map((t) =>
            t.id === sess.id ? { ...t, cwdRel: result.cwd_rel } : t
          ),
        }));
      } catch (e) {
        appendToActiveTerminal(`${e instanceof Error ? e.message : "cd failed"}\n`, "error");
      }
      return;
    }

    // Stream shell execution live via persistent warm shell + SSE
    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }

    set((s) => ({
      isRunningCode: true,
      execStatus: "running",
      terminalSessions: s.terminalSessions.map((t) =>
        t.id === sess.id ? { ...t, isBusy: true } : t
      ),
    }));

    try {
      const { job } = await api.startTerminalJob(
        terminalProjectKey,
        sess.shell,
        sess.cwdRel,
        cmd,
        terminalSyncFiles,
        sess.id
      );
      set({ activeJobId: job.id });

      const es = new EventSource(api.streamExecutionUrl(job.id));
      activeEventSource = es;

      es.onmessage = (msg) => {
        try {
          const ev = JSON.parse(msg.data) as { type: string; payload: string; status?: string };
          if (ev.type === "stdout") {
            appendToActiveTerminal(ev.payload, "output");
            set((s) => ({ stdout: s.stdout + ev.payload }));
          } else if (ev.type === "stderr") {
            appendToActiveTerminal(ev.payload, "error");
            set((s) => ({ stderr: s.stderr + ev.payload }));
          } else if (ev.type === "done") {
            const curSess = get().terminalSessions.find((t) => t.id === sess.id);
            const lastEntry = curSess?.entries[curSess.entries.length - 1];
            if (lastEntry && !lastEntry.text.endsWith("\n")) {
              appendToActiveTerminal("\n", "output");
            }
            set((s) => ({
              isRunningCode: false,
              activeJobId: null,
              execStatus: ev.payload,
              terminalSessions: s.terminalSessions.map((t) =>
                t.id === sess.id ? { ...t, isBusy: false } : t
              ),
            }));
            es.close();
            activeEventSource = null;
          }
        } catch {
          // ignore
        }
      };

      es.onerror = () => {
        es.close();
        activeEventSource = null;
        set((s) => ({
          isRunningCode: false,
          activeJobId: null,
          terminalSessions: s.terminalSessions.map((t) =>
            t.id === sess.id ? { ...t, isBusy: false } : t
          ),
        }));
      };
    } catch (e) {
      appendToActiveTerminal(
        `${e instanceof Error ? e.message : "Failed to run terminal command."}\n`,
        "error"
      );
      set((s) => ({
        isRunningCode: false,
        activeJobId: null,
        terminalSessions: s.terminalSessions.map((t) =>
          t.id === sess.id ? { ...t, isBusy: false } : t
        ),
      }));
    }
  },
  runSelectedCode: async (selectedText) => {
    const trimmed = selectedText.trim();
    if (!trimmed) {
      set({ ideNotice: "Select code in the editor first to run selected text." });
      return;
    }
    if (get().activeMode === "sql") {
      await get().runSqlQuery(trimmed);
      return;
    }
    const det = detectLanguageFromContent(trimmed, get().activeFilePath || "selection.py");
    set({
      bottomCollapsed: false,
      bottomTabCode: "output",
      execStatus: "running",
      stdout: "",
      stderr: "",
    });
    if (det.language.language_id === "javascript") {
      const res = await runJavaScriptInWorker(trimmed);
      set({
        execStatus: `${res.status} (${res.durationMs}ms)`,
        stdout: res.stdout,
        stderr: res.stderr,
        execCompletedOk: res.status === "completed",
      });
      return;
    }
    const ext = det.language.supported_extensions[0] || ".py";
    const tempPath = `_selection${ext}`;
    const inlineFiles = [{ path: tempPath, content: trimmed }];
    try {
      const { job } = await api.submitExecution(
        get().activeProject?.id || "local",
        tempPath,
        get().stdin,
        inlineFiles,
        "run_code"
      );
      const es = new EventSource(api.streamExecutionUrl(job.id));
      es.onmessage = (msg) => {
        try {
          const ev = JSON.parse(msg.data) as { type: string; payload: string; status?: string };
          if (ev.type === "stdout") set((s) => ({ stdout: s.stdout + ev.payload }));
          else if (ev.type === "stderr") set((s) => ({ stderr: s.stderr + ev.payload }));
          else if (ev.type === "done") {
            set({ execStatus: ev.payload, execCompletedOk: ev.status === "completed" });
            es.close();
          }
        } catch {
          // ignore
        }
      };
    } catch (e) {
      set({ stderr: e instanceof Error ? e.message : "Failed to run selected text", bottomTabCode: "errors" });
    }
  },

  loadProject: async (projectId) => {
    const res = await api.getProject(projectId);
    const files = res.files || [];
    const firstPath = files[0]?.path ?? null;
    set({
      activeProject: res.project,
      workspaceMode: res.project.workspace_type,
      localFolderName: null,
      localHandles: null,
      files,
      folders: [],
      ...syncGroupFields(makeInitialGroups(firstPath), 0),
      saveStatus: "saved",
      syncConflicts: [],
    });
  },

  createProject: async (name, description, template) => {
    const res = await api.createProject(name, description, "cloud", template);
    const files = res.files || [];
    const firstPath = files[0]?.path ?? null;
    set((s) => ({
      projects: [res.project, ...s.projects],
      activeProject: res.project,
      workspaceMode: "cloud",
      localFolderName: null,
      localHandles: null,
      files,
      folders: [],
      ...syncGroupFields(makeInitialGroups(firstPath), 0),
      saveStatus: "saved",
    }));
  },

  openLocalFolderEntries: (folderName, files, folders, handleState = null) => {
    const isVisibleFile = (p: string) =>
      !p.startsWith(".") && !p.includes("/.") && !p.split("/").pop()?.startsWith(".");
    const preferred =
      files.find((f) => !f.path.includes("/") && isVisibleFile(f.path))?.path ??
      files.find((f) => isVisibleFile(f.path))?.path ??
      files[0]?.path ??
      null;
    const isSql = preferred ? detectLanguageClient(preferred).language.language_id === "sql" : false;
    const activeObj = preferred ? files.find((f) => f.path === preferred) : null;
    set((s) => ({
      activeProject: null,
      workspaceMode: "local",
      localFolderName: folderName,
      localHandles: handleState,
      files,
      folders,
      ...syncGroupFields(makeInitialGroups(preferred), 0),
      activeMode: isSql ? "sql" : "code",
      sqlContent: isSql && activeObj ? activeObj.content : s.sqlContent,
      saveStatus: "saved",
      syncConflicts: [],
      terminalSessions: s.terminalSessions.map((t) => ({ ...t, cwdRel: "" })),
    }));
    void saveRecoverySnapshot(folderName, files);
  },

  openLocalFolder: async () => {
    const { folderName, files, folders, handleState } = await pickAndReadLocalFolder();
    get().openLocalFolderEntries(folderName, files, folders, handleState);
  },

  openLocalFolderFromInput: async (fileList) => {
    const { folderName, files, folders } = await readFilesFromDirectoryInput(fileList);
    get().openLocalFolderEntries(folderName, files, folders, null);
  },

  openLocalFiles: async (entries, folderName) => {
    if (entries.length === 0) return;
    const { files: currentFiles, workspaceMode, activeProject, localHandles } = get();
    const allPaths = Array.from(
      new Set([...currentFiles.map((f) => f.path), ...entries.map((e) => e.path.replace(/^\/+/, ""))])
    );

    const nextFiles = [...currentFiles];
    const folderSet = new Set(get().folders);
    const addedPaths: string[] = [];

    for (const raw of entries) {
      const cleanPath = raw.path.trim().replace(/^\/+/, "");
      if (!cleanPath) continue;
      addedPaths.push(cleanPath);

      const parts = cleanPath.split("/");
      for (let i = 1; i < parts.length; i++) {
        folderSet.add(parts.slice(0, i).join("/"));
      }

      const det = detectLanguageClient(cleanPath, allPaths);
      const hash = await sha256Hex(raw.content);
      const existingIdx = nextFiles.findIndex((f) => f.path === cleanPath);

      const fileObj: WorkspaceFile = {
        ...(existingIdx >= 0 ? nextFiles[existingIdx] : {}),
        path: cleanPath,
        detected_language: det.language.language_id,
        content: raw.content,
        content_hash: hash,
        version: existingIdx >= 0 ? nextFiles[existingIdx].version : 1,
        dirty: false,
      };

      if (workspaceMode === "local" && localHandles) {
        try {
          await writeLocalFile(localHandles, cleanPath, raw.content);
        } catch {
          // keep in memory even if handle write unavailable
        }
      } else if (workspaceMode === "cloud" && activeProject) {
        try {
          const res = await api.putFile(
            activeProject.id,
            cleanPath,
            raw.content,
            existingIdx >= 0 ? nextFiles[existingIdx].version : 0
          );
          fileObj.id = res.file.id;
          fileObj.version = res.file.version;
          fileObj.content_hash = res.file.content_hash;
        } catch {
          fileObj.dirty = true;
        }
      }

      if (existingIdx >= 0) {
        nextFiles[existingIdx] = fileObj;
      } else {
        nextFiles.push(fileObj);
      }
    }

    nextFiles.sort((a, b) => a.path.localeCompare(b.path));
    const lastOpened = addedPaths[addedPaths.length - 1] || null;
    const isSql = lastOpened
      ? detectLanguageClient(lastOpened, allPaths).language.language_id === "sql"
      : false;
    const openedObj = lastOpened ? nextFiles.find((f) => f.path === lastOpened) : null;

    set((s) => ({
      localFolderName:
        s.workspaceMode === "local" ? s.localFolderName || folderName || "Local Files" : folderName || s.localFolderName,
      files: nextFiles,
      folders: Array.from(folderSet).sort((a, b) => a.localeCompare(b)),
      openTabs: Array.from(new Set([...s.openTabs, ...addedPaths])),
      activeFilePath: lastOpened ?? s.activeFilePath,
      activeMode: isSql ? "sql" : "code",
      sqlContent: isSql && openedObj ? openedObj.content : s.sqlContent,
      saveStatus: "saved",
    }));
    if (isSql && !get().sqlEngineReady && !get().sqlEngineLoading) {
      void get().initSqlLab();
    }
  },

  importFilesToProject: async (name, entries) => {
    const res = await api.importFiles(name, entries);
    const projectsRes = await api.listProjects();
    set({ projects: projectsRes.projects });
    await get().loadProject(res.project_id);
  },

  selectFile: (path, group) => {
    const st = get();
    const targetIdx = group !== undefined ? Math.max(0, group - 1) : st.activeGroupIndex;
    st.openFileInGroupIndex(path, targetIdx);
  },

  closeTab: (path) => {
    get().closeTabInGroup(path, 0);
  },

  createFile: async (rawPath) => {
    const clean = rawPath.trim().replace(/^\/+/, "");
    if (!clean) return;
    const { files, activeProject, workspaceMode, localHandles } = get();
    if (files.some((f) => f.path === clean)) {
      get().selectFile(clean);
      return;
    }
    const allPaths = [...files.map((f) => f.path), clean];
    const det = detectLanguageClient(clean, allPaths);
    let initialContent = det.language.default_template || "";
    if (det.language.language_id === "java") {
      const base = clean.split("/").pop() || clean;
      const stem = base.replace(/\.java$/i, "");
      if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(stem)) {
        initialContent = initialContent.replace("public class Main", `public class ${stem}`);
      }
    }

    const newFile: WorkspaceFile = {
      path: clean,
      detected_language: det.language.language_id,
      content: initialContent,
      version: 1,
      dirty: false,
    };

    if (workspaceMode === "local" && localHandles) {
      await writeLocalFile(localHandles, clean, initialContent);
    } else if (activeProject) {
      const res = await api.putFile(activeProject.id, clean, initialContent, 0);
      newFile.id = res.file.id;
      newFile.version = res.file.version;
      newFile.content_hash = res.file.content_hash;
    }

    const isSql = det.language.language_id === "sql";
    const parentSegments = clean.split("/");
    const parentFolders: string[] = [];
    for (let i = 1; i < parentSegments.length; i++) {
      parentFolders.push(parentSegments.slice(0, i).join("/"));
    }

    set((s) => {
      const idx = Math.max(0, Math.min(s.editorGroups.length - 1, s.activeGroupIndex));
      const nextGroups = s.editorGroups.map((g, i) =>
        i === idx ? { ...g, tabs: [...g.tabs, clean], activeFilePath: clean } : g
      );
      return {
        files: [...s.files, newFile].sort((a, b) => a.path.localeCompare(b.path)),
        folders: Array.from(new Set([...s.folders, ...parentFolders])).sort((a, b) =>
          a.localeCompare(b)
        ),
        ...syncGroupFields(nextGroups, idx),
        activeMode: isSql ? "sql" : "code",
        sqlContent: isSql ? initialContent : s.sqlContent,
        saveStatus: "saved",
      };
    });
    if (isSql && !get().sqlEngineReady && !get().sqlEngineLoading) {
      void get().initSqlLab();
    }
  },

  createFolder: async (rawFolder) => {
    const clean = rawFolder.trim().replace(/^\/+|\/+$/g, "");
    if (!clean) return;
    const { workspaceMode, localHandles } = get();
    if (workspaceMode === "local" && localHandles) {
      try {
        await createLocalFolder(localHandles, clean);
      } catch {
        // non-fatal; still keep folder node in explorer
      }
    }
    const parts = clean.split("/").filter(Boolean);
    const additions: string[] = [];
    for (let i = 1; i <= parts.length; i++) {
      additions.push(parts.slice(0, i).join("/"));
    }
    set((s) => ({
      folders: Array.from(new Set([...s.folders, ...additions])).sort((a, b) => a.localeCompare(b)),
    }));
  },

  renameFolder: async (oldPrefix, newPrefix) => {
    const cleanOld = oldPrefix.trim().replace(/^\/+|\/+$/g, "");
    const cleanNew = newPrefix.trim().replace(/^\/+|\/+$/g, "");
    if (!cleanOld || !cleanNew || cleanOld === cleanNew) return;
    const matchingFiles = get().files.filter(
      (f) => f.path === cleanOld || f.path.startsWith(`${cleanOld}/`)
    );
    for (const f of matchingFiles) {
      const nextPath = cleanNew + f.path.slice(cleanOld.length);
      await get().renameFile(f.path, nextPath);
    }
    set((s) => ({
      folders: Array.from(
        new Set(
          s.folders.map((dir) =>
            dir === cleanOld || dir.startsWith(`${cleanOld}/`)
              ? cleanNew + dir.slice(cleanOld.length)
              : dir
          )
        )
      ).sort((a, b) => a.localeCompare(b)),
    }));
  },

  deleteFolder: async (folderPath) => {
    const clean = folderPath.trim().replace(/^\/+|\/+$/g, "");
    if (!clean) return;
    const prefix = `${clean}/`;
    const toDelete = get().files.filter((f) => f.path === clean || f.path.startsWith(prefix));
    const { activeProject, workspaceMode } = get();
    if (workspaceMode !== "local" && activeProject) {
      for (const f of toDelete) {
        await api.deleteFile(activeProject.id, f.path);
      }
    }
    set((s) => {
      const nextFiles = s.files.filter((f) => !f.path.startsWith(prefix) && f.path !== clean);
      const nextFolders = s.folders.filter((dir) => dir !== clean && !dir.startsWith(prefix));
      const nextGroups = s.editorGroups.map((g) => {
        const tabs = g.tabs.filter((t) => !t.startsWith(prefix) && t !== clean);
        const active =
          g.activeFilePath && (g.activeFilePath.startsWith(prefix) || g.activeFilePath === clean)
            ? tabs[tabs.length - 1] ?? null
            : g.activeFilePath;
        return { ...g, tabs, activeFilePath: active };
      });
      return {
        files: nextFiles,
        folders: nextFolders,
        ...syncGroupFields(nextGroups, s.activeGroupIndex),
      };
    });
  },

  renameFile: async (oldPath, newPath) => {
    const cleanNew = newPath.trim().replace(/^\/+/, "");
    if (!cleanNew || cleanNew === oldPath) return;
    const { activeProject, workspaceMode } = get();
    const det = detectLanguageClient(cleanNew, get().files.map((f) => f.path));
    if (workspaceMode !== "local" && activeProject) {
      const res = await api.renameFile(activeProject.id, oldPath, cleanNew);
      set((s) => {
        const nextGroups = s.editorGroups.map((g) => ({
          ...g,
          tabs: g.tabs.map((t) => (t === oldPath ? cleanNew : t)),
          activeFilePath: g.activeFilePath === oldPath ? cleanNew : g.activeFilePath,
        }));
        return {
          files: s.files
            .map((f) => (f.path === oldPath ? { ...f, path: res.file.path, detected_language: res.file.detected_language } : f))
            .sort((a, b) => a.path.localeCompare(b.path)),
          ...syncGroupFields(nextGroups, s.activeGroupIndex),
        };
      });
    } else {
      set((s) => {
        const nextGroups = s.editorGroups.map((g) => ({
          ...g,
          tabs: g.tabs.map((t) => (t === oldPath ? cleanNew : t)),
          activeFilePath: g.activeFilePath === oldPath ? cleanNew : g.activeFilePath,
        }));
        return {
          files: s.files
            .map((f) => (f.path === oldPath ? { ...f, path: cleanNew, detected_language: det.language.language_id } : f))
            .sort((a, b) => a.path.localeCompare(b.path)),
          ...syncGroupFields(nextGroups, s.activeGroupIndex),
        };
      });
    }
  },

  deleteFile: async (path) => {
    const { activeProject, workspaceMode } = get();
    if (workspaceMode !== "local" && activeProject) {
      await api.deleteFile(activeProject.id, path);
    }
    set((s) => {
      const nextFiles = s.files.filter((f) => f.path !== path);
      const nextGroups = s.editorGroups.map((g) => {
        const tabs = g.tabs.filter((t) => t !== path);
        const active = g.activeFilePath === path ? tabs[tabs.length - 1] ?? null : g.activeFilePath;
        return { ...g, tabs, activeFilePath: active };
      });
      return { files: nextFiles, ...syncGroupFields(nextGroups, s.activeGroupIndex) };
    });
  },

  updateFileContent: (path, content) => {
    set((s) => {
      const idx = s.files.findIndex((f) => f.path === path);
      if (idx === -1 || s.files[idx].content === content) return {};
      const nextFiles = s.files.slice();
      nextFiles[idx] = { ...s.files[idx], content, dirty: true };
      return { files: nextFiles, saveStatus: "unsaved" };
    });

    // Debounce IndexedDB crash-recovery writes so typing never thrashes disk or CPU
    if (snapshotTimer) clearTimeout(snapshotTimer);
    snapshotTimer = setTimeout(() => {
      const st = get();
      const projId = st.activeProject?.id || st.localFolderName || "local";
      void saveRecoverySnapshot(projId, st.files);
    }, 2500);

    // Debounced autosave (1.2s) only when Auto Save is enabled
    if (autosaveTimer) clearTimeout(autosaveTimer);
    if (get().autoSaveEnabled) {
      autosaveTimer = setTimeout(() => {
        void get().saveFile(path);
      }, get().editorSettings.autoSaveDelay || 1200);
    }

    // Live Server auto-reload when HTML / CSS / JS changes
    if (get().liveServerActive && /\.(html?|css|js)$/i.test(path)) {
      if (liveReloadTimer) clearTimeout(liveReloadTimer);
      liveReloadTimer = setTimeout(() => {
        const st = get();
        if (!st.liveServerActive) return;
        const resolved = resolveLiveServerDocument(st.files, st.liveServerEntryPath || st.activeFilePath);
        if (resolved) {
          set({ htmlPreviewDoc: resolved.doc });
        }
      }, 160);
    }
  },

  saveFile: async (targetPath) => {
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }
    const stNow = get();
    const focusedPath =
      stNow.editorGroups[stNow.activeGroupIndex]?.activeFilePath ?? stNow.activeFilePath;
    const path = targetPath || focusedPath;
    if (!path) return;
    const file = get().files.find((f) => f.path === path);
    if (!file) return;

    set({ saveStatus: "saving" });
    try {
      const { workspaceMode, localHandles, activeProject } = get();
      if (workspaceMode === "local") {
        if (localHandles) {
          await writeLocalFile(localHandles, file.path, file.content);
        } else {
          await saveRecoverySnapshot(get().localFolderName || "local", get().files);
        }
        const h = await sha256Hex(file.content);
        set((s) => ({
          files: s.files.map((f) =>
            f.path === path ? { ...f, dirty: false, content_hash: h, version: f.version + 1 } : f
          ),
          saveStatus: "saved",
        }));
        return;
      }

      if (activeProject) {
        let res;
        try {
          res = await api.putFile(activeProject.id, file.path, file.content, file.version);
        } catch (firstErr) {
          const fe = firstErr as { status?: number };
          if (fe.status === 409) {
            res = await api.putFile(activeProject.id, file.path, file.content, 0);
          } else {
            throw firstErr;
          }
        }
        set((s) => ({
          files: s.files.map((f) =>
            f.path === path
              ? {
                  ...f,
                  dirty: false,
                  version: res.file.version,
                  content_hash: res.file.content_hash,
                  detected_language: res.file.detected_language,
                }
              : f
          ),
          saveStatus: "saved",
        }));
      }
    } catch (err) {
      const e = err as { status?: number; data?: { cloud_file?: WorkspaceFile } };
      if (e.status === 409 && e.data?.cloud_file) {
        set((s) => ({
          saveStatus: "error",
          syncConflicts: [
            ...s.syncConflicts.filter((c) => c.path !== path),
            { path, cloud_file: e.data!.cloud_file!, local_content: file.content },
          ],
        }));
      } else {
        set({ saveStatus: "error" });
      }
    }
  },

  syncWithCloud: async (force = false) => {
    const { activeProject, files } = get();
    if (!activeProject) return;
    set({ saveStatus: "saving" });
    try {
      const payload = await Promise.all(
        files.map(async (f) => ({
          path: f.path,
          content: f.content,
          base_version: f.version,
          local_hash: await sha256Hex(f.content),
        }))
      );
      const res = await api.syncPush(activeProject.id, payload, force);
      set((s) => ({
        files: s.files.map((f) => {
          const updated = res.pushed.find((p) => p.path === f.path);
          return updated
            ? { ...f, version: updated.version, content_hash: updated.content_hash, dirty: false }
            : f;
        }),
        syncConflicts: res.conflicts || [],
        saveStatus: "saved",
      }));
    } catch (err) {
      const e = err as { status?: number; data?: { conflicts?: SyncConflict[] } };
      if (e.status === 409 && e.data?.conflicts) {
        set({ syncConflicts: e.data.conflicts, saveStatus: "error" });
      } else {
        set({ saveStatus: "error" });
      }
    }
  },

  resolveConflict: async (path, resolution) => {
    const { activeProject, syncConflicts } = get();
    const conflict = syncConflicts.find((c) => c.path === path);
    if (!conflict || !activeProject) return;

    if (resolution === "keep_cloud") {
      set((s) => ({
        files: s.files.map((f) =>
          f.path === path
            ? {
                ...f,
                content: conflict.cloud_file.content,
                version: conflict.cloud_file.version,
                content_hash: conflict.cloud_file.content_hash,
                dirty: false,
              }
            : f
        ),
        syncConflicts: s.syncConflicts.filter((c) => c.path !== path),
        saveStatus: "saved",
      }));
    } else {
      const res = await api.putFile(activeProject.id, path, conflict.local_content, 0);
      set((s) => ({
        files: s.files.map((f) =>
          f.path === path
            ? { ...f, version: res.file.version, content_hash: res.file.content_hash, dirty: false }
            : f
        ),
        syncConflicts: s.syncConflicts.filter((c) => c.path !== path),
        saveStatus: "saved",
      }));
    }
  },

  toggleBreakpoint: (path, line) => {
    set((s) => {
      const existing = s.breakpoints[path] || [];
      const next = existing.includes(line)
        ? existing.filter((l) => l !== line)
        : [...existing, line].sort((a, b) => a - b);
      return { breakpoints: { ...s.breakpoints, [path]: next } };
    });
  },

  enableAllBreakpoints: () => set({ breakpointsDisabled: false }),
  disableAllBreakpoints: () => set({ breakpointsDisabled: true }),
  removeAllBreakpoints: () => set({ breakpoints: {}, breakpointsDisabled: false }),

  debugActiveFile: async () => {
    const stNow = get();
    const activeFilePath =
      stNow.editorGroups[stNow.activeGroupIndex]?.activeFilePath ?? stNow.activeFilePath;
    const { files, activeProject, workspaceMode, stdin, breakpoints, breakpointsDisabled } = stNow;
    if (!activeFilePath) return;
    const currentFile = files.find((f) => f.path === activeFilePath);
    if (!currentFile) return;
    if (currentFile.dirty) await get().saveFile(activeFilePath);

    const det = detectLanguageClient(activeFilePath, files.map((f) => f.path));

    // Support SQL line-by-line debugging by stepping through individual SQL statements
    if (det.language.language_id === "sql") {
      const lines = currentFile.content.split(/\r?\n/);
      const sqlSteps: DebugStep[] = [];
      lines.forEach((raw, idx) => {
        const trimmed = raw.trim();
        if (!trimmed || trimmed.startsWith("--")) return;
        sqlSteps.push({
          line: idx + 1,
          function: "sql_session",
          locals: { engine: get().sqlEngine, statement: trimmed.slice(0, 60) },
          hit_breakpoint: !breakpointsDisabled && (breakpoints[activeFilePath] || []).includes(idx + 1),
          code: trimmed,
        });
      });
      await get().runSqlQuery(currentFile.content);
      set({
        activeMode: "code",
        debugSteps: sqlSteps,
        debugStepIndex: sqlSteps.length > 0 ? 0 : -1,
        debugPaused: sqlSteps.length > 0,
        debugActiveLine: sqlSteps[0]?.line ?? null,
        isDebugging: sqlSteps.length > 0,
        isRunningCode: sqlSteps.length > 0,
        bottomTabCode: "debug",
        bottomCollapsed: false,
        debugSummary: `SQL Debugger paused at line ${sqlSteps[0]?.line ?? 1} (${sqlSteps.length} SQL lines traced).`,
      });
      return;
    }

    if (!det.language.runnable || det.language.language_id === "html") {
      set({
        bottomCollapsed: false,
        bottomTabCode: "debug",
        debugSummary: `Debug trace is supported for Python, C++, C, Java, JS/TS, Go, and SQL files.`,
      });
      return;
    }

    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }

    const bps = breakpointsDisabled ? [] : breakpoints[activeFilePath] || [];
    set({
      runMode: "debug",
      isRunningCode: true,
      isDebugging: true,
      debugPaused: false,
      debugActiveLine: null,
      debugStepIndex: -1,
      execStatus: "debugging",
      execRuntimeLabel: `${det.language.runtime_id} (Line-by-Line Debugger)`,
      execDurationSec: null,
      execCompletedOk: false,
      stdout: "",
      stderr: "",
      debugSteps: [],
      debugSummary: `Launching line-by-line debugger on ${activeFilePath}...`,
      bottomTabCode: "debug",
      bottomCollapsed: false,
    });

    try {
      // Always send current editor buffers so execution reflects exact code written in the editor
      const execTargetPath =
        det.language.language_id === "java"
          ? resolveJavaExecTarget(activeFilePath, currentFile.content)
          : activeFilePath;
      const inlineFiles = files.map((f) =>
        f.path === activeFilePath && execTargetPath !== activeFilePath
          ? { path: execTargetPath, content: f.content }
          : { path: f.path, content: f.content }
      );
      const { job } = await api.submitExecution(
        activeProject?.id || "local",
        execTargetPath,
        stdin,
        inlineFiles,
        "debug",
        bps
      );
      set({ activeJobId: job.id });

      const es = new EventSource(api.streamExecutionUrl(job.id));
      activeEventSource = es;

      es.onmessage = (msg) => {
        try {
          const ev = JSON.parse(msg.data) as { type: string; payload: string; status?: string };
          if (ev.type === "status") {
            set({ execStatus: ev.status || "debugging" });
          } else if (ev.type === "stdout") {
            set((s) => ({ stdout: appendBoundedOutput(s.stdout, ev.payload) }));
          } else if (ev.type === "stderr") {
            set((s) => ({ stderr: appendBoundedOutput(s.stderr, ev.payload) }));
          } else if (ev.type === "debug") {
            try {
              const parsed = JSON.parse(ev.payload) as { steps?: DebugStep[]; event?: string };
              if (parsed.steps) {
                const firstBpIdx = parsed.steps.findIndex((st) => st.hit_breakpoint);
                const startIdx = firstBpIdx >= 0 ? firstBpIdx : parsed.steps.length > 0 ? 0 : -1;
                set({
                  debugSteps: parsed.steps,
                  debugStepIndex: startIdx,
                  debugActiveLine: startIdx >= 0 ? parsed.steps[startIdx].line : null,
                  debugPaused: startIdx >= 0,
                  debugSummary:
                    startIdx >= 0
                      ? `Paused at line ${parsed.steps[startIdx].line} (step ${startIdx + 1}/${parsed.steps.length}) — use F10 Step Over, F5 Continue.`
                      : `Captured ${parsed.steps.length} execution trace steps.`,
                });
              }
            } catch {
              set({ debugSummary: ev.payload });
            }
          } else if (ev.type === "done") {
            const msMatch = /(\d+)ms/.exec(ev.payload);
            const sec = msMatch ? (Number(msMatch[1]) / 1000).toFixed(2) : null;
            const ok = ev.status === "completed" || ev.payload.includes("completed");
            set((s) => {
              const stayPaused = ok && s.debugSteps.length > 0;
              return {
                isRunningCode: stayPaused,
                isDebugging: stayPaused,
                debugPaused: stayPaused,
                debugActiveLine: stayPaused && s.debugStepIndex >= 0 ? s.debugSteps[s.debugStepIndex]?.line ?? null : null,
                execStatus: stayPaused ? `Paused at line ${s.debugSteps[s.debugStepIndex]?.line ?? 1}` : ev.payload,
                execDurationSec: sec,
                execCompletedOk: ok,
                activeJobId: null,
                debugSummary:
                  stayPaused
                    ? `Paused on line ${s.debugSteps[s.debugStepIndex]?.line ?? 1} (step ${s.debugStepIndex + 1} of ${s.debugSteps.length}). Step line-by-line with F10 / F11 / F5.`
                    : ok
                    ? `Debug finished in ${sec ?? "0.00"}s.`
                    : "Debug run stopped with errors — inspect Errors tab.",
              };
            });
            es.close();
            activeEventSource = null;
          }
        } catch {
          // ignore
        }
      };
      es.onerror = () => {
        es.close();
        activeEventSource = null;
        set({ isRunningCode: false, isDebugging: false, debugPaused: false });
      };
    } catch (e) {
      set({
        isRunningCode: false,
        isDebugging: false,
        debugPaused: false,
        execStatus: "failed",
        stderr: e instanceof Error ? e.message : "Failed to start debug session",
        bottomTabCode: "errors",
      });
    }
  },

  debugContinue: () => {
    const { debugSteps, debugStepIndex } = get();
    if (!debugSteps.length) return;
    const nextBp = debugSteps.findIndex((s, i) => i > debugStepIndex && s.hit_breakpoint);
    if (nextBp >= 0) {
      const st = debugSteps[nextBp];
      set({
        debugStepIndex: nextBp,
        debugActiveLine: st.line,
        debugSummary: `Hit breakpoint at line ${st.line} (step ${nextBp + 1}/${debugSteps.length}).`,
      });
    } else {
      set({
        isRunningCode: false,
        isDebugging: false,
        debugPaused: false,
        debugActiveLine: null,
        debugStepIndex: debugSteps.length - 1,
        execStatus: "completed (debug session finished)",
        debugSummary: `Finished stepping through all ${debugSteps.length} line(s).`,
      });
    }
  },

  debugStepOver: () => {
    const { debugSteps, debugStepIndex } = get();
    if (!debugSteps.length) return;
    const nextIdx = debugStepIndex + 1;
    if (nextIdx >= debugSteps.length) {
      get().debugContinue();
      return;
    }
    const st = debugSteps[nextIdx];
    set({
      debugStepIndex: nextIdx,
      debugActiveLine: st.line,
      debugSummary: `Line ${st.line} [${st.function}] (step ${nextIdx + 1}/${debugSteps.length})`,
    });
  },

  debugStepInto: () => {
    get().debugStepOver();
  },

  debugStepOut: () => {
    const { debugSteps, debugStepIndex } = get();
    if (!debugSteps.length) return;
    const curFn = debugSteps[debugStepIndex]?.function;
    const outIdx = debugSteps.findIndex((s, i) => i > debugStepIndex && s.function !== curFn);
    if (outIdx >= 0) {
      const st = debugSteps[outIdx];
      set({
        debugStepIndex: outIdx,
        debugActiveLine: st.line,
        debugSummary: `Stepped out to ${st.function} at line ${st.line} (step ${outIdx + 1}/${debugSteps.length})`,
      });
    } else {
      get().debugContinue();
    }
  },

  debugRestart: async () => {
    await get().stopExecution();
    await get().debugActiveFile();
  },

  startLiveServer: (targetPath) => {
    const st = get();
    const focusedPath =
      st.editorGroups[st.activeGroupIndex]?.activeFilePath ?? st.activeFilePath;
    const target = targetPath || focusedPath;
    const resolved = resolveLiveServerDocument(st.files, target);
    if (!resolved) {
      set({
        ideNotice: "Open an .html or .css file to start Live Server.",
      });
      return;
    }
    set({
      htmlPreviewDoc: resolved.doc,
      liveServerActive: true,
      liveServerEntryPath: resolved.entryPath,
      execStatus: "running",
      execRuntimeLabel: `Live Server :${st.liveServerPort}`,
      execDurationSec: "0.01",
      execCompletedOk: true,
      stdout: `Live Server running at http://127.0.0.1:${st.liveServerPort}/${resolved.entryPath}\n`,
      stderr: "",
      bottomTabCode: "preview",
      bottomCollapsed: false,
      ideNotice: `Live Server active at http://127.0.0.1:${st.liveServerPort}/${resolved.entryPath}`,
    });
  },

  stopLiveServer: () => {
    set({
      liveServerActive: false,
      execStatus: "idle",
      execRuntimeLabel: "",
      ideNotice: "Live Server stopped.",
    });
  },

  openLiveServerInBrowser: (targetPath) => {
    const st = get();
    const target = targetPath || st.liveServerEntryPath || st.activeFilePath;
    const resolved = resolveLiveServerDocument(st.files, target);
    if (!resolved) {
      set({ ideNotice: "No HTML or CSS file found for Live Server." });
      return;
    }
    set({
      htmlPreviewDoc: resolved.doc,
      liveServerActive: true,
      liveServerEntryPath: resolved.entryPath,
      bottomTabCode: "preview",
      bottomCollapsed: false,
    });
    if (typeof window !== "undefined") {
      const blob = new Blob([resolved.doc], { type: "text/html;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    }
  },

  runActiveFile: async (modeOverride) => {
    const stNow = get();
    const activeFilePath =
      stNow.editorGroups[stNow.activeGroupIndex]?.activeFilePath ?? stNow.activeFilePath;
    const { files, activeProject, workspaceMode, stdin, runMode } = stNow;
    if (!activeFilePath) return;

    const currentFile = files.find((f) => f.path === activeFilePath);
    if (!currentFile) return;

    const effectiveMode = modeOverride ?? (runMode === "debug" ? "run_extension" : runMode);
    if (modeOverride) {
      set({ runMode: modeOverride });
    }

    // Ensure unsaved changes are saved before running
    if (currentFile.dirty) {
      await get().saveFile(activeFilePath);
    }

    // "Run Code" ignores the file extension and inspects code content;
    // "Run <Ext> File" strictly resolves runtime ONLY from file extension.
    const det =
      effectiveMode === "run_code"
        ? detectLanguageFromContent(currentFile.content, activeFilePath, files.map((f) => f.path))
        : detectLanguageClient(activeFilePath, files.map((f) => f.path));

    // SQL execution routes to SQL Lab
    if (det.language.language_id === "sql") {
      set({ sqlContent: currentFile.content, activeMode: "sql" });
      if (!get().sqlEngineReady) {
        await get().initSqlLab();
      }
      await get().runSqlQuery(currentFile.content);
      return;
    }

    if (!det.language.runnable) {
      set({
        stdout: "",
        stderr:
          effectiveMode === "run_code"
            ? `Could not infer a runnable language from "${activeFilePath}" content.`
            : `Extension "${det.normalized_extension || activeFilePath}" (${det.language.display_name}) is not directly runnable by extension. Use "Run Code" to run by code content instead.`,
        execStatus: "unsupported",
        bottomTabCode: "errors",
        bottomCollapsed: false,
      });
      return;
    }

    // HTML files open live browser sandbox preview
    if (det.language.language_id === "html") {
      const doc = buildHtmlPreviewSrcDoc(currentFile.content, files);
      set({
        htmlPreviewDoc: doc,
        execStatus: "completed",
        execRuntimeLabel: "HTML5 Browser Sandbox",
        execDurationSec: "0.01",
        execCompletedOk: true,
        stdout: "Rendered live HTML/CSS preview in sandboxed iframe.",
        stderr: "",
        bottomTabCode: "preview",
        bottomCollapsed: false,
      });
      return;
    }

    // Browser-native Web Worker execution for JS when preferred
    if (det.language.preferred_engine === "browser_worker" && det.language.language_id === "javascript") {
      get().appendToActiveTerminal(`PS ${activeProject?.name || "Workspace"}> node "${activeFilePath}"\n`, "input");
      set({
        isRunningCode: true,
        isDebugging: false,
        debugPaused: false,
        debugActiveLine: null,
        execStatus: "running",
        execRuntimeLabel: "Browser Web Worker (Isolated)",
        execDurationSec: null,
        execCompletedOk: false,
        stdout: "",
        stderr: "",
        bottomTabCode: "terminal",
        bottomCollapsed: false,
      });
      const res = await runJavaScriptInWorker(currentFile.content);
      if (res.stdout) get().appendToActiveTerminal(res.stdout, "output");
      if (res.stderr) get().appendToActiveTerminal(res.stderr, "error");
      if ((res.stdout && !res.stdout.endsWith("\n")) || (res.stderr && !res.stderr.endsWith("\n"))) {
        get().appendToActiveTerminal("\n", "output");
      }
      get().appendToActiveTerminal(
        res.status === "completed"
          ? `[Done] exited with code=0 in ${(res.durationMs / 1000).toFixed(2)}s\n`
          : `[Failed] ${res.status}\n`,
        "info"
      );
      set({
        isRunningCode: false,
        execStatus: `${res.status} (${res.durationMs}ms)`,
        execDurationSec: (res.durationMs / 1000).toFixed(2),
        execCompletedOk: res.status === "completed",
        stdout: res.stdout,
        stderr: res.stderr,
        bottomTabCode: "terminal",
      });
      return;
    }

    // Server-isolated worker execution via Go Execution Plane + SSE streaming
    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }

    const execTargetPath =
      det.language.language_id === "java"
        ? resolveJavaExecTarget(activeFilePath, currentFile.content)
        : activeFilePath;

    const runShellPreview =
      det.language.language_id === "cpp"
        ? `g++ -std=c++20 -O2 "${activeFilePath}" -o app_out.exe; .\\app_out.exe`
        : det.language.language_id === "c"
        ? `gcc -std=c17 -O2 "${activeFilePath}" -o app_out.exe; .\\app_out.exe`
        : det.language.language_id === "python"
        ? `python -I "${activeFilePath}"`
        : det.language.language_id === "jupyter"
        ? `python -m jupyter "${activeFilePath}"`
        : det.language.language_id === "java"
        ? `javac "${execTargetPath}"; java ${execTargetPath.split("/").pop()?.replace(/\.java$/i, "")}`
        : det.language.language_id === "go"
        ? `go run "${activeFilePath}"`
        : det.language.language_id === "typescript"
        ? `node --experimental-strip-types "${activeFilePath}"`
        : det.language.language_id === "javascript"
        ? `node "${activeFilePath}"`
        : `run "${activeFilePath}"`;

    get().appendToActiveTerminal(`PS ${activeProject?.name || "Workspace"}> ${runShellPreview}\n`, "input");

    set({
      isRunningCode: true,
      isDebugging: false,
      debugPaused: false,
      debugActiveLine: null,
      execStatus: "queued",
      execRuntimeLabel: `${det.language.runtime_id} (${effectiveMode === "run_code" ? "Run Code" : "By Extension"})`,
      execDurationSec: null,
      execCompletedOk: false,
      stdout: "",
      stderr: "",
      bottomTabCode: "terminal",
      bottomTabSql: "terminal",
      bottomCollapsed: false,
    });

    try {
      const inlineFiles = selectExecutionContextFiles(files, activeFilePath, execTargetPath);
      const { job } = await api.submitExecution(
        activeProject?.id || "local",
        execTargetPath,
        stdin,
        inlineFiles,
        effectiveMode
      );
      set({ activeJobId: job.id });

      const es = new EventSource(api.streamExecutionUrl(job.id));
      activeEventSource = es;

      es.onmessage = (msg) => {
        try {
          const ev = JSON.parse(msg.data) as { type: string; payload: string; status?: string };
          if (ev.type === "status") {
            set({ execStatus: ev.status || "running" });
          } else if (ev.type === "stdout") {
            set((s) => ({ stdout: appendBoundedOutput(s.stdout, ev.payload) }));
            get().appendToActiveTerminal(ev.payload, "output");
          } else if (ev.type === "stderr") {
            set((s) => ({ stderr: appendBoundedOutput(s.stderr, ev.payload) }));
            get().appendToActiveTerminal(ev.payload, "error");
          } else if (ev.type === "done") {
            const msMatch = /(\d+)ms/.exec(ev.payload);
            const sec = msMatch ? (Number(msMatch[1]) / 1000).toFixed(2) : null;
            const ok = ev.status === "completed" || ev.payload.includes("completed");
            const activeSess = get().terminalSessions.find((t) => t.id === get().activeTerminalId);
            const lastSeg = activeSess?.entries[activeSess.entries.length - 1];
            if (lastSeg && !lastSeg.text.endsWith("\n")) {
              get().appendToActiveTerminal("\n", "output");
            }
            get().appendToActiveTerminal(
              ok
                ? `[Done] exited with code=0 in ${sec ?? "0.00"}s\n`
                : `[Failed] ${ev.payload}\n`,
              "info"
            );
            set({
              isRunningCode: false,
              execStatus: ev.payload,
              execDurationSec: sec,
              execCompletedOk: ok,
              activeJobId: null,
              bottomTabCode: "terminal",
            });
            es.close();
            activeEventSource = null;
          }
        } catch {
          // ignore parse glitches
        }
      };

      es.onerror = () => {
        es.close();
        activeEventSource = null;
        set({ isRunningCode: false });
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to submit execution job";
      get().appendToActiveTerminal(`${msg}\n`, "error");
      set({
        isRunningCode: false,
        execStatus: "failed",
        stderr: msg,
        bottomTabCode: "terminal",
      });
    }
  },

  stopExecution: async () => {
    const jobId = get().activeJobId;
    const activeSess = get().terminalSessions.find((t) => t.id === get().activeTerminalId);
    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }
    if (activeSess?.isBusy || jobId) {
      get().appendToActiveTerminal("^C\n", "info");
    }
    set((s) => ({
      isRunningCode: false,
      isDebugging: false,
      debugPaused: false,
      debugActiveLine: null,
      activeJobId: null,
      execStatus: "cancelled",
      terminalSessions: s.terminalSessions.map((t) => ({ ...t, isBusy: false })),
      debugSummary: s.debugSteps.length > 0 ? "Debug session stopped." : s.debugSummary,
    }));
    if (jobId) {
      await api.cancelExecution(jobId).catch(() => {});
    }
  },

  // --- SQL Lab ---

  initSqlLab: async () => {
    const { sqlEngine, selectedDatasetId, datasets } = get();
    set({ sqlEngineLoading: true, sqlEngineReady: false });
    try {
      let dsList = datasets;
      if (dsList.length === 0) {
        const dsRes = await api.listDatasets();
        dsList = dsRes.datasets;
        set({ datasets: dsList });
      }
      const ds = dsList.find((d) => d.info.id === selectedDatasetId) || dsList[0];
      const seedSql = ds?.seed_sql || "";

      if (sqlEngine === "pglite") {
        if (!pgliteSingleton) {
          const { PGliteBrowserEngine } = await import("@/lib/browserSqlEngines");
          pgliteSingleton = new PGliteBrowserEngine();
        }
        await pgliteSingleton.reset(seedSql);
        const schema = await pgliteSingleton.getSchema();
        set({ sqlSchema: schema, sqlEngineReady: true, sqlEngineLoading: false });
      } else if (sqlEngine === "mysql") {
        if (!mysqlSingleton) {
          const { MySQLBrowserEngine } = await import("@/lib/browserSqlEngines");
          mysqlSingleton = new MySQLBrowserEngine();
        }
        await mysqlSingleton.reset(seedSql);
        const schema = await mysqlSingleton.getSchema();
        set({ sqlSchema: schema, sqlEngineReady: true, sqlEngineLoading: false });
      } else if (sqlEngine === "duckdb") {
        if (!duckdbSingleton) {
          const { DuckDBBrowserEngine } = await import("@/lib/browserSqlEngines");
          duckdbSingleton = new DuckDBBrowserEngine();
        }
        await duckdbSingleton.reset(seedSql);
        const schema = await duckdbSingleton.getSchema();
        set({ sqlSchema: schema, sqlEngineReady: true, sqlEngineLoading: false });
      } else {
        const sessRes = await api.createSQLSession("sqlite", selectedDatasetId);
        const schemaRes = await api.getSQLSchema(sessRes.session.id);
        set({
          sqliteSessionId: sessRes.session.id,
          sqlSchema: schemaRes.tables,
          sqlEngineReady: true,
          sqlEngineLoading: false,
        });
      }
    } catch (e) {
      set({
        sqlEngineLoading: false,
        sqlEngineReady: false,
        sqlResult: {
          query_id: "init-err",
          session_id: "",
          status: "error",
          columns: [],
          column_types: [],
          rows: [],
          row_count: 0,
          affected_rows: 0,
          duration_ms: 0,
          messages: [e instanceof Error ? e.message : "Failed to initialize SQL engine"],
          error: e instanceof Error ? e.message : "Failed to initialize SQL engine",
        },
        bottomTabSql: "messages",
      });
    }
  },

  setSqlEngine: async (engine) => {
    set({ sqlEngine: engine });
    await get().initSqlLab();
  },

  setDatasetId: async (datasetId) => {
    set({ selectedDatasetId: datasetId });
    await get().initSqlLab();
  },

  resetSqlDatabase: async () => {
    const { sqlEngine, sqliteSessionId, selectedDatasetId, datasets } = get();
    set({ sqlEngineLoading: true });
    try {
      const ds = datasets.find((d) => d.info.id === selectedDatasetId);
      if (sqlEngine === "pglite" && pgliteSingleton) {
        await pgliteSingleton.reset(ds?.seed_sql);
        set({ sqlSchema: await pgliteSingleton.getSchema(), sqlEngineLoading: false });
      } else if (sqlEngine === "mysql" && mysqlSingleton) {
        await mysqlSingleton.reset(ds?.seed_sql);
        set({ sqlSchema: await mysqlSingleton.getSchema(), sqlEngineLoading: false });
      } else if (sqlEngine === "duckdb" && duckdbSingleton) {
        await duckdbSingleton.reset(ds?.seed_sql);
        set({ sqlSchema: await duckdbSingleton.getSchema(), sqlEngineLoading: false });
      } else if (sqliteSessionId) {
        await api.resetSQLSession(sqliteSessionId, selectedDatasetId);
        const schemaRes = await api.getSQLSchema(sqliteSessionId);
        set({ sqlSchema: schemaRes.tables, sqlEngineLoading: false });
      } else {
        await get().initSqlLab();
      }
    } finally {
      set({ sqlEngineLoading: false });
    }
  },

  setSqlContent: (sql) => set({ sqlContent: sql }),

  runSqlQuery: async (overrideSql) => {
    const activeFile = get().files.find((f) => f.path === get().activeFilePath);
    const activeFileIsSql = activeFile?.path.toLowerCase().endsWith(".sql");
    const sqlText = overrideSql ?? (activeFileIsSql && activeFile ? activeFile.content : get().sqlContent);
    const { sqlEngine, sqliteSessionId, activeChallenge } = get();
    const isFreshDdlScript = !activeChallenge && /\bcreate\s+table\b/i.test(sqlText);
    set({ isRunningSql: true, bottomCollapsed: false });

    try {
      let result: SQLQueryResult;
      let schema: SQLTableSchema[] = get().sqlSchema;

      if (sqlEngine === "pglite") {
        if (!pgliteSingleton) await get().initSqlLab();
        if (isFreshDdlScript) await pgliteSingleton!.reset("");
        result = await pgliteSingleton!.execute(sqlText);
        schema = await pgliteSingleton!.getSchema();
      } else if (sqlEngine === "mysql") {
        if (!mysqlSingleton) await get().initSqlLab();
        if (isFreshDdlScript) await mysqlSingleton!.reset("");
        result = await mysqlSingleton!.execute(sqlText);
        schema = await mysqlSingleton!.getSchema();
      } else if (sqlEngine === "duckdb") {
        if (!duckdbSingleton) await get().initSqlLab();
        if (isFreshDdlScript) await duckdbSingleton!.reset("");
        result = await duckdbSingleton!.execute(sqlText);
        schema = await duckdbSingleton!.getSchema();
      } else {
        if (!sqliteSessionId) await get().initSqlLab();
        const sid = get().sqliteSessionId!;
        if (isFreshDdlScript) await api.resetSQLSession(sid, "__empty__");
        const res = await api.runSQLQuery(sid, sqlText);
        result = res.result;
        const sch = await api.getSQLSchema(sid);
        schema = sch.tables;
      }

      const histEntry: QueryHistoryEntry = {
        id: result.query_id,
        engine: sqlEngine,
        sql: sqlText,
        status: result.status,
        durationMs: result.duration_ms,
        rowCount: result.row_count,
        timestamp: new Date().toLocaleTimeString(),
      };

      const hasAnyRows =
        (result.result_sets && result.result_sets.length > 0) || result.columns.length > 0;

      set((s) => ({
        isRunningSql: false,
        sqlResult: result,
        sqlSchema: schema,
        queryHistory: [histEntry, ...s.queryHistory].slice(0, 30),
        bottomTabSql: result.status === "error" ? "messages" : hasAnyRows ? "output" : "messages",
      }));
    } catch (e) {
      set({
        isRunningSql: false,
        bottomTabSql: "messages",
        sqlResult: {
          query_id: safeUuid(),
          session_id: "",
          status: "error",
          columns: [],
          column_types: [],
          rows: [],
          row_count: 0,
          affected_rows: 0,
          duration_ms: 0,
          messages: [e instanceof Error ? e.message : "SQL execution failed"],
          error: e instanceof Error ? e.message : "SQL execution failed",
        },
      });
    }
  },

  previewSqlTable: async (tableName) => {
    const query = `SELECT * FROM "${tableName.replace(/"/g, '""')}" LIMIT 25;`;
    await get().runSqlQuery(query);
  },

  importCsvToSql: async (tableName, csvText) => {
    const { sqlEngine } = get();
    if (sqlEngine === "pglite") {
      if (!pgliteSingleton) await get().initSqlLab();
      await pgliteSingleton!.importCSV(tableName, csvText);
      set({ sqlSchema: await pgliteSingleton!.getSchema() });
      await get().previewSqlTable(tableName);
    } else if (sqlEngine === "mysql") {
      if (!mysqlSingleton) await get().initSqlLab();
      await mysqlSingleton!.importCSV(tableName, csvText);
      set({ sqlSchema: await mysqlSingleton!.getSchema() });
      await get().previewSqlTable(tableName);
    } else if (sqlEngine === "duckdb") {
      if (!duckdbSingleton) await get().initSqlLab();
      await duckdbSingleton!.importCSV(tableName, csvText);
      set({ sqlSchema: await duckdbSingleton!.getSchema() });
      await get().previewSqlTable(tableName);
    } else {
      throw new Error("CSV direct import is supported in PostgreSQL (PGlite) and DuckDB-Wasm engines.");
    }
  },

  saveCurrentSqlQuery: (name) => {
    const { sqlContent, sqlEngine } = get();
    if (!sqlContent.trim()) return;
    set((s) => ({
      savedQueries: [
        { id: safeUuid(), name: name || "Untitled Query", engine: sqlEngine, sql: sqlContent },
        ...s.savedQueries,
      ],
    }));
  },

  selectChallenge: async (challenge) => {
    if (!challenge) {
      set({ activeChallenge: null, lastAttempt: null });
      return;
    }
    const challengePath = `${challenge.id}.sql`;
    const existing = get().files.find((f) => f.path === challengePath);
    if (!existing) {
      await get().createFile(challengePath);
    }
    get().updateFileContent(challengePath, challenge.starter_sql);
    set((s) => ({
      activeChallenge: challenge,
      lastAttempt: null,
      sqlContent: challenge.starter_sql,
      selectedDatasetId: challenge.dataset_id,
      showChallengePanel: false,
      activeMode: "sql",
      activeScreen: "editor",
      activeFilePath: challengePath,
      openTabs: s.openTabs.includes(challengePath) ? s.openTabs : [...s.openTabs, challengePath],
    }));
    await get().initSqlLab();
  },

  submitChallengeAttempt: async () => {
    const { activeChallenge, sqlContent, activeFilePath, files } = get();
    if (!activeChallenge) return;
    const activeFile = files.find((f) => f.path === activeFilePath);
    const submittedSql =
      activeFile && activeFile.path.toLowerCase().endsWith(".sql") ? activeFile.content : sqlContent;
    set({ isRunningSql: true, bottomCollapsed: false });
    try {
      const { attempt } = await api.submitChallenge(activeChallenge.id, submittedSql);
      set((s) => ({
        isRunningSql: false,
        lastAttempt: attempt,
        sqlResult: attempt.query_result || s.sqlResult,
        bottomTabSql: "grader",
        challenges: s.challenges.map((c) =>
          c.id === activeChallenge.id
            ? {
                ...c,
                solved_by_user: c.solved_by_user || attempt.status === "passed",
                best_score: Math.max(c.best_score || 0, attempt.score),
              }
            : c
        ),
      }));
    } catch (e) {
      set({
        isRunningSql: false,
        bottomTabSql: "messages",
        sqlResult: {
          query_id: safeUuid(),
          session_id: "",
          status: "error",
          columns: [],
          column_types: [],
          rows: [],
          row_count: 0,
          affected_rows: 0,
          duration_ms: 0,
          messages: [e instanceof Error ? e.message : "Challenge submission failed"],
          error: e instanceof Error ? e.message : "Challenge submission failed",
        },
      });
    }
  },

  setShowChallengePanel: (open) => set({ showChallengePanel: open }),
}));
