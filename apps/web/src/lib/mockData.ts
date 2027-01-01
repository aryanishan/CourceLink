export const EXTENSION_COLORS: Record<string, string> = {
  ".py": "#6FA8FF",
  ".pyw": "#6FA8FF",
  ".pyi": "#6FA8FF",
  ".ipynb": "#F37626",
  ".cpp": "#B79CFF",
  ".cc": "#B79CFF",
  ".cxx": "#B79CFF",
  ".hpp": "#B79CFF",
  ".hh": "#B79CFF",
  ".java": "#FF8F7D",
  ".js": "#F0DB6A",
  ".mjs": "#F0DB6A",
  ".cjs": "#F0DB6A",
  ".jsx": "#F0DB6A",
  ".ts": "#6FA8FF",
  ".tsx": "#6FA8FF",
  ".mts": "#6FA8FF",
  ".c": "#8FD3FF",
  ".h": "#8FD3FF",
  ".cs": "#B79CFF",
  ".kt": "#B79CFF",
  ".kts": "#B79CFF",
  ".swift": "#FF8F7D",
  ".dart": "#4FD1B8",
  ".go": "#4FD1B8",
  ".rs": "#FF8F7D",
  ".php": "#B79CFF",
  ".rb": "#FF7A8A",
  ".r": "#6FA8FF",
  ".rmd": "#6FA8FF",
  ".lua": "#6FA8FF",
  ".pl": "#8FD3FF",
  ".sh": "#72D690",
  ".bash": "#72D690",
  ".zsh": "#72D690",
  ".ps1": "#6FA8FF",
  ".bat": "#72D690",
  ".cmd": "#72D690",
  ".sql": "#4FD1B8",
  ".csv": "#72D690",
  ".tsv": "#72D690",
  ".md": "#9BA3C0",
  ".markdown": "#9BA3C0",
  ".mdx": "#F0DB6A",
  ".html": "#FF8F7D",
  ".htm": "#FF8F7D",
  ".vue": "#72D690",
  ".svelte": "#FF8F7D",
  ".astro": "#FF8F7D",
  ".css": "#8FD3FF",
  ".scss": "#FF7A8A",
  ".sass": "#FF7A8A",
  ".less": "#6FA8FF",
  ".json": "#F0DB6A",
  ".jsonc": "#F0DB6A",
  ".yaml": "#B79CFF",
  ".yml": "#B79CFF",
  ".toml": "#9BA3C0",
  ".xml": "#FF8F7D",
  ".svg": "#F2B441",
  ".graphql": "#FF7A8A",
  ".proto": "#4FD1B8",
  ".tf": "#B79CFF",
  ".tex": "#72D690",
  ".pdf": "#FF7A8A",
  ".doc": "#6FA8FF",
  ".docx": "#6FA8FF",
  ".xls": "#72D690",
  ".xlsx": "#72D690",
  ".ppt": "#FF8F7D",
  ".pptx": "#FF8F7D",
  ".png": "#B79CFF",
  ".jpg": "#B79CFF",
  ".jpeg": "#B79CFF",
  ".webp": "#B79CFF",
  ".mp4": "#F2B441",
  ".mp3": "#F2B441",
  ".zip": "#F2B441",
};

export function getExtColor(filenameOrExt: string): string {
  const clean = filenameOrExt.trim().toLowerCase();
  const ext = clean.startsWith(".")
    ? clean
    : clean.includes(".")
    ? `.${clean.split(".").pop()}`
    : "";
  return EXTENSION_COLORS[ext] || "#9BA3C0";
}

export function getExtLabel(filenameOrExt: string): string {
  const clean = filenameOrExt.trim().toLowerCase();
  const ext = clean.startsWith(".")
    ? clean
    : clean.includes(".")
    ? `.${clean.split(".").pop()}`
    : "";
  return ext || ".txt";
}

export interface MockRecentProject {
  id: string;
  name: string;
  ext: string;
  mainFile: string;
  fileCount: number;
  storage: "Cloud" | "Local" | "Synced";
  lastEdited: string;
}

export const QUICK_FILENAME_CHIPS = [
  { filename: "main.py", ext: ".py" },
  { filename: "main.cpp", ext: ".cpp" },
  { filename: "Main.java", ext: ".java" },
  { filename: "app.js", ext: ".js" },
  { filename: "main.c", ext: ".c" },
  { filename: "query.sql", ext: ".sql" },
];

export const SAMPLE_SQL_CONTINUE = {
  challengeId: "sql-05-dept-salary-rank",
  title: "Top earner per department",
  difficulty: "Medium",
  engine: "PostgreSQL",
  dataset: "employees dataset",
  attemptsCount: 2,
  query: `SELECT dept_id, name, salary
FROM (
  SELECT *, RANK() OVER (
    PARTITION BY dept_id
    ORDER BY salary DESC) r
  FROM employees) t
WHERE r = 1;`,
};

export const HOME_HIGHLIGHTS = [
  {
    id: "hl-ide",
    badge: "Core IDE",
    color: "#6FA8FF",
    title: "Multi-Language Code + Step Debugger",
    desc: "Write Python, C++, C, Java, JS/TS, and Go in Monaco Editor. Toggle breakpoints and inspect local variables without installing a single compiler.",
    cta: "Open Code Editor",
    targetScreen: "editor" as const,
  },
  {
    id: "hl-sql",
    badge: "SQL Lab",
    color: "#4FD1B8",
    title: "PostgreSQL, DuckDB & SQLite Practice",
    desc: "Run real PostgreSQL (PGlite) and DuckDB-Wasm directly in your browser, import CSV datasets, and validate queries with our semantic SQL grader.",
    cta: "Launch SQL Lab",
    targetScreen: "sql" as const,
  },
  {
    id: "hl-new",
    badge: "What's New",
    color: "#F2B441",
    title: "Interactive Breakpoints & Hybrid Sync",
    desc: "New Debug trace panel for Python & C++, plus direct local folder access with conflict-safe cloud synchronization and ZIP portability.",
    cta: "Try Practice Track",
    targetScreen: "practice" as const,
  },
];

export const HOME_REVIEWS = [
  {
    id: "rev-1",
    name: "Aarav Mehta",
    role: "CS Undergrad • Bengaluru",
    quote:
      "I used to waste hours configuring MinGW and JDK in lab sessions. With CourceLink I just name main.cpp or Main.java and run immediately.",
    rating: 5,
  },
  {
    id: "rev-2",
    name: "Sana Kapoor",
    role: "Data Engineering Mentor",
    quote:
      "Having PostgreSQL (PGlite) and DuckDB right next to code workspaces is a game-changer for teaching window functions and JOIN semantics.",
    rating: 5,
  },
  {
    id: "rev-3",
    name: "Rohan Verma",
    role: "Backend Developer",
    quote:
      "Local folder mode plus conflict-safe cloud sync lets me prototype on any machine and export clean ZIP archives anytime.",
    rating: 5,
  },
];

export const SAMPLE_RECENT_PROJECTS: MockRecentProject[] = [
  {
    id: "sample-1",
    name: "student-grades",
    ext: ".py",
    mainFile: "main.py, 5 files",
    fileCount: 5,
    storage: "Cloud",
    lastEdited: "12 min ago",
  },
  {
    id: "sample-2",
    name: "dsa-practice",
    ext: ".cpp",
    mainFile: "binary_search.cpp, 14 files",
    fileCount: 14,
    storage: "Local",
    lastEdited: "Yesterday",
  },
  {
    id: "sample-3",
    name: "sales-analysis",
    ext: ".sql",
    mainFile: "monthly_revenue.sql, 6 files",
    fileCount: 6,
    storage: "Cloud",
    lastEdited: "22 Dec",
  },
];

// Generates deterministic 52x7 activity heatmap sample for demo preview when user has 0 DB history
export function buildSampleHeatmap(): { date: string; count: number }[] {
  const days: { date: string; count: number }[] = [];
  const today = new Date();
  for (let i = 363; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    // Sparse earlier half, active recent 5 months matching 3-profile.png
    let count = 0;
    if (i < 160) {
      const seed = (i * 37 + d.getDay() * 13) % 17;
      if (seed === 0) count = 8;
      else if (seed <= 2) count = 5;
      else if (seed <= 5) count = 3;
      else if (seed <= 8) count = 1;
    }
    days.push({ date: iso, count });
  }
  return days;
}

export const SAMPLE_PROFILE_STATS = {
  total_runs: 588,
  code_runs: 462,
  sql_queries: 126,
  challenges_solved: 34,
  total_challenges: 52,
  projects_count: 6,
  day_streak: 9,
  active_days: 87,
  languages: [
    { language_id: "python", label: "Python", ext: ".py", runs: 212 },
    { language_id: "cpp", label: "C++", ext: ".cpp", runs: 148 },
    { language_id: "sql", label: "SQL", ext: ".sql", runs: 126 },
    { language_id: "java", label: "Java", ext: ".java", runs: 57 },
    { language_id: "javascript", label: "JavaScript", ext: ".js", runs: 33 },
    { language_id: "c", label: "C", ext: ".c", runs: 12 },
  ],
  topic_progress: [
    { topic: "SELECT and WHERE", solved: 10, total: 10 },
    { topic: "Aggregates", solved: 7, total: 8 },
    { topic: "Joins", solved: 8, total: 12 },
    { topic: "Subqueries", solved: 5, total: 8 },
    { topic: "CTEs", solved: 3, total: 6 },
    { topic: "Window functions", solved: 1, total: 8 },
  ],
  recent_activity: [
    {
      id: "ra-1",
      kind: "code",
      ext: ".py",
      title: "Ran main.py in student-grades",
      project_name: "student-grades",
      target_path: "src/main.py",
      runtime_id: "python-3.10-managed",
      outcome: "Finished, 0.08 s",
      ok: true,
      duration_ms: 80,
      exit_code: 0,
      source_code: 'grades = [88, 92, 79, 95]\nprint(f"Average: {sum(grades) / len(grades):.2f}")\n',
      stdout: "Average: 88.50\n",
      dateLabel: "Today",
    },
    {
      id: "ra-2",
      kind: "code",
      ext: ".cpp",
      title: "Ran binary_search.cpp in dsa-practice",
      project_name: "dsa-practice",
      target_path: "arrays/binary_search.cpp",
      runtime_id: "gcc-cpp20-managed",
      outcome: "Finished, 0.41 s",
      ok: true,
      duration_ms: 410,
      exit_code: 0,
      source_code: '#include <iostream>\n#include <vector>\nusing namespace std;\nint main() {\n    vector<int> a = {1, 3, 5, 7, 9};\n    cout << a[3] << "\\n";\n}\n',
      stdout: "7\n",
      dateLabel: "24 Dec",
    },
    {
      id: "ra-3",
      kind: "sql",
      ext: ".sql",
      title: 'Attempted "Top earner per department"',
      project_name: "SQL Practice",
      target_path: "queries/top_earner.sql",
      runtime_id: "sql-session-router",
      outcome: "Wrong answer",
      ok: false,
      source_code: "SELECT dept_id, MAX(salary) FROM employees GROUP BY dept_id;",
      stderr: "Expected column 'name' missing in result set.",
      dateLabel: "24 Dec",
    },
    {
      id: "ra-4",
      kind: "sql",
      ext: ".sql",
      title: 'Solved "Orders without a customer"',
      project_name: "SQL Practice",
      target_path: "queries/orders_without_customer.sql",
      runtime_id: "sql-session-router",
      outcome: "Accepted",
      ok: true,
      source_code: "SELECT o.id FROM orders o LEFT JOIN customers c ON o.customer_id = c.id WHERE c.id IS NULL;",
      stdout: "Returned 3 rows (Accepted).",
      dateLabel: "23 Dec",
    },
    {
      id: "ra-5",
      kind: "code",
      ext: ".java",
      title: "Edited Main.java in library-system",
      project_name: "library-system",
      target_path: "src/Main.java",
      runtime_id: "jdk-managed",
      outcome: "Saved",
      ok: true,
      source_code: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Library ready");\n    }\n}\n',
      dateLabel: "19 Dec",
    },
  ],
};
