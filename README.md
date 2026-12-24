# Universal IDE + SQL & Database Practice Platform (CourceLink)

> **One IDE. Every programming language. Local or cloud storage. Zero environment setup.**

A browser-based Universal IDE and interactive SQL & Database Practice Platform built directly from the **Product Strategy, Requirements & Implementation Blueprint v2.0**. Create files by extension — the platform automatically detects the language, configures Monaco Editor, and routes execution to either a sandboxed browser runtime or an isolated server worker. Switch seamlessly into **SQL Lab** to explore schemas, run queries on PostgreSQL (`PGlite`), `DuckDB-Wasm`, or isolated `SQLite` sessions, and solve semantically graded SQL challenges.

---

## Key Features

### 1. Automatic Language Detection & Polyglot Code IDE
- **Extension-first workflow**: Create files like `main.py`, `main.cpp`, `Main.java`, `app.js`, `app.ts`, `main.go`, `index.html`, or `query.sql`. Unknown extensions remain editable as plain text without guessing an unsupported runtime.
- **Central Versioned Runtime Registry**: Server resolves approved compiler/interpreter profiles (`apps/api/internal/registry/registry.go`) — client-supplied runtime commands are never trusted.
- **Project Manifest Awareness**: Recognizes `package.json`, `requirements.txt`, `pyproject.toml`, `pom.xml`, `go.mod`, `Cargo.toml`, `Makefile`, and `CMakeLists.txt`.
- **Hybrid Execution Routing**:
  - **Browser Web Worker**: Isolated client-side execution for JavaScript with `console` capture and timeout termination.
  - **Browser HTML5 Sandbox**: Live `iframe` preview for `.html` bundling sibling `.css` assets.
  - **Server Isolated Workers (Go)**: Ephemeral per-job staging directories with stripped environment secrets, wall-clock timeouts, output byte caps, `stdin` input, SSE live streaming (`stdout`/`stderr`), and job cancellation for Python, C++, C, Java, Go, TypeScript, Node.js, Rust, PHP, and Ruby.

### 2. Local, Cloud & Conflict-Safe Workspaces
- **Cloud Workspaces**: Versioned file storage (`object store` + metadata in SQLite/PostgreSQL) with debounced autosave and IndexedDB recovery snapshots.
- **Local Folder Mode**: Direct read/write access via the browser **File System Access API** (`window.showDirectoryPicker`).
- **ZIP Import / Export Fallback**: Full workspace portability for browsers without directory picker support.
- **Optimistic Concurrency & Conflict Resolution**: SHA-256 content hashes and per-file version checks (`409 Conflict` detection) prevent silent overwrites and present a side-by-side comparison modal (`Keep Cloud` vs `Keep Local`).

### 3. First-Class SQL Lab & Semantic Practice Grader
- **Multi-Engine Support**:
  - **PostgreSQL (`PGlite` WASM)**: Real PostgreSQL running directly in the browser (`SELECT`, `DDL`, `DML`, `CTEs`, `Window Functions`, `JSONB`, CSV import, one-click reset).
  - **DuckDB (`@duckdb/duckdb-wasm`)**: In-browser analytical SQL engine with automatic CSV ingestion.
  - **SQLite (Isolated Server Session)**: Ephemeral per-session databases on the Go backend with sandbox policy checks (blocking `ATTACH`, `PRAGMA`, `LOAD_EXTENSION`, file-access functions), query timeouts, and row caps.
- **Database Explorer**: Live schema tree showing tables, columns, primary keys, nullability, row counts, and one-click row previews.
- **Results Grid & Tooling**: Sortable columns, pagination, explicit `NULL` badges, query duration, CSV export, JSON copy, query history, and saved queries.
- **SQL Practice Challenges & Semantic Grader**:
  - Curated datasets (`employees_hr`, `ecommerce_orders`).
  - Beginner-to-Advanced tracks (`SELECT/WHERE`, `GROUP BY/HAVING`, `LEFT JOIN` & `NULL` handling, multi-table `JOIN`s, `DENSE_RANK()` window functions, and `DML` state verification).
  - **Semantic Grader** executes against disposable database clones and validates column contract, `NULL`s, multiset equality, ordering rules (`ORDER BY` enforced only when required), and post-DML database state.

---

## Architecture & Tech Stack

```text
apps/
├── web/                              # Next.js 15 + React 19 + TypeScript + Tailwind CSS
│   └── src/
│       ├── app/                      # IDE shell entry & layout
│       ├── components/               # TopBar, FileExplorer, DatabaseExplorer, CodeEditorPane (Monaco),
│       │                             # BottomPanel, AuthScreen, ChallengeBrowserModal, SyncConflictModal
│       ├── lib/                      # API client, Language Registry mirror, WorkspaceProvider,
│       │                             # Browser Web Worker JS/HTML runtimes, PGlite & DuckDB-Wasm engines
│       └── store/                    # Zustand IDE & SQL Lab state management
│
└── api/                              # Go 1.27 Modular Monolith (Control Plane + Execution & SQL Planes)
    ├── cmd/server/main.go            # HTTP + SSE server entrypoint
    ├── Dockerfile                    # Multi-stage API + polyglot runtime container
    └── internal/
        ├── api/                      # REST + SSE router (/v1/...) & integration tests
        ├── auth/                     # Bcrypt password hashing + JWT session middleware
        ├── challenges/               # Curated SQL datasets & challenge definitions
        ├── config/                   # Environment configuration
        ├── execution/                # Isolated ephemeral code execution workers & SSE streamer
        ├── models/                   # Domain models
        ├── registry/                 # Central versioned language & runtime registry
        ├── sqlengine/                # Isolated SQLite session manager & semantic grader
        └── store/                    # Control-plane DB (SQLite zero-setup or PostgreSQL) + object store

infra/
└── db/migrations/001_init.sql        # Full PostgreSQL control-plane DDL schema
docker-compose.yml                    # Production-style stack: PostgreSQL, Redis, MinIO (S3), API, Web
```

### Critical Plane Separation
- **Control-plane DB** stores users, projects, file metadata, execution job records, and challenge attempts — never learner SQL queries as privileged DB operations.
- **Code execution workers** stage files into isolated temporary directories with sanitized environment variables (stripping `JWT_SECRET` and DB credentials) and clean up after completion.
- **SQL practice sessions** run either locally in browser WASM (`PGlite` / `DuckDB-Wasm`) or in per-session isolated databases on the SQL execution plane.

---

## Quickstart (Zero-Setup Local Development)

### Prerequisites
- **Go 1.24+** (tested with Go 1.27)
- **Node.js 20+** and **npm** (tested with Node 24)
- Optional local compilers for server-side execution: `python` / `python3`, `g++`, `gcc`, `javac` / `java`, `go`

### 1. Start the Go Control Plane & Execution API
```bash
cd apps/api
go run ./cmd/server
```
By default, the API starts on `http://localhost:8080` using an embedded pure-Go SQLite control database (`./data/control_plane.db`) and local object storage (`./data/objects`) — no external Postgres or Docker daemon required for local development.

### 2. Start the Next.js Web IDE
In a second terminal:
```bash
cd apps/web
npm install
npm run dev
```
Open **http://localhost:3000** in your browser and click **Launch Instant Demo Workspace** (or register a new account).

---

## Production Stack with Docker Compose

To run the full containerized architecture (PostgreSQL 16 control plane, Redis, MinIO S3-compatible object store, Go API with polyglot compilers, and Next.js web app):

```bash
docker compose up --build
```

- **Web IDE**: http://localhost:3000
- **API**: http://localhost:8080 (`GET /healthz`, `GET /v1/metrics`)
- **MinIO Console**: http://localhost:9001

---

## Verification & Tests

Run backend unit & integration tests (extension detection, path-traversal protection, optimistic sync conflict `409`, SQL sandbox policy, and semantic challenge grader):
```bash
cd apps/api
go test -v ./...
```

Run frontend typecheck and production build:
```bash
cd apps/web
npm run typecheck
npm run build
```

---

## Key API Endpoints (`/v1`)

| Area | Endpoints |
| --- | --- |
| **Auth** | `POST /v1/auth/register`, `POST /v1/auth/login`, `POST /v1/auth/demo`, `POST /v1/auth/logout`, `GET /v1/me` |
| **Language Registry** | `GET /v1/languages`, `GET /v1/languages/detect?filename=main.cpp` |
| **Projects & Files** | `GET/POST /v1/projects`, `GET/PATCH/DELETE /v1/projects/{id}`, `GET /v1/projects/{id}/files`, `GET/PUT/DELETE /v1/projects/{id}/files/{path}`, `POST /v1/files/import` |
| **Code Execution** | `POST /v1/executions`, `GET /v1/executions/{id}`, `POST /v1/executions/{id}/cancel`, `GET /v1/executions/{id}/stream` (SSE) |
| **SQL Lab** | `GET /v1/sql/engines`, `GET /v1/sql/datasets`, `POST /v1/sql/sessions`, `POST /v1/sql/sessions/{id}/reset`, `POST /v1/sql/sessions/{id}/queries`, `GET /v1/sql/sessions/{id}/schema`, `GET /v1/sql/sessions/{id}/tables/{table}/preview` |
| **SQL Practice** | `GET /v1/sql/challenges`, `GET /v1/sql/challenges/{id}`, `POST /v1/sql/challenges/{id}/attempts` |
| **Sync** | `GET /v1/sync/status/{projectId}`, `POST /v1/sync/push`, `POST /v1/sync/pull` |
