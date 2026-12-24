import type {
  ChallengeAttempt,
  DatasetDefinition,
  DetectionResult,
  ExecutionJob,
  LanguageSpec,
  ProfileStats,
  Project,
  SQLChallenge,
  SQLEngineInfo,
  SQLQueryResult,
  SQLTableSchema,
  SyncConflict,
  User,
  WorkspaceFile,
} from "@/types/ide";

export function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_API_BASE_URL;
  }
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:8080`;
  }
  return "http://localhost:8080";
}

export const API_BASE = getApiBase();

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("courcelink_token");
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) {
    localStorage.setItem("courcelink_token", token);
  } else {
    localStorage.removeItem("courcelink_token");
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${getApiBase()}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      data?: unknown;
    };
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export const api = {
  // Auth
  demoLogin: () => apiFetch<{ user: User; token: string }>("/v1/auth/demo", { method: "POST" }),
  register: (email: string, name: string, password: string) =>
    apiFetch<{ user: User; token: string }>("/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, name, password }),
    }),
  login: (email: string, password: string) =>
    apiFetch<{ user: User; token: string }>("/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  logout: () => apiFetch<{ status: string }>("/v1/auth/logout", { method: "POST" }),
  me: () => apiFetch<{ user: User }>("/v1/me"),
  updateMe: (name: string) =>
    apiFetch<{ user: User }>("/v1/me", {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  getMyStats: () => apiFetch<{ stats: ProfileStats }>("/v1/me/stats"),

  // Registry & Metadata
  listLanguages: () => apiFetch<{ registry_version: string; languages: LanguageSpec[] }>("/v1/languages"),
  detectLanguage: (filename: string, projectFiles: string[]) =>
    apiFetch<DetectionResult>(
      `/v1/languages/detect?filename=${encodeURIComponent(filename)}&project_files=${encodeURIComponent(projectFiles.join(","))}`
    ),
  listSQLEngines: () => apiFetch<{ engines: SQLEngineInfo[] }>("/v1/sql/engines"),
  listDatasets: () => apiFetch<{ datasets: DatasetDefinition[] }>("/v1/sql/datasets"),

  // Projects & Files
  listProjects: () => apiFetch<{ projects: Project[] }>("/v1/projects"),
  createProject: (name: string, description: string, workspace_type: string, template: string) =>
    apiFetch<{ project: Project; files: WorkspaceFile[] }>("/v1/projects", {
      method: "POST",
      body: JSON.stringify({ name, description, workspace_type, template }),
    }),
  getProject: (id: string) => apiFetch<{ project: Project; files: WorkspaceFile[] }>(`/v1/projects/${id}`),
  deleteProject: (id: string) => apiFetch<{ status: string }>(`/v1/projects/${id}`, { method: "DELETE" }),
  putFile: (projectId: string, path: string, content: string, expectedVersion = 0) =>
    apiFetch<{ file: WorkspaceFile; detection: DetectionResult }>(
      `/v1/projects/${projectId}/files/${encodeURI(path)}`,
      {
        method: "PUT",
        body: JSON.stringify({ content, expected_version: expectedVersion }),
      }
    ),
  deleteFile: (projectId: string, path: string) =>
    apiFetch<{ status: string }>(`/v1/projects/${projectId}/files/${encodeURI(path)}`, {
      method: "DELETE",
    }),
  renameFile: (projectId: string, oldPath: string, newPath: string) =>
    apiFetch<{ file: WorkspaceFile; detection: DetectionResult }>(
      `/v1/projects/${projectId}/files/rename`,
      {
        method: "POST",
        body: JSON.stringify({ old_path: oldPath, new_path: newPath }),
      }
    ),
  importFiles: (name: string, files: { path: string; content: string }[], projectId?: string) =>
    apiFetch<{ project_id: string; imported_count: number; files: WorkspaceFile[] }>("/v1/files/import", {
      method: "POST",
      body: JSON.stringify({ project_id: projectId, name, files }),
    }),

  // Code Execution
  submitExecution: (
    projectId: string,
    targetPath: string,
    stdin: string,
    inlineFiles?: { path: string; content: string }[],
    mode: "run" | "run_code" | "run_extension" | "debug" = "run",
    breakpoints: number[] = []
  ) =>
    apiFetch<{ job: ExecutionJob }>("/v1/executions", {
      method: "POST",
      body: JSON.stringify({
        project_id: projectId,
        target_path: targetPath,
        stdin,
        mode,
        breakpoints,
        files: inlineFiles,
      }),
    }),
  getExecution: (id: string) => apiFetch<{ job: ExecutionJob }>(`/v1/executions/${id}`),
  cancelExecution: (id: string) => apiFetch<{ job: ExecutionJob }>(`/v1/executions/${id}/cancel`, { method: "POST" }),
  sendExecutionStdin: (id: string, input: string, eof = false) =>
    apiFetch<{ status: string }>(`/v1/executions/${id}/stdin`, {
      method: "POST",
      body: JSON.stringify({ input, eof }),
    }),
  streamExecutionUrl: (id: string) => {
    const token = getToken() || "";
    return `${getApiBase()}/v1/executions/${id}/stream?token=${encodeURIComponent(token)}`;
  },
  startTerminalJob: (
    projectId: string,
    shell: "powershell" | "cmd",
    cwdRel: string,
    command: string,
    files: { path: string; content: string }[]
  ) =>
    apiFetch<{ job: ExecutionJob }>("/v1/terminal/start", {
      method: "POST",
      body: JSON.stringify({
        project_id: projectId,
        shell,
        cwd_rel: cwdRel,
        command,
        files,
      }),
    }),
  execTerminal: (
    projectId: string,
    shell: "powershell" | "cmd",
    cwdRel: string,
    command: string,
    files: { path: string; content: string }[]
  ) =>
    apiFetch<{
      result: {
        stdout: string;
        stderr: string;
        exit_code: number;
        cwd_rel: string;
        duration_ms: number;
      };
    }>("/v1/terminal/exec", {
      method: "POST",
      body: JSON.stringify({
        project_id: projectId,
        shell,
        cwd_rel: cwdRel,
        command,
        files,
      }),
    }),

  // SQL Sessions & Practice
  createSQLSession: (engineId: string, datasetId: string) =>
    apiFetch<{ session: { id: string; engine_id: string; dataset_id: string } }>("/v1/sql/sessions", {
      method: "POST",
      body: JSON.stringify({ engine_id: engineId, dataset_id: datasetId }),
    }),
  resetSQLSession: (sessionId: string, datasetId?: string) =>
    apiFetch<{ session: { id: string } }>(`/v1/sql/sessions/${sessionId}/reset`, {
      method: "POST",
      body: JSON.stringify({ dataset_id: datasetId }),
    }),
  runSQLQuery: (sessionId: string, sql: string) =>
    apiFetch<{ result: SQLQueryResult }>(`/v1/sql/sessions/${sessionId}/queries`, {
      method: "POST",
      body: JSON.stringify({ sql }),
    }),
  getSQLSchema: (sessionId: string) =>
    apiFetch<{ tables: SQLTableSchema[] }>(`/v1/sql/sessions/${sessionId}/schema`),
  previewSQLTable: (sessionId: string, table: string) =>
    apiFetch<{ result: SQLQueryResult }>(`/v1/sql/sessions/${sessionId}/tables/${encodeURIComponent(table)}/preview`),
  listChallenges: () => apiFetch<{ challenges: SQLChallenge[] }>("/v1/sql/challenges"),
  submitChallenge: (challengeId: string, sql: string) =>
    apiFetch<{ attempt: ChallengeAttempt }>(`/v1/sql/challenges/${challengeId}/attempts`, {
      method: "POST",
      body: JSON.stringify({ sql }),
    }),

  // Sync
  syncPush: (
    projectId: string,
    files: { path: string; content: string; base_version: number; local_hash: string }[],
    force = false
  ) =>
    apiFetch<{ pushed: WorkspaceFile[]; conflicts: SyncConflict[] }>("/v1/sync/push", {
      method: "POST",
      body: JSON.stringify({ project_id: projectId, files, force }),
    }),
  syncPull: (projectId: string) =>
    apiFetch<{ project: Project; files: WorkspaceFile[] }>("/v1/sync/pull", {
      method: "POST",
      body: JSON.stringify({ project_id: projectId }),
    }),
};
