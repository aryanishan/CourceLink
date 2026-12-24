"use client";

import { create } from "zustand";
import { api, setToken } from "@/lib/api";
import { detectLanguageClient } from "@/lib/languageRegistry";
import {
  buildHtmlPreviewSrcDoc,
  runJavaScriptInWorker,
} from "@/lib/browserRuntimes";
import {
  DuckDBBrowserEngine,
  PGliteBrowserEngine,
} from "@/lib/browserSqlEngines";
import {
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

export type ActiveMode = "code" | "sql";
export type ActiveScreen = "home" | "editor" | "sql" | "practice" | "profile";
export type SQLEngineChoice = "pglite" | "sqlite" | "duckdb";
export type ActivityView = "explorer" | "search" | "sql" | "debug" | "settings";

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
  profileStats: ProfileStats | null;
  projects: Project[];
  activeProject: Project | null;
  workspaceMode: WorkspaceType;
  localFolderName: string | null;
  localHandles: LocalFolderHandleState | null;
  files: WorkspaceFile[];
  openTabs: string[];
  activeFilePath: string | null;
  saveStatus: "saved" | "saving" | "unsaved" | "error";
  syncConflicts: SyncConflict[];

  // Code Execution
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
  bottomTabCode: "output" | "stdin" | "errors" | "debug" | "preview";
  bottomCollapsed: boolean;
  breakpoints: Record<string, number[]>;
  debugSteps: DebugStep[];
  debugSummary: string | null;
  isDebugging: boolean;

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
  bottomTabSql: "results" | "messages" | "history" | "saved" | "grader";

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
  setBottomTabCode: (tab: "output" | "stdin" | "errors" | "debug" | "preview") => void;
  setBottomTabSql: (tab: "results" | "messages" | "history" | "saved" | "grader") => void;
  setStdin: (stdin: string) => void;
  loadProfileStats: () => Promise<void>;
  updateProfileName: (name: string) => Promise<void>;

  loadProject: (projectId: string) => Promise<void>;
  createProject: (name: string, description: string, template: string) => Promise<void>;
  openLocalFolder: () => Promise<void>;
  openLocalFolderFromInput: (fileList: FileList) => Promise<void>;
  importFilesToProject: (name: string, entries: { path: string; content: string }[]) => Promise<void>;
  selectFile: (path: string) => void;
  closeTab: (path: string) => void;
  createFile: (path: string) => Promise<void>;
  renameFile: (oldPath: string, newPath: string) => Promise<void>;
  deleteFile: (path: string) => Promise<void>;
  updateFileContent: (path: string, content: string) => void;
  saveFile: (path?: string) => Promise<void>;
  syncWithCloud: (force?: boolean) => Promise<void>;
  resolveConflict: (path: string, resolution: "keep_local" | "keep_cloud") => Promise<void>;

  toggleBreakpoint: (path: string, line: number) => void;
  runActiveFile: () => Promise<void>;
  debugActiveFile: () => Promise<void>;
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
let duckdbSingleton: DuckDBBrowserEngine | null = null;
let activeEventSource: EventSource | null = null;
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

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
  profileStats: null,
  projects: [],
  activeProject: null,
  workspaceMode: "cloud",
  localFolderName: null,
  localHandles: null,
  files: [],
  openTabs: [],
  activeFilePath: null,
  saveStatus: "saved",
  syncConflicts: [],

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
  bottomTabCode: "output",
  bottomCollapsed: true,
  breakpoints: {},
  debugSteps: [],
  debugSummary: null,
  isDebugging: false,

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
  bottomTabSql: "results",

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
  setBottomTabCode: (tab) => set({ bottomTabCode: tab, bottomCollapsed: false }),
  setBottomTabSql: (tab) => set({ bottomTabSql: tab, bottomCollapsed: false }),
  setStdin: (stdin) => set({ stdin }),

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
      openTabs: firstPath ? [firstPath] : [],
      activeFilePath: firstPath,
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
      openTabs: firstPath ? [firstPath] : [],
      activeFilePath: firstPath,
      saveStatus: "saved",
    }));
  },

  openLocalFolder: async () => {
    const { folderName, files, handleState } = await pickAndReadLocalFolder();
    const firstPath = files[0]?.path ?? null;
    set({
      workspaceMode: "local",
      localFolderName: folderName,
      localHandles: handleState,
      files,
      openTabs: firstPath ? [firstPath] : [],
      activeFilePath: firstPath,
      saveStatus: "saved",
      syncConflicts: [],
    });
  },

  openLocalFolderFromInput: async (fileList) => {
    const { folderName, files } = await readFilesFromDirectoryInput(fileList);
    const firstPath = files[0]?.path ?? null;
    set({
      workspaceMode: "local",
      localFolderName: folderName,
      localHandles: null,
      files,
      openTabs: firstPath ? [firstPath] : [],
      activeFilePath: firstPath,
      saveStatus: "saved",
      syncConflicts: [],
    });
    void saveRecoverySnapshot(folderName, files);
  },

  importFilesToProject: async (name, entries) => {
    const res = await api.importFiles(name, entries);
    const projectsRes = await api.listProjects();
    set({ projects: projectsRes.projects });
    await get().loadProject(res.project_id);
  },

  selectFile: (path) => {
    const det = detectLanguageClient(path);
    const isSql = det.language.language_id === "sql";
    const fileObj = get().files.find((x) => x.path === path);
    set((s) => ({
      activeFilePath: path,
      openTabs: s.openTabs.includes(path) ? s.openTabs : [...s.openTabs, path],
      activeMode: isSql ? "sql" : "code",
      sqlContent: isSql && fileObj ? fileObj.content : s.sqlContent,
    }));
    if (isSql && !get().sqlEngineReady && !get().sqlEngineLoading) {
      void get().initSqlLab();
    }
  },

  closeTab: (path) => {
    set((s) => {
      const nextTabs = s.openTabs.filter((t) => t !== path);
      const nextActive =
        s.activeFilePath === path ? nextTabs[nextTabs.length - 1] ?? null : s.activeFilePath;
      const isSql = nextActive ? detectLanguageClient(nextActive).language.language_id === "sql" : false;
      return {
        openTabs: nextTabs,
        activeFilePath: nextActive,
        activeMode: isSql ? "sql" : "code",
      };
    });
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
    const initialContent = det.language.default_template || "";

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
    set((s) => ({
      files: [...s.files, newFile].sort((a, b) => a.path.localeCompare(b.path)),
      openTabs: [...s.openTabs, clean],
      activeFilePath: clean,
      activeMode: isSql ? "sql" : "code",
      sqlContent: isSql ? initialContent : s.sqlContent,
      saveStatus: "saved",
    }));
    if (isSql && !get().sqlEngineReady && !get().sqlEngineLoading) {
      void get().initSqlLab();
    }
  },

  renameFile: async (oldPath, newPath) => {
    const cleanNew = newPath.trim().replace(/^\/+/, "");
    if (!cleanNew || cleanNew === oldPath) return;
    const { activeProject, workspaceMode } = get();
    const det = detectLanguageClient(cleanNew, get().files.map((f) => f.path));
    if (workspaceMode !== "local" && activeProject) {
      const res = await api.renameFile(activeProject.id, oldPath, cleanNew);
      set((s) => ({
        files: s.files
          .map((f) => (f.path === oldPath ? { ...f, path: res.file.path, detected_language: res.file.detected_language } : f))
          .sort((a, b) => a.path.localeCompare(b.path)),
        openTabs: s.openTabs.map((t) => (t === oldPath ? cleanNew : t)),
        activeFilePath: s.activeFilePath === oldPath ? cleanNew : s.activeFilePath,
      }));
    } else {
      set((s) => ({
        files: s.files
          .map((f) => (f.path === oldPath ? { ...f, path: cleanNew, detected_language: det.language.language_id } : f))
          .sort((a, b) => a.path.localeCompare(b.path)),
        openTabs: s.openTabs.map((t) => (t === oldPath ? cleanNew : t)),
        activeFilePath: s.activeFilePath === oldPath ? cleanNew : s.activeFilePath,
      }));
    }
  },

  deleteFile: async (path) => {
    const { activeProject, workspaceMode } = get();
    if (workspaceMode !== "local" && activeProject) {
      await api.deleteFile(activeProject.id, path);
    }
    set((s) => {
      const nextFiles = s.files.filter((f) => f.path !== path);
      const nextTabs = s.openTabs.filter((t) => t !== path);
      const nextActive =
        s.activeFilePath === path ? nextTabs[nextTabs.length - 1] ?? null : s.activeFilePath;
      return { files: nextFiles, openTabs: nextTabs, activeFilePath: nextActive };
    });
  },

  updateFileContent: (path, content) => {
    set((s) => ({
      files: s.files.map((f) => (f.path === path ? { ...f, content, dirty: true } : f)),
      saveStatus: "unsaved",
    }));
    const projId = get().activeProject?.id || get().localFolderName || "local";
    void saveRecoverySnapshot(projId, get().files);

    // Debounced autosave (1.2s)
    if (autosaveTimer) clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => {
      void get().saveFile(path);
    }, 1200);
  },

  saveFile: async (targetPath) => {
    const path = targetPath || get().activeFilePath;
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
        const res = await api.putFile(activeProject.id, file.path, file.content, file.version);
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

  debugActiveFile: async () => {
    const { activeFilePath, files, activeProject, workspaceMode, stdin, breakpoints } = get();
    if (!activeFilePath) return;
    const currentFile = files.find((f) => f.path === activeFilePath);
    if (!currentFile) return;
    if (currentFile.dirty) await get().saveFile(activeFilePath);

    const det = detectLanguageClient(activeFilePath, files.map((f) => f.path));
    if (!det.language.runnable || det.language.language_id === "sql" || det.language.language_id === "html") {
      set({
        bottomCollapsed: false,
        bottomTabCode: "debug",
        debugSummary: `Debug trace is supported for Python, C++, C, Java, JS/TS, and Go files.`,
      });
      return;
    }

    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }

    const bps = breakpoints[activeFilePath] || [];
    set({
      isRunningCode: true,
      isDebugging: true,
      execStatus: "debugging",
      execRuntimeLabel: `${det.language.runtime_id} (Debug Mode)`,
      execDurationSec: null,
      execCompletedOk: false,
      stdout: "",
      stderr: "",
      debugSteps: [],
      debugSummary: `Attaching debugger to ${activeFilePath}${bps.length ? ` (breakpoints: ${bps.join(", ")})` : " (line trace)"}...`,
      bottomTabCode: "debug",
      bottomCollapsed: false,
    });

    try {
      const inlineFiles =
        workspaceMode === "local" || !activeProject
          ? files.map((f) => ({ path: f.path, content: f.content }))
          : undefined;
      const { job } = await api.submitExecution(
        activeProject?.id || "local",
        activeFilePath,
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
            set((s) => ({ stdout: s.stdout + ev.payload }));
          } else if (ev.type === "stderr") {
            set((s) => ({ stderr: s.stderr + ev.payload }));
          } else if (ev.type === "debug") {
            try {
              const parsed = JSON.parse(ev.payload) as { steps?: DebugStep[]; event?: string };
              if (parsed.steps) {
                set({
                  debugSteps: parsed.steps,
                  debugSummary: `Captured ${parsed.steps.length} execution trace step(s) with local variable snapshots.`,
                });
              }
            } catch {
              set({ debugSummary: ev.payload });
            }
          } else if (ev.type === "done") {
            const msMatch = /(\d+)ms/.exec(ev.payload);
            const sec = msMatch ? (Number(msMatch[1]) / 1000).toFixed(2) : null;
            const ok = ev.status === "completed" || ev.payload.includes("completed");
            set((s) => ({
              isRunningCode: false,
              isDebugging: false,
              execStatus: ev.payload,
              execDurationSec: sec,
              execCompletedOk: ok,
              activeJobId: null,
              debugSummary:
                s.debugSteps.length > 0
                  ? s.debugSummary
                  : ok
                  ? `Debug build & run finished (${det.language.language_id === "cpp" || det.language.language_id === "c" ? "-g symbols enabled" : "trace attached"}) in ${sec ?? "0.00"}s.`
                  : "Debug run stopped with errors — inspect Errors tab.",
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
        set({ isRunningCode: false, isDebugging: false });
      };
    } catch (e) {
      set({
        isRunningCode: false,
        isDebugging: false,
        execStatus: "failed",
        stderr: e instanceof Error ? e.message : "Failed to start debug session",
        bottomTabCode: "errors",
      });
    }
  },

  runActiveFile: async () => {
    const { activeFilePath, files, activeProject, workspaceMode, stdin } = get();
    if (!activeFilePath) return;

    const currentFile = files.find((f) => f.path === activeFilePath);
    if (!currentFile) return;

    // Ensure unsaved changes are saved before running
    if (currentFile.dirty) {
      await get().saveFile(activeFilePath);
    }

    const det = detectLanguageClient(
      activeFilePath,
      files.map((f) => f.path)
    );

    // SQL files route straight to SQL Lab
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
        stderr: `File "${activeFilePath}" (${det.language.display_name}) is editable, not directly executable.`,
        execStatus: "unsupported",
        bottomTabCode: "output",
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
      set({
        isRunningCode: true,
        execStatus: "running",
        execRuntimeLabel: "Browser Web Worker (Isolated)",
        execDurationSec: null,
        execCompletedOk: false,
        stdout: "",
        stderr: "",
        bottomTabCode: "output",
        bottomCollapsed: false,
      });
      const res = await runJavaScriptInWorker(currentFile.content);
      set({
        isRunningCode: false,
        execStatus: `${res.status} (${res.durationMs}ms)`,
        execDurationSec: (res.durationMs / 1000).toFixed(2),
        execCompletedOk: res.status === "completed",
        stdout: res.stdout,
        stderr: res.stderr,
      });
      return;
    }

    // Server-isolated worker execution via Go Execution Plane + SSE streaming
    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }

    set({
      isRunningCode: true,
      execStatus: "queued",
      execRuntimeLabel: `${det.language.runtime_id} (Server Isolated Worker)`,
      execDurationSec: null,
      execCompletedOk: false,
      stdout: "",
      stderr: "",
      bottomTabCode: "output",
      bottomCollapsed: false,
    });

    try {
      const inlineFiles =
        workspaceMode === "local" || !activeProject
          ? files.map((f) => ({ path: f.path, content: f.content }))
          : undefined;
      const { job } = await api.submitExecution(
        activeProject?.id || "local",
        activeFilePath,
        stdin,
        inlineFiles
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
            set((s) => ({ stdout: s.stdout + ev.payload }));
          } else if (ev.type === "stderr") {
            set((s) => ({ stderr: s.stderr + ev.payload }));
          } else if (ev.type === "done") {
            const msMatch = /(\d+)ms/.exec(ev.payload);
            const sec = msMatch ? (Number(msMatch[1]) / 1000).toFixed(2) : null;
            const ok = ev.status === "completed" || ev.payload.includes("completed");
            set((s) => ({
              isRunningCode: false,
              execStatus: ev.payload,
              execDurationSec: sec,
              execCompletedOk: ok,
              activeJobId: null,
              bottomTabCode: !ok && s.stderr ? "errors" : s.bottomTabCode,
            }));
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
      set({
        isRunningCode: false,
        execStatus: "failed",
        stderr: e instanceof Error ? e.message : "Failed to submit execution job",
      });
    }
  },

  stopExecution: async () => {
    const jobId = get().activeJobId;
    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }
    if (jobId) {
      await api.cancelExecution(jobId).catch(() => {});
    }
    set({ isRunningCode: false, activeJobId: null, execStatus: "cancelled" });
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
        if (!pgliteSingleton) pgliteSingleton = new PGliteBrowserEngine();
        await pgliteSingleton.reset(seedSql);
        const schema = await pgliteSingleton.getSchema();
        set({ sqlSchema: schema, sqlEngineReady: true, sqlEngineLoading: false });
      } else if (sqlEngine === "duckdb") {
        if (!duckdbSingleton) duckdbSingleton = new DuckDBBrowserEngine();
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
    const { sqlEngine, sqliteSessionId } = get();
    set({ isRunningSql: true, bottomCollapsed: false });

    try {
      let result: SQLQueryResult;
      let schema: SQLTableSchema[] = get().sqlSchema;

      if (sqlEngine === "pglite") {
        if (!pgliteSingleton) await get().initSqlLab();
        result = await pgliteSingleton!.execute(sqlText);
        schema = await pgliteSingleton!.getSchema();
      } else if (sqlEngine === "duckdb") {
        if (!duckdbSingleton) await get().initSqlLab();
        result = await duckdbSingleton!.execute(sqlText);
        schema = await duckdbSingleton!.getSchema();
      } else {
        if (!sqliteSessionId) await get().initSqlLab();
        const sid = get().sqliteSessionId!;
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

      set((s) => ({
        isRunningSql: false,
        sqlResult: result,
        sqlSchema: schema,
        queryHistory: [histEntry, ...s.queryHistory].slice(0, 30),
        bottomTabSql: result.status === "error" || result.columns.length === 0 ? "messages" : "results",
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
