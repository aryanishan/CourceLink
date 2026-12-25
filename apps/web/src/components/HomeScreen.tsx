"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Bug, CheckCircle2, Code2, Shield, Star, Terminal, X } from "lucide-react";
import { AppSidebar } from "@/components/AppSidebar";
import { CourceLinkLogo } from "@/components/CourceLinkLogo";
import { HomeFeatureVideo } from "@/components/HomeFeatureVideo";
import { ScrollProgressBar } from "@/components/ScrollProgressBar";
import { CLIENT_LANGUAGE_REGISTRY } from "@/lib/languageRegistry";
import {
  getExtColor,
  HOME_HIGHLIGHTS,
  HOME_REVIEWS,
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
  { id: "languages", label: "Supported languages" },
  { id: "opening-projects", label: "Opening a project" },
  { id: "run-and-debug", label: "Running & debugging" },
  { id: "sql-files", label: "Working with .sql files" },
  { id: "highlights", label: "Platform highlights" },
  { id: "recent-projects", label: "Recent projects" },
  { id: "security", label: "Security & isolation" },
  { id: "reviews", label: "Developer reviews" },
];

export function HomeScreen({ onOpenNewProject, onOpenAuthModal }: HomeScreenProps) {
  const {
    user,
    demoLogin,
    projects,
    loadProject,
    openLocalFolder,
    openLocalFolderFromInput,
    importFilesToProject,
    setActiveScreen,
    challenges,
    selectChallenge,
  } = useIdeStore();

  const [homeNotice, setHomeNotice] = useState<string | null>(null);
  const [bannerOpen, setBannerOpen] = useState(true);
  const [activeSection, setActiveSection] = useState("overview");
  const [browserSupportsDirectFS, setBrowserSupportsDirectFS] = useState(false);

  const mainScrollRef = useRef<HTMLElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setBrowserSupportsDirectFS(supportsFileSystemAccess());
  }, []);

  useEffect(() => {
    const container = mainScrollRef.current;
    if (!container) return;

    const updateActiveSectionOnScroll = () => {
      const atBottom =
        container.scrollTop + container.clientHeight >= container.scrollHeight - 8;
      if (atBottom && OUTLINE_SECTIONS.length > 0) {
        setActiveSection(OUTLINE_SECTIONS[OUTLINE_SECTIONS.length - 1].id);
        return;
      }

      const threshold = container.getBoundingClientRect().top + 140;
      let currentId = OUTLINE_SECTIONS[0]?.id ?? "overview";

      for (const section of OUTLINE_SECTIONS) {
        const el = document.getElementById(section.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= threshold) {
          currentId = section.id;
        }
      }

      setActiveSection(currentId);
    };

    updateActiveSectionOnScroll();
    container.addEventListener("scroll", updateActiveSectionOnScroll, {
      passive: true,
    });
    window.addEventListener("resize", updateActiveSectionOnScroll);

    return () => {
      container.removeEventListener("scroll", updateActiveSectionOnScroll);
      window.removeEventListener("resize", updateActiveSectionOnScroll);
    };
  }, []);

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
        {/* Announcement Strip */}
        {bannerOpen && (
          <div className="h-[34px] px-4 bg-[#11141a] border-b border-[#232834] flex items-center justify-between text-[12px] shrink-0">
            <div className="w-4" />
            <button
              type="button"
              onClick={() => void navigateWithSession("editor")}
              className="text-[#F2B441] hover:underline truncate"
            >
              New: Step Debugger with Python variable trace &amp; automatic .sql database environments in CourceLink →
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

        {/* Top Scroll Reading Progress Bar */}
        <ScrollProgressBar containerRef={mainScrollRef} />

        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Main Long-Scroll Editorial Column */}
          <main ref={mainScrollRef} className="flex-1 overflow-y-auto px-6 md:px-12 py-10">
            <div className="max-w-[780px] mx-auto space-y-14">
              {/* 1. Overview */}
              <section id="overview" className="space-y-5">
                <div className="flex items-center gap-3">
                  <CourceLinkLogo size={32} />
                  <span className="text-[12px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-[4px] bg-[#181c24] border border-[#232834] text-[#F2B441]">
                    CourceLink Platform v2.0
                  </span>
                </div>

                <h1 className="text-[34px] md:text-[42px] font-semibold tracking-tight text-[#f0f2f5] leading-tight">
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
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveScreen("editor")}
                      className="px-4 py-2 rounded-[6px] bg-[#F2B441] hover:bg-[#FACC15] text-[#0a0c10] text-[13px] font-semibold flex items-center gap-1.5 transition"
                    >
                      Open Code Editor <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => jumpToSection("languages")}
                    className="px-4 py-2 rounded-[6px] bg-[#11141a] hover:bg-[#181c24] border border-[#232834] text-[#8b949e] hover:text-[#f0f2f5] text-[13px] font-medium transition"
                  >
                    Supported Languages
                  </button>
                </div>

                <div className="space-y-4 text-[15px] text-[#c9d1d9] leading-[1.7]">
                  <p>
                    <strong className="text-[#f0f2f5]">CourceLink</strong> provides a zero-install browser development environment combining a multi-language Monaco editor, local and cloud workspaces, isolated code execution, step debugging, and built-in database sessions.
                  </p>
                  <p>
                    Every file you create is routed automatically by its extension—whether it is <code className="px-1.5 py-0.5 rounded bg-[#181c24] text-[#6FA8FF]">main.py</code>, <code className="px-1.5 py-0.5 rounded bg-[#181c24] text-[#B79CFF]">main.cpp</code>, <code className="px-1.5 py-0.5 rounded bg-[#181c24] text-[#FF8F7D]">Main.java</code>, <code className="px-1.5 py-0.5 rounded bg-[#181c24] text-[#F0DB6A]">app.js</code>, or <code className="px-1.5 py-0.5 rounded bg-[#181c24] text-[#4FD1B8]">query.sql</code>. You never pick compilers or configure local SDKs.
                  </p>
                  <p className="text-[#8b949e]">
                    {user
                      ? `Welcome back, ${user.name}. Choose a recent project below, open a local folder from disk, or jump straight into the Code Editor.`
                      : "Start exploring immediately with the Instant Demo workspace, or create a free account to persist cloud projects and track your progress."}
                  </p>
                </div>

                {/* Quick Platform Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {[
                    { val: "15+", label: "File extensions detected" },
                    { val: "0", label: "Local compilers required" },
                    { val: "3", label: "SQL engines (.sql auto-active)" },
                    { val: "100%", label: "Isolated run & debug" },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="p-3.5 rounded-[8px] bg-[#11141a] border border-[#232834]"
                    >
                      <div className="font-mono text-[22px] font-semibold text-[#F2B441]">
                        {stat.val}
                      </div>
                      <div className="text-[12px] text-[#8b949e] mt-0.5">{stat.label}</div>
                    </div>
                  ))}
                </div>

                {/* Inline Overview Video Player (VS Code Docs Style) */}
                <HomeFeatureVideo />
              </section>

              {/* 2. Supported Languages & Runtimes */}
              <section id="languages" className="space-y-4 pt-6 border-t border-[#232834]">
                <h2 className="text-[24px] font-semibold text-[#f0f2f5]">
                  Supported languages &amp; auto-detection
                </h2>
                <p className="text-[14.5px] text-[#c9d1d9] leading-[1.7]">
                  The file extension is the universal signal in CourceLink. Creating or opening a file automatically resolves its editor syntax grammar, project manifest hints (<code className="text-[#f0f2f5]">package.json</code>, <code className="text-[#f0f2f5]">requirements.txt</code>, <code className="text-[#f0f2f5]">go.mod</code>, <code className="text-[#f0f2f5]">pom.xml</code>, <code className="text-[#f0f2f5]">Makefile</code>), and execution engine—including <code className="text-[#4FD1B8]">.sql</code> files.
                </p>

                <div className="rounded-[8px] bg-[#11141a] border border-[#232834] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead className="bg-[#181c24] border-b border-[#232834] text-[#8b949e]">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Language</th>
                        <th className="px-4 py-2.5 font-medium">Extensions</th>
                        <th className="px-4 py-2.5 font-medium">Managed Runtime</th>
                        <th className="px-4 py-2.5 font-medium">Execution Plane</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#232834]">
                      {CLIENT_LANGUAGE_REGISTRY.filter((s) => s.runnable).map((spec) => (
                        <tr key={spec.language_id} className="hover:bg-[#181c24]/50">
                          <td className="px-4 py-2.5 font-medium text-[#f0f2f5]">
                            {spec.display_name}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[12px]">
                            <span style={{ color: getExtColor(spec.supported_extensions[0] || ".txt") }}>
                              {spec.supported_extensions.join(", ")}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[12px] text-[#8b949e]">
                            {spec.runtime_version}
                          </td>
                          <td className="px-4 py-2.5 text-[12px] text-[#c9d1d9]">
                            {spec.preferred_engine === "browser_worker"
                              ? "Browser Web Worker"
                              : spec.preferred_engine === "browser_preview"
                              ? "Sandboxed Iframe Preview"
                              : spec.preferred_engine === "sql_session"
                              ? "Auto-activated SQL Engine"
                              : "Isolated Server Worker"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className="text-[13px] text-[#8b949e]">
                  Files with unknown extensions (e.g., <code className="font-mono">.env.example</code> or <code className="font-mono">.txt</code>) remain editable as plain text without guessing an unsupported compiler.
                </p>
              </section>

              {/* 3. Opening a Project */}
              <section id="opening-projects" className="space-y-4 pt-6 border-t border-[#232834]">
                <h2 className="text-[24px] font-semibold text-[#f0f2f5]">
                  Opening a project
                </h2>
                <p className="text-[14.5px] text-[#c9d1d9] leading-[1.7]">
                  Work seamlessly with folders on your local computer, persistent cloud workspaces stored with object versioning, or portable ZIP archives. All storage providers share the same editor interface.
                </p>

                {homeNotice && (
                  <div className="px-4 py-2.5 rounded-[8px] bg-[#11141a] border border-[#FF7A8A] text-[13px] text-[#FF7A8A]">
                    {homeNotice}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="text-[14px] font-semibold text-[#f0f2f5]">Local folder</h3>
                      <p className="text-[12.5px] text-[#8b949e] leading-relaxed">
                        Grant access to a folder on disk using the File System Access API (with automatic folder fallback on HTTP).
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
                    <div className="space-y-1.5">
                      <h3 className="text-[14px] font-semibold text-[#f0f2f5]">Cloud project</h3>
                      <p className="text-[12.5px] text-[#8b949e] leading-relaxed">
                        Autosaved with SHA-256 content hashes and optimistic concurrency conflict detection.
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
                    <div className="space-y-1.5">
                      <h3 className="text-[14px] font-semibold text-[#f0f2f5]">Import a ZIP</h3>
                      <p className="text-[12.5px] text-[#8b949e] leading-relaxed">
                        Upload an existing archive or export any project as a clean ZIP bundle anytime.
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

              {/* 4. Running & Debugging Code */}
              <section id="run-and-debug" className="space-y-4 pt-6 border-t border-[#232834]">
                <h2 className="text-[24px] font-semibold text-[#f0f2f5]">
                  Running &amp; debugging code
                </h2>
                <p className="text-[14.5px] text-[#c9d1d9] leading-[1.7]">
                  Inside the Code Editor, press <kbd className="px-1.5 py-0.5 rounded bg-[#181c24] border border-[#232834] font-mono text-[12px]">Ctrl + Enter</kbd> or click <strong className="text-[#F2B441]">Run</strong> to compile and stream output in real time over Server-Sent Events (or instantly inside a browser Web Worker for JavaScript).
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] space-y-2">
                    <div className="flex items-center gap-2 text-[14px] font-semibold text-[#f0f2f5]">
                      <Terminal className="w-4 h-4 text-[#F2B441]" />
                      Output, Stdin &amp; Errors
                    </div>
                    <p className="text-[13px] text-[#8b949e] leading-relaxed">
                      The bottom panel stays collapsed until your first run. Supply interactive program input in the <strong>Input (stdin)</strong> tab; compilation or runtime errors jump straight to <strong>Errors</strong>.
                    </p>
                  </div>
                  <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] space-y-2">
                    <div className="flex items-center gap-2 text-[14px] font-semibold text-[#f0f2f5]">
                      <Bug className="w-4 h-4 text-[#F2B441]" />
                      Breakpoints &amp; Step Trace
                    </div>
                    <p className="text-[13px] text-[#8b949e] leading-relaxed">
                      Click the editor gutter margin to toggle red breakpoints, then click <strong>Debug</strong>. Python captures <code className="font-mono text-[#f0f2f5]">sys.settrace</code> line &amp; local variable snapshots; C/C++/Java compile with <code className="font-mono text-[#f0f2f5]">-g</code> debug symbols.
                    </p>
                  </div>
                </div>
              </section>

              {/* 5. Working with .sql Files */}
              <section id="sql-files" className="space-y-4 pt-6 border-t border-[#232834]">
                <h2 className="text-[24px] font-semibold text-[#f0f2f5]">
                  Working with <code className="font-mono text-[#4FD1B8]">.sql</code> files
                </h2>
                <p className="text-[14.5px] text-[#c9d1d9] leading-[1.7]">
                  SQL is not a separate app in CourceLink—it works just like Python, C++, or Java. Whenever you open or create a <code className="font-mono text-[#4FD1B8]">.sql</code> file inside your workspace (such as <code className="font-mono">practice.sql</code> or <code className="font-mono">analytics.sql</code>), its SQL environment activates automatically.
                </p>

                <ul className="space-y-2 text-[14px] text-[#c9d1d9]">
                  {[
                    "Engine selector appears in the top bar: choose PostgreSQL (PGlite WASM), SQLite (isolated server session), or DuckDB-Wasm.",
                    "Open the Database icon on the left rail to inspect tables, primary keys, column types, row counts, or import CSV files.",
                    "Results render in a sortable, paginated grid with explicit NULL pills, query timing, and one-click CSV / JSON export.",
                    "Practice challenges load directly as .sql tabs in your editor and grade column shapes, NULLs, ordering, and post-DML state.",
                  ].map((line, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#F2B441] shrink-0 mt-0.5" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[14px] font-semibold text-[#f0f2f5]">
                        {SAMPLE_SQL_CONTINUE.title}
                      </div>
                      <div className="text-[12px] text-[#8b949e]">
                        {SAMPLE_SQL_CONTINUE.engine} • {SAMPLE_SQL_CONTINUE.dataset}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void resumeSqlChallenge()}
                      className="px-3.5 py-1.5 rounded-[6px] bg-[#F2B441] hover:bg-[#FACC15] text-[#0a0c10] text-[12.5px] font-semibold transition"
                    >
                      Open challenge .sql
                    </button>
                  </div>
                  <pre className="p-3 rounded-[6px] bg-[#0a0c10] border border-[#232834] font-mono text-[12px] text-[#f0f2f5] leading-relaxed overflow-x-auto">
                    {SAMPLE_SQL_CONTINUE.query}
                  </pre>
                </div>
              </section>

              {/* 6. Platform Highlights */}
              <section id="highlights" className="space-y-4 pt-6 border-t border-[#232834]">
                <h2 className="text-[24px] font-semibold text-[#f0f2f5]">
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

              {/* 7. Recent Projects */}
              <section id="recent-projects" className="space-y-3 pt-6 border-t border-[#232834]">
                <div className="flex items-center justify-between">
                  <h2 className="text-[24px] font-semibold text-[#f0f2f5]">Recent projects</h2>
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

              {/* 8. Security & Execution Isolation */}
              <section id="security" className="space-y-4 pt-6 border-t border-[#232834]">
                <div className="flex items-center gap-2.5">
                  <Shield className="w-5 h-5 text-[#F2B441]" />
                  <h2 className="text-[24px] font-semibold text-[#f0f2f5]">
                    Security &amp; execution isolation
                  </h2>
                </div>
                <p className="text-[14.5px] text-[#c9d1d9] leading-[1.7]">
                  CourceLink strictly separates the control-plane database (users, projects, file metadata, challenge definitions) from untrusted code execution workers and learner practice databases.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px]">
                  <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] space-y-1.5">
                    <div className="font-semibold text-[#f0f2f5]">Ephemeral Code Sandboxes</div>
                    <p className="text-[#8b949e] leading-relaxed">
                      Every server run stages files into an isolated temporary directory with stripped control-plane environment variables, per-user concurrency quotas, output byte caps, and wall-clock timeouts.
                    </p>
                  </div>
                  <div className="p-4 rounded-[8px] bg-[#11141a] border border-[#232834] space-y-1.5">
                    <div className="font-semibold text-[#f0f2f5]">Isolated Practice Databases</div>
                    <p className="text-[#8b949e] leading-relaxed">
                      Browser SQL runs in local WASM sandboxes (PGlite / DuckDB-Wasm); server SQL sessions use disposable per-session databases with restricted system functions and row caps.
                    </p>
                  </div>
                </div>
              </section>

              {/* 9. Developer Reviews + Final CTA */}
              <section id="reviews" className="space-y-5 pt-6 border-t border-[#232834] pb-10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[24px] font-semibold text-[#f0f2f5]">
                    Trusted by students &amp; developers
                  </h2>
                  <span className="text-[12px] text-[#8b949e]">
                    {challenges.length > 0
                      ? `${challenges.length} interactive SQL challenges ready`
                      : "4.9 / 5 average rating"}
                  </span>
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

                <div className="p-5 rounded-[10px] bg-[#11141a] border border-[#F2B441]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-[16px] font-semibold text-[#f0f2f5]">
                      Ready to start coding in CourceLink?
                    </div>
                    <div className="text-[13px] text-[#8b949e]">
                      Open the unified Code Editor to run Python, C++, Java, JavaScript, or .sql files right now.
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    {!user && (
                      <button
                        type="button"
                        onClick={() => onOpenAuthModal("register")}
                        className="px-4 py-2 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[#f0f2f5] text-[13px] font-medium"
                      >
                        Sign Up
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void navigateWithSession("editor")}
                      className="px-4 py-2 rounded-[6px] bg-[#F2B441] hover:bg-[#FACC15] text-[#0a0c10] text-[13px] font-semibold flex items-center gap-1.5"
                    >
                      Open Code Editor <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </main>

          {/* Right "ON THIS PAGE" Outline Rail */}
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
