export type WorkspaceType = "cloud" | "local" | "hybrid";

export interface User {
  id: string;
  email: string;
  name: string;
  provider: string;
  status: string;
  role: string;
  created_at: string;
}

export interface LanguageSpec {
  language_id: string;
  display_name: string;
  supported_extensions: string[];
  editor_mode: string;
  runtime_id: string;
  runtime_version: string;
  supported_execution_engines: string[];
  preferred_engine: string;
  capabilities: string[];
  project_manifests?: string[];
  default_template: string;
  runnable: boolean;
  deprecation_state: string;
  registry_version: string;
}

export interface DetectionResult {
  filename: string;
  normalized_extension: string;
  language: LanguageSpec;
  matched_manifest?: string;
  multi_file_hint: boolean;
  source: "extension" | "manifest" | "fallback";
}

export interface Project {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  workspace_type: WorkspaceType;
  default_language: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceFile {
  id?: string;
  project_id?: string;
  path: string;
  detected_language: string;
  content: string;
  content_hash?: string;
  size_bytes?: number;
  version: number;
  dirty?: boolean;
  updated_at?: string;
}

export interface ExecutionJob {
  id: string;
  user_id: string;
  project_id: string;
  target_path: string;
  runtime_id: string;
  execution_engine: string;
  status: "queued" | "compiling" | "running" | "completed" | "failed" | "timed_out" | "cancelled";
  exit_code?: number;
  duration_ms: number;
  resource_profile: string;
  stdout: string;
  stderr: string;
  created_at: string;
}

export interface SQLEngineInfo {
  engine_id: "pglite" | "sqlite" | "duckdb" | string;
  display_name: string;
  version: string;
  dialect: string;
  execution_mode: "browser_wasm" | "server_isolated";
  capabilities: string[];
  lifecycle_status: string;
  recommended_role: string;
}

export interface SQLTableColumn {
  name: string;
  type: string;
  nullable: boolean;
  primary_key: boolean;
  default_val?: string;
}

export interface SQLTableSchema {
  schema_name: string;
  table_name: string;
  row_count: number;
  columns: SQLTableColumn[];
  indexes: string[];
}

export interface SQLResultSet {
  columns: string[];
  column_types: string[];
  rows: (string | number | boolean | null)[][];
  row_count: number;
}

export interface SQLQueryResult {
  query_id: string;
  session_id: string;
  status: "success" | "error" | "cancelled";
  columns: string[];
  column_types: string[];
  rows: (string | number | boolean | null)[][];
  row_count: number;
  affected_rows: number;
  duration_ms: number;
  messages: string[];
  result_sets?: SQLResultSet[];
  error?: string;
  truncated?: boolean;
}

export interface DatasetInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  engine_compatibility: string[];
  tables: string[];
  license: string;
}

export interface DatasetDefinition {
  info: DatasetInfo;
  seed_sql: string;
}

export interface SQLChallenge {
  id: string;
  title: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  topic: string;
  engine_id: string;
  dataset_id: string;
  dataset_version: string;
  grader_version: string;
  prompt_markdown: string;
  expected_description: string;
  hints: string[];
  starter_sql: string;
  order_sensitive: boolean;
  challenge_type: "query" | "dml_ddl";
  solved_by_user?: boolean;
  best_score?: number;
}

export interface ChallengeAttempt {
  id: string;
  user_id: string;
  challenge_id: string;
  status: "passed" | "failed" | "error";
  score: number;
  duration_ms: number;
  feedback: string;
  details?: string[];
  query_result?: SQLQueryResult;
  created_at: string;
}

export interface SyncConflict {
  path: string;
  cloud_file: WorkspaceFile;
  local_content: string;
}

export interface DebugStep {
  line: number;
  function: string;
  locals: Record<string, string>;
  hit_breakpoint: boolean;
  code?: string;
  stdout?: string;
}

export interface ProfileStats {
  total_runs: number;
  code_runs: number;
  sql_queries: number;
  challenges_solved: number;
  total_challenges: number;
  projects_count: number;
  day_streak: number;
  active_days: number;
  heatmap: { date: string; count: number }[];
  languages: { language_id: string; label: string; ext: string; runs: number }[];
  topic_progress: { topic: string; solved: number; total: number }[];
  recent_activity: {
    id: string;
    kind?: string;
    ext: string;
    title: string;
    project_name?: string;
    target_path?: string;
    runtime_id?: string;
    outcome: string;
    ok: boolean;
    duration_ms?: number;
    exit_code?: number;
    source_code?: string;
    stdout?: string;
    stderr?: string;
    created_at: string;
  }[];
}
