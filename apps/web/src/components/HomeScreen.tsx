"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Bug, Code2, Database, Star, X } from "lucide-react";
import { AppSidebar } from "@/components/AppSidebar";
import { CourceLinkLogo } from "@/components/CourceLinkLogo";
import { detectLanguageClient } from "@/lib/languageRegistry";
import {
  getExtColor,
  HOME_HIGHLIGHTS,
  HOME_REVIEWS,
  QUICK_FILENAME_CHIPS,
  SAMPLE_RECENT_PROJECTS,
  SAMPLE_SQL_CONTINUE,
} from "@/lib/mockData";
import { importWorkspaceFromZip, supportsFileSystemAccess } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

interface HomeScreenProps {
  onOpenNewProject: () => void;
  onOpenAuthModal: (mode: "login" | "register") => void;
}

const OUTLINE_SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "name-file", label: "Name a file & start" },
  { id: "ways-to-start", label: "Opening a project" },
  { id: "highlights", label: "Platform highlights" },
  { id: "recent-projects", label: "Recent projects" },
  { id: "sql-practice", label: "Continue SQL practice" },
  { id: "reviews", label: "Developer reviews" },
];

export function HomeScreen({ onOpenNewProject, onOpenAuthModal }: HomeScreenProps) {
  const {
    user,
    demoLogin,
    projects,
    loadProject,
    createFile,
    openLocalFolder,
    openLocalFolderFromInput,
    importFilesToProject,
    setActiveScreen,
    challenges,
    selectChallenge,
    files,
  } = useIdeStore();

  const [filename, setFilename] = useState("main.py");
  const [creating, setCreating] = useState(false);
  const [homeNotice, setHomeNotice] = useState<string | null>(null);
  const [bannerOpen, setBannerOpen] = useState(true);
  const [activeSection, setActiveSection] = useState("overview");
  const [browserSupportsDirectFS, setBrowserSupportsDirectFS] = useState(false);

  useEffect(() => {
    setBrowserSupportsDirectFS(supportsFileSystemAccess());
  }, []);
  const mainScrollRef = useRef<HTMLElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const trimmed = filename.trim();
  const detected = trimmed
    ? detectLanguageClient(
        trimmed,
        files.map((f) => f.path)
      )
    : null;
  const isUnknownExt = Boolean(detected && detected.source === "fallback");
  const extColor = detected ? getExtColor(trimmed) : "#8b949e";

  const ensureSession = async () => {
    if (!useIdeStore.getState().user) {
      await demoLogin();
    }
  };

  const jumpToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    setCreating(true);
    try {
      await ensureSession();
      await createFile(trimmed);
      setActiveScreen("editor");
    } finally {
      setCreating(false);
    }
  };

  const handleOpenFolder = async () => {
    setHomeNotice(null);
    if (!supportsFileSystemAccess()) {
      folderInputRef.current?.click();
      return;
    }
    try {
      await ensureSession();
      await openLocalFolder();
      setActiveScreen("editor");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setHomeNotice(err instanceof Error ? err.message : "Could not open local folder");
    }
  };

  const handleZipChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await ensureSession();
      const extracted = await importWorkspaceFromZip(file);
      if (extracted.length > 0) {
        await importFilesToProject(file.name.replace(/\.zip$/i, ""), extracted);
        setActiveScreen("editor");
      }
    } catch (err) {
      setHomeNotice(err instanceof Error ? err.message : "ZIP import failed");
    } finally {
      e.target.value = "";
    }
  };

  const handleOpenProject = async (id: string) => {
    await ensureSession();
    if (!id.startsWith("sample-")) {
      await loadProject(id);
    }
    setActiveScreen("editor");
  };

  const handleNewCloudProject = async () => {
    await ensureSession();
    onOpenNewProject();
  };

  const resumeSqlChallenge = async () => {
    await ensureSession();
    const allChallenges = useIdeStore.getState().challenges;
    const target =
      allChallenges.find((c) => c.id === SAMPLE_SQL_CONTINUE.challengeId) || allChallenges[0];
    if (target) {
      await selectChallenge(target);
      setActiveScreen("sql");
    } else {
      setActiveScreen("sql");
    }
  };

  const navigateWithSession = async (screen: "editor" | "sql" | "practice") => {
    await ensureSession();
    setActiveScreen(screen);
  };

  return (
    <div className="h-screen w-screen flex bg-[#0a0c10] text-[#f0f2f5] overflow-hidden">
      <AppSidebar onOpenAuthModal={onOpenAuthModal} onJumpSection={jumpToSection} />

      <div className="flex-1 flex flex-col min-w-0 min-h-0 pt-[52px] md:pt-0">
        {/* Announcement Strip inspired by VS Code Docs */}
        {bannerOpen && (
          <div className="h-[34px] px-4 bg-[#11141a] border-b border-[#232834] flex items-center justify-between text-[12px] shrink-0">
            <div className="w-4" />
            <button
              type="button"
              onClick={() => void navigateWithSession("editor")}
              className="text-[#F2B441] hover:underline truncate"
            >
              New: Step Debugger with Python trace &amp; PostgreSQL (PGlite) WASM now live in CourceLink →
            </button>
            <button
              type="button"
              onClick={() => setBannerOpen(false)}
              className="text-[#8b949e] hover:text-[#f0f2f5] p-1"
              aria-label="Dismiss announcement"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Main Editorial Column */}
          <main ref={mainScrollRef} className="flex-1 overflow-y-auto px-6 md:px-12 py-10">
            <div className="max-w-[780px] mx-auto space-y-12">
              {/* 1. Overview / First Impression */}
              <section id="overview" className="space-y-5">
                <div className="flex items-center gap-3">
                  <CourceLinkLogo size={32} />
                  <span className="text-[12px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-[4px] bg-[#181c24] border border-[#232834] text-[#F2B441]">
                    CourceLink Platform v2.0
                  </span>
                </div>

                <h1 className="text-[34px] md:text-[40px] font-semibold tracking-tight text-[#f0f2f5] leading-tight">
                  CourceLink for the Web
                </h1>

                <div className="flex flex-wrap items-center gap-2.5">
                  {!user ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenAuthModal("register")}
                        className="px-4 py-2 rounded-[6px] bg-[#F2B441] hover:bg-[#FACC15] text-[#0a0c10] text-[13px] font-semibold flex items-center gap-1.5 transition"
                      >
                        Sign Up Free <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void navigateWithSession("editor")}
                        className="px-4 py-2 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[#f0f2f5] text-[13px] font-medium flex items-center gap-1.5 transition"
                      >
                        <Code2 className="w-3.5 h-3.5 text-[#F2B441]" />
                        Launch Demo IDE
                      </button>
                      <button
                        type="button"
                        onClick={() => void navigateWithSession("sql")}
                        className="px-4 py-2 rounded-[6px] bg-[#11141a] hover:bg-[#181c24] border border-[#232834] text-[#f0f2f5] text-[13px] font-medium flex items-center gap-1.5 transition"
                      >
                        <Database className="w-3.5 h-3.5 text-[#4FD1B8]" />
                        Open SQL Lab
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setActiveScreen("editor")}
                        className="px-4 py-2 rounded-[6px] bg-[#F2B441] hover:bg-[#FACC15] text-[#0a0c10] text-[13px] font-semibold flex items-center gap-1.5 transition"
                      >
                        Open Code Editor <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveScreen("sql")}
                        className="px-4 py-2 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[#f0f2f5] text-[13px] font-medium flex items-center gap-1.5 transition"
                      >
                        <Database className="w-3.5 h-3.5 text-[#4FD1B8]" />
                        Open SQL Lab
                      </button>
                    </>
                  )}
                </div>

                <div className="space-y-3 text-[15px] text-[#c9d1d9] leading-[1.65]">
                  <p>
                    <strong className="text-[#f0f2f5]">CourceLink</strong> provides a zero-install Universal IDE and interactive SQL Practice Lab running directly in your browser. Create any file by extension—the platform automatically detects your language, configures Monaco Editor, and provisions the right managed runtime.
                  </p>
                  <p className="text-[#8b949e]">
                    {user
                      ? `Signed in as ${user.name}. Open a local folder from your computer, sync cloud workspaces across devices, debug with breakpoints, or practice PostgreSQL, DuckDB, and SQLite.`
                      : "Whether you are learning Python/C++/Java, preparing for technical interviews, or teaching SQL analytics, you can start coding in seconds without installing compilers or database servers."}
                  </p>
                </div>
              </section>

              {/* 2. Name a File & Start Coding */}
              <section id="name-file" className="space-y-3.5 pt-2 border-t border-[#232834]">
                <h2 className="text-[22px] font-semibold text-[#f0f2f5] pt-4">
                  Name a file and start coding
                </h2>
                <p className="text-[14px] text-[#8b949e]">
                  Enter any filename below. Unknown extensions remain editable as plain text; supported extensions auto-bind their runtime.
                </p>

                <form
                  onSubmit={handleCreateFile}
                  className="w-full rounded-[10px] bg-[#11141a] border border-[#F2B441] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <input
                    type="text"
                    value={filename}
                    onChange={(e) => setFilename(e.target.value)}
                    placeholder="Type a filename (e.g. main.py, app.cpp, query.sql)..."
                    aria-label="Filename with extension"
                    className="flex-1 bg-transparent font-mono text-[18px] text-[#f0f2f5] placeholder-[#8b949e]/60 focus:outline-none min-w-0"
                  />

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    {detected && (
                      <div className="text-right leading-tight">
                        <div
                          className="text-[12.5px] font-medium"
                          style={{ color: isUnknownExt ? "#8b949e" : extColor }}
                        >
                          {isUnknownExt
                            ? "Plain text, can't be run"
                            : `${detected.language.display_name} detected`}
                        </div>
                        <div className="text-[11px] text-[#8b949e]">
                          {isUnknownExt
                            ? "Editable as plain text"
                            : detected.language.preferred_engine === "browser_worker"
                            ? "Browser Worker"
                            : detected.language.preferred_engine === "sql_session"
                            ? "SQL Lab router"
                            : `Managed ${detected.language.runtime_version}`}
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={!trimmed || creating}
                      className="px-4 py-2 rounded-[6px] bg-[#F2B441] hover:bg-[#FACC15] disabled:opacity-40 text-[#0a0c10] text-[13px] font-semibold transition"
                    >
                      {creating ? "Opening..." : "Create file"}
                    </button>
                  </div>
                </form>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {QUICK_FILENAME_CHIPS.map((chip) => (
                    <button
                      key={chip.filename}
                      type="button"
                      onClick={() => setFilename(chip.filename)}
                      className="px-2.5 py-1 rounded-[6px] bg-[#11141a] hover:bg-[#181c24] border border-[#232834] text-[12px] font-mono text-[#f0f2f5] flex items-center gap-2 transition"
                    >
                      <span
                        className="w-[7px] h-[7px] rounded-[2px]"
                        style={{ backgroundColor: getExtColor(chip.ext) }}
                      />
                      {chip.filename}
                    </button>
                  ))}
                </div>

                {homeNotice && (
                  <div className="px-4 py-2.5 rounded-[8px] bg-[#11141a] border border-[#FF7A8A] text-[13px] text-[#FF7A8A]">
                    {homeNotice}
                  </div>
                )}
              </section>

              {/* 3. Opening a Project (Three Ways to Start) */}
              <section id="ways-to-start" className="space-y-4 pt-2 border-t border-[#232834]">
                <h2 className="text-[22px] font-semibold text-[#f0f2f5] pt-4">
                  Opening a project
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-[14px] font-semibold text-[#f0f2f5]">Local folder</h3>
                      <p className="text-[12.5px] text-[#8b949e] leading-relaxed">
                        Edit files directly on your machine with explicit folder permissions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleOpenFolder()}
                      className="self-start px-3 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[12.5px] font-medium text-[#f0f2f5]"
                    >
                      {browserSupportsDirectFS ? "Open folder" : "Open folder (fallback)"}
                    </button>
                    <input
                      ref={folderInputRef}
                      type="file"
                      multiple
                      {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                      onChange={(e) => {
                        const fl = e.target.files;
                        if (fl && fl.length > 0) {
                          void ensureSession()
                            .then(() => openLocalFolderFromInput(fl))
                            .then(() => setActiveScreen("editor"));
                        }
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </div>

                  <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-[14px] font-semibold text-[#f0f2f5]">Cloud project</h3>
                      <p className="text-[12.5px] text-[#8b949e] leading-relaxed">
                        Autosaved with version history and conflict-safe sync across devices.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleNewCloudProject()}
                      className="self-start px-3 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[12.5px] font-medium text-[#f0f2f5]"
                    >
                      New project
                    </button>
                  </div>

                  <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] flex flex-col justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-[14px] font-semibold text-[#f0f2f5]">Import a ZIP</h3>
                      <p className="text-[12.5px] text-[#8b949e] leading-relaxed">
                        Upload or export full workspace archives on any browser.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => zipInputRef.current?.click()}
                      className="self-start px-3 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[12.5px] font-medium text-[#f0f2f5]"
                    >
                      Upload ZIP
                    </button>
                    <input
                      ref={zipInputRef}
                      type="file"
                      accept=".zip"
                      onChange={(e) => void handleZipChange(e)}
                      className="hidden"
                    />
                  </div>
                </div>
              </section>

              {/* 4. Platform Highlights */}
              <section id="highlights" className="space-y-4 pt-2 border-t border-[#232834]">
                <h2 className="text-[22px] font-semibold text-[#f0f2f5] pt-4">
                  Platform highlights
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {HOME_HIGHLIGHTS.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#F2B441]">
                          {item.id === "hl-ide" && <Bug className="w-3.5 h-3.5" />}
                          {item.badge}
                        </span>
                        <h3 className="text-[14px] font-semibold text-[#f0f2f5]">{item.title}</h3>
                        <p className="text-[12.5px] text-[#8b949e] leading-relaxed">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void navigateWithSession(item.targetScreen)}
                        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#F2B441] hover:underline self-start"
                      >
                        {item.cta} <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* 5. Recent Projects */}
              <section id="recent-projects" className="space-y-3 pt-2 border-t border-[#232834]">
                <div className="flex items-center justify-between pt-4">
                  <h2 className="text-[22px] font-semibold text-[#f0f2f5]">Recent projects</h2>
                  <button
                    type="button"
                    onClick={() => void navigateWithSession("editor")}
                    className="text-[12.5px] text-[#F2B441] hover:underline"
                  >
                    Open in Editor →
                  </button>
                </div>

                <div className="rounded-[8px] bg-[#11141a] border border-[#232834] divide-y divide-[#232834] overflow-hidden">
                  {user && projects.length > 0 ? (
                    projects.slice(0, 5).map((p) => {
                      const langExt =
                        p.default_language === "cpp"
                          ? ".cpp"
                          : p.default_language === "sql"
                          ? ".sql"
                          : p.default_language === "java"
                          ? ".java"
                          : p.default_language === "javascript"
                          ? ".js"
                          : ".py";
                      const storageLabel =
                        p.workspace_type === "local"
                          ? "Local"
                          : p.workspace_type === "hybrid"
                          ? "Synced"
                          : "Cloud";
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => void handleOpenProject(p.id)}
                          className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#181c24] text-left transition"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <span
                              className="w-[40px] h-[22px] rounded-[4px] font-mono text-[11px] font-semibold text-[#0a0c10] flex items-center justify-center shrink-0"
                              style={{ backgroundColor: getExtColor(langExt) }}
                            >
                              {langExt}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[14px] font-medium text-[#f0f2f5] truncate">
                                {p.name}
                              </div>
                              <div className="text-[12px] text-[#8b949e] font-mono truncate">
                                {p.description || `${p.default_language} workspace`}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <span className="px-2.5 py-0.5 rounded-[999px] border border-[#232834] bg-[#0a0c10] text-[11px] text-[#8b949e]">
                              {storageLabel}
                            </span>
                            <span className="text-[12px] text-[#8b949e] w-16 text-right">
                              {new Date(p.updated_at).toLocaleDateString("en-GB", {
                                day: "2-digit",
                                month: "short",
                              })}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    SAMPLE_RECENT_PROJECTS.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => void handleOpenProject(sp.id)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#181c24] text-left transition"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className="w-[40px] h-[22px] rounded-[4px] font-mono text-[11px] font-semibold text-[#0a0c10] flex items-center justify-center shrink-0"
                            style={{ backgroundColor: getExtColor(sp.ext) }}
                          >
                            {sp.ext}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[14px] font-medium text-[#f0f2f5] truncate">
                              {sp.name}
                            </div>
                            <div className="text-[12px] text-[#8b949e] font-mono truncate">
                              {sp.mainFile}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 shrink-0">
                          <span className="px-2.5 py-0.5 rounded-[999px] border border-[#232834] bg-[#0a0c10] text-[11px] text-[#8b949e]">
                            {sp.storage}
                          </span>
                          <span className="text-[12px] text-[#8b949e] w-16 text-right">
                            {sp.lastEdited}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </section>

              {/* 6. Continue SQL Practice */}
              <section id="sql-practice" className="space-y-3 pt-2 border-t border-[#232834]">
                <h2 className="text-[22px] font-semibold text-[#f0f2f5] pt-4">
                  Continue SQL practice
                </h2>
                <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] space-y-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[14px] font-semibold text-[#f0f2f5]">
                        {SAMPLE_SQL_CONTINUE.title}
                      </div>
                      <div className="text-[12px] text-[#8b949e]">
                        {SAMPLE_SQL_CONTINUE.engine}, {SAMPLE_SQL_CONTINUE.dataset}
                      </div>
                    </div>
                    <span className="text-[12px] font-medium text-[#F2B441]">
                      {SAMPLE_SQL_CONTINUE.difficulty}
                    </span>
                  </div>

                  <pre className="p-3 rounded-[6px] bg-[#0a0c10] border border-[#232834] font-mono text-[12px] text-[#f0f2f5] leading-relaxed overflow-x-auto">
                    {SAMPLE_SQL_CONTINUE.query}
                  </pre>

                  <div className="flex items-center justify-between pt-0.5">
                    <span className="text-[12px] text-[#8b949e]">
                      {challenges.length > 0
                        ? `${challenges.filter((c) => c.solved_by_user).length} of ${challenges.length} solved`
                        : `${SAMPLE_SQL_CONTINUE.attemptsCount} attempts so far`}
                    </span>
                    <button
                      type="button"
                      onClick={() => void resumeSqlChallenge()}
                      className="px-3.5 py-1.5 rounded-[6px] bg-[#F2B441] hover:bg-[#FACC15] text-[#0a0c10] text-[13px] font-semibold transition"
                    >
                      Resume challenge
                    </button>
                  </div>
                </div>
              </section>

              {/* 7. Developer Reviews */}
              <section id="reviews" className="space-y-4 pt-2 border-t border-[#232834] pb-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pt-4">
                  <h2 className="text-[22px] font-semibold text-[#f0f2f5]">
                    Trusted by students &amp; developers
                  </h2>
                  <span className="text-[12px] text-[#8b949e]">4.9 / 5 average rating</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {HOME_REVIEWS.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-1 text-[#F2B441]">
                          {Array.from({ length: rev.rating }).map((_, idx) => (
                            <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                        <p className="text-[12.5px] text-[#c9d1d9] leading-relaxed">
                          &ldquo;{rev.quote}&rdquo;
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[#232834]">
                        <div className="text-[12.5px] font-semibold text-[#f0f2f5]">{rev.name}</div>
                        <div className="text-[11px] text-[#8b949e]">{rev.role}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </main>

          {/* Right "ON THIS PAGE" Outline Rail (VS Code Docs style) */}
          <aside className="hidden xl:block w-[220px] shrink-0 px-4 py-10 overflow-y-auto select-none">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8b949e] mb-3 pl-3">
              On this page
            </div>
            <nav className="border-l border-[#232834] space-y-1">
              {OUTLINE_SECTIONS.map((sec) => {
                const active = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpToSection(sec.id)}
                    className={`block w-full text-left pl-3 pr-2 py-1 text-[12.5px] -ml-[1px] border-l-2 transition ${
                      active
                        ? "border-[#F2B441] text-[#f0f2f5] font-medium bg-[#11141a]"
                        : "border-transparent text-[#8b949e] hover:text-[#f0f2f5]"
                    }`}
                  >
                    {sec.label}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      </div>
    </div>
  );
}
