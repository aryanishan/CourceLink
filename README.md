# Universal IDE + SQL & Database Practice Platform (CourceLink)

> **One IDE. Every file format. N-way split screen, interactive Jupyter notebooks, live HTML/CSS preview, warm integrated terminal, and SQL Lab.**

A browser-based Universal IDE and interactive SQL & Database Practice Platform (**CourceLink**) built with Next.js 15, React 19, TypeScript, Tailwind CSS, Monaco Editor, and a Go 1.24 Modular Monolith backend. Create or open local/cloud files by extension — CourceLink automatically detects programming languages, Jupyter notebooks, web files, DevOps configs, and document formats, routes execution to isolated browser or server workers, and provides built-in SQL Lab sessions and grading.

---

## Key Features

### 1. Universal Language, Jupyter Notebook & Format Support
- **Extension- & Filename-First Detection (`O(1)` Registry)**:
  - **Code & Scripting**: Python (`.py`, `.pyw`, `.pyi`, `.pyx`), **Jupyter Notebook (`.ipynb`)**, C++ (`.cpp`, `.cc`, `.cxx`, `.hpp`, `.hh`), C (`.c`, `.h`), Java (`.java`), C# (`.cs`, `.csx`, `.razor`), JavaScript/JSX (`.js`, `.mjs`, `.cjs`, `.jsx`), TypeScript/TSX (`.ts`, `.tsx`, `.mts`), Go (`.go`), Rust (`.rs`), Kotlin (`.kt`, `.kts`), Swift (`.swift`), Dart (`.dart`), PHP (`.php`), Ruby (`.rb`), R (`.r`, `.rmd`), Lua (`.lua`), Perl (`.pl`, `.pm`), Scala, Groovy/Gradle, Julia, Haskell, Elixir/Erlang, Clojure, F#/OCaml, Zig/Nim/Crystal/Odin/V/D, Solidity/Wasm, MATLAB, Pascal/Fortran/COBOL/Assembly, Shell/Bash (`.sh`, `.bash`, `.zsh`), PowerShell (`.ps1`), and Batch (`.bat`, `.cmd`).
  - **Web, DevOps & Schemas**: HTML (`.html`, `.htm`), CSS/SCSS/Sass/Less, Vue/Svelte/Astro, JSON/JSONC/JSON5/NDJSON, YAML, TOML/INI/Env/Conf, XML/SVG/XAML, GraphQL/Prisma/Protobuf, Terraform/HCL/Nix, `Dockerfile`, `Makefile`, `CMakeLists.txt`, and dotfiles (`.gitignore`, `.env*`).
  - **Documents, Data & Assets**: Markdown/MDX, LaTeX/BibTeX, CSV/TSV/Parquet/Arrow, PDF/eBooks (`.pdf`, `.epub`), Office formats (`.doc`/`.docx`, `.xls`/`.xlsx`, `.ppt`/`.pptx`), images, audio/video, and archives/binaries.
- **Interactive Jupyter Notebook UI (`NotebookEditorPane`)**:
  - `.ipynb` files open as interactive **Code** & **Markdown** cell cards (`nbformat 4` synced) instead of raw JSON.
  - Supports `+ Code`, `+ Markdown`, per-cell **Execute** (`▶` / `Ctrl+Enter` / `Shift+Enter`) with shared Python namespace across prior cells, **Run All**, inline `stdout`/`stderr` outputs, cell reordering, Markdown preview toggle, and a `JSON` source view toggle.
- **Hybrid Execution Modes & Step Debugger**:
  - **Run Dropdown Modes**: `Run Code` (detects runtime from content regardless of extension), `Run <Ext> File` (strict extension resolution), and `Debug Line by Line` (`F5`, `F9` breakpoints, `F10` Step Over, `F11` Step Into, variable & call-stack inspection).
  - **Browser Execution**: Isolated Web Worker for JavaScript and sandboxed HTML/CSS/JS preview (`Live Server`).
  - **Server Execution (Go)**: Ephemeral isolated staging directories with stripped secrets (`JWT_SECRET`, DB DSNs), wall-clock timeouts, output caps, live `stdin`, SSE streaming (`stdout`/`stderr`), and cancellation (`Stop`).

### 2. N-Way Split Screen, Drag-and-Drop & Rich Editor UX
- **Unlimited Split Editor Groups (`editorGroups`)**:
  - Split into **2, 3, 4, or any number of panes** using the **Split Editor Right** button (`Columns2`) on any pane's tab bar or by dragging a file/tab onto the right edge (`30%`) of any pane.
  - Each pane maintains its own 40px tab bar, 24px breadcrumbs bar, and independent Monaco / Jupyter Notebook editor.
  - **Draggable Pane Resizing**: Drag the vertical `col-resize` divider between any adjacent pair of panes to resize widths smoothly (`15%–85%` of the pair), or double-click / click the `%` width badge to equalize all panes.
  - **Drag & Drop Tab Preservation**: Drag files from **File Explorer** or tabs between any split panes — dropping opens the file in the target pane while preserving existing open tabs until explicitly closed with `×`.
  - **Focused-Group Run/Debug/Save**: Clicking **Run**, **Debug**, `Ctrl+Enter`, or `Ctrl+S` acts on whichever split pane is currently focused (`activeGroupIndex`).
- **VS Code-Style Editor Context Menu & Live Server (HTML/CSS)**:
  - Right-click inside the code editor for **Go to Definition** (`F12`, including workspace symbol search), **Peek** (Definition, References, Symbols), **Rename Symbol** (`F2`), **Change All Occurrences** (`Ctrl+F2`), **Format Document** (`Shift+Alt+F`), **Refactor...** (line/block comments, duplicate, sort lines, uppercase/lowercase), **Share** (copy path, copy content, download file), **Cut/Copy/Paste**, **Run/Debug/Breakpoints**, and **Command Palette...**.
  - On `.html`, `.htm`, and `.css` files, the context menu and Status Bar (`Go Live` / `Port :5500`) provide **Open with Live Server**, **Open Live Server in New Tab**, and **Stop Live Server** with automatic live reload as you edit.
- **Themes & Settings**:
  - Features the **CourceLink Signature** (`courcelink-dark`) editor color theme alongside **125 built-in VS Code themes**, an **Extensions** marketplace panel, and a full VS Code-style **Settings** modal (font family, size, weight, ligatures, cursor style, minimap, autosave).

### 3. Fast Warm Integrated Terminal & Build Cache
- **Persistent Warm Shell Sessions (`powershell`, `cmd`, `sh`)**:
  - Pre-warms shell processes (`POST /v1/terminal/warm`) and reuses active session shells via `session_id`, eliminating cold shell startup delays on subsequent commands (`cd`, `dir`/`ls`, compilers, dev servers) while preserving working directory, environment state, and live `stdin`.
  - Supports multi-tab terminals, split terminal view, ANSI color output, clickable `http://localhost` / URL links, `Ctrl+C` interrupt, `Tab` workspace path completion, and incremental dirty-file sync.
- **Fast C/C++ Execution Pipeline**:
  - Uses `-O0` for interactive runs, auto-caches `<bits/stdc++.h>.gch` precompiled headers (`cpp_pch`), caches resolved compiler/runtime paths (`binaryCache`), caches workspace root discovery (`termRootCache`), and reuses SHA-256 cached binaries (`bin_cache`) when source inputs are unchanged.

### 4. Local, Cloud, Auth & Activity Profile Workspaces
- **Home, Auth & Profile**:
  - Documentation-style landing **Home** (`HomeScreen`) with sidebar navigation, `ScrollProgressBar`, and embedded feature walkthrough (`HomeFeatureVideo`).
  - `Sign Up Free` / `Sign In` modal (`AuthModal`) synced to opening mode, plus **Instant Demo Workspace**.
  - **Profile & Activity Dashboard** (`ProfileScreen` via `GET /v1/me/stats`) tracking total runs, solved SQL challenges, projects, day streak, yearly activity heatmap, language breakdown, data export, and clickable **Recent Executions** inspection with full project/file paths, error-line highlighting & jump-to-line (`Fix Line X in Editor`), a **Solution Tab** (`errorDiagnostics.ts`) with error explanations and suggested fixes, and a VS Code PowerShell-style **Terminal Output** block.
- **Local Folder Mode & Conflict-Safe Sync**:
  - Direct local folder read/write via **File System Access API** (`showDirectoryPicker`) showing full nested directory trees, inline file/folder creation, rename, delete, and search.
  - ZIP import/export fallback and SHA-256 optimistic concurrency (`409 Conflict`) modal (`SyncConflictModal`) for Keep Cloud vs Keep Local resolution.

### 5. First-Class SQL Lab & Semantic Practice Grader
- **Multi-Engine SQL**:
  - **PostgreSQL (`PGlite` WASM)**, **MySQL (`MySQLBrowserEngine` WASM with `SHOW TABLES`, `DESCRIBE`, `AUTO_INCREMENT`, `IFNULL`, `GROUP_CONCAT`, etc.)**, & **DuckDB (`@duckdb/duckdb-wasm`)** running directly in-browser with CSV upload & one-click reset.
  - **SQLite (Isolated Server Session)** with sandbox policy checks (blocking `ATTACH`, `PRAGMA`, `LOAD_EXTENSION`, file functions), query timeouts, and row caps.
- **Schema Explorer, ASCII Output & Semantic Grader**:
  - Live database table/column explorer, sortable/paginated results grid, ASCII formatted table view in Output, query history, saved queries, and curated tracks (`employees_hr`, `ecommerce_orders`) graded semantically against disposable database clones.

---

## Architecture & Tech Stack

```text
apps/
├── web/                              # Next.js 15 + React 19 + TypeScript + Tailwind CSS
│   ├── public/videos/                # Homepage demo video & thumbnail assets
│   └── src/
│       ├── app/                      # Root entry, layout, globals.css, icon.svg
│       ├── components/               # TopBar, VSCodeMenuBar, ActivityBar, FileExplorer,
│       │                             # CodeEditorPane (N-way split + context menu),
│       │                             # NotebookEditorPane (.ipynb), BottomPanel (warm terminal + Live Server),
│       │                             # DatabaseExplorer, ExtensionsPanel, SettingsModal,
│       │                             # StatusBar, HomeScreen, ProfileScreen, AuthModal, IdeModals,
│       │                             # CommandPaletteModal, ChallengeBrowserModal, SyncConflictModal
│       ├── lib/                      # api.ts, languageRegistry.ts, editorThemes.ts, editorBridge.ts,
│       │                             # workspaceProvider.ts, browserRuntimes.ts, browserSqlEngines.ts,
│       │                             # ansiTerminal.ts, codeOutline.ts, sqlFormat.ts, mockData.ts
│       └── store/                    # useIdeStore.ts (Zustand IDE, N-split, terminal & SQL Lab state)
│
└── api/                              # Go 1.24 Modular Monolith (Control Plane + Execution & SQL Planes)
    ├── cmd/server/main.go            # HTTP + SSE server entrypoint
    ├── Dockerfile                    # Multi-stage API + polyglot runtime container
    └── internal/
        ├── api/                      # REST + SSE router (/v1/...) & integration tests
        ├── auth/                     # Bcrypt password hashing + JWT session middleware
        ├── challenges/               # Curated SQL datasets & challenge definitions
        ├── config/                   # Environment configuration
        ├── execution/                # Warm shells, isolated workers, C++ PCH, binary cache, debug trace
        ├── models/                   # Domain models
        ├── registry/                 # Central versioned language, Jupyter & world format registry
        ├── sqlengine/                # Isolated SQLite session manager & semantic grader
        └── store/                    # Control-plane DB (SQLite zero-setup or PostgreSQL) + object store

infra/
└── db/migrations/001_init.sql        # Full PostgreSQL control-plane DDL schema
docker-compose.yml                    # Full stack: PostgreSQL, Redis, MinIO (S3), API, Web
```

---

## Quickstart (Local Development)

### Prerequisites
- **Go 1.24+**
- **Node.js 20+** and **npm**
- Optional local compilers/runtimes for server-side execution: `python3`/`python`, `g++`, `gcc`, `javac`/`java`, `go`, `node`

### 1. Start the Go Control Plane & Execution API
```bash
cd apps/api
go run ./cmd/server
```
Starts on `http://localhost:8080` using embedded SQLite (`./data/control_plane.db`) and local object storage (`./data/objects`).

### 2. Start the Next.js Web IDE
In a second terminal:
```bash
cd apps/web
npm install
npm run build
npm start
```
Open **http://localhost:3000** in your browser (or use `npm run dev` during active UI development).

---

## Production Stack with Docker Compose

To run PostgreSQL 16, Redis, MinIO, Go API (with polyglot toolchains), and Next.js Web IDE:

```bash
docker compose up -d --build
```

- **Web IDE**: http://localhost:3000
- **API**: http://localhost:8080 (`GET /healthz`, `GET /v1/metrics`)
- **MinIO Console**: http://localhost:9001

---

## Verification & Tests

Run backend unit & integration tests (extension/format detection, warm terminal speed test, path-traversal safety, sync conflict `409`, SQL sandbox & semantic grader):
```bash
cd apps/api
go test -v ./...
```

Run frontend TypeScript check and production build:
```bash
cd apps/web
npm run typecheck
npm run build
```

---

## Key API Endpoints (`/v1`)

| Area | Endpoints |
| --- | --- |
| **Auth & Profile** | `POST /v1/auth/register`, `POST /v1/auth/login`, `POST /v1/auth/demo`, `POST /v1/auth/logout`, `GET /v1/me`, `PATCH /v1/me`, `GET /v1/me/stats` |
| **Language Registry** | `GET /v1/languages`, `GET /v1/languages/detect?filename=first.ipynb` |
| **Projects & Files** | `GET/POST /v1/projects`, `GET/PATCH/DELETE /v1/projects/{id}`, `GET /v1/projects/{id}/files`, `GET/PUT/DELETE /v1/projects/{id}/files/{path...}`, `POST /v1/projects/{id}/files/rename`, `POST /v1/files/import` |
| **Code Execution & Terminal** | `POST /v1/executions`, `GET /v1/executions`, `GET /v1/executions/{id}`, `POST /v1/executions/{id}/cancel`, `POST /v1/executions/{id}/stdin`, `GET /v1/executions/{id}/stream` (SSE), `POST /v1/terminal/warm`, `POST /v1/terminal/start`, `POST /v1/terminal/exec` |
| **SQL Lab** | `GET /v1/sql/engines`, `GET /v1/sql/datasets`, `POST /v1/sql/sessions`, `GET/DELETE /v1/sql/sessions/{id}`, `POST /v1/sql/sessions/{id}/reset`, `POST /v1/sql/sessions/{id}/queries`, `GET /v1/sql/sessions/{id}/schema`, `GET /v1/sql/sessions/{id}/tables/{table}/preview` |
| **SQL Practice** | `GET /v1/sql/challenges`, `GET /v1/sql/challenges/{id}`, `POST /v1/sql/challenges/{id}/attempts` |
| **Sync** | `GET /v1/sync/status/{projectId}`, `POST /v1/sync/push`, `POST /v1/sync/pull` |
