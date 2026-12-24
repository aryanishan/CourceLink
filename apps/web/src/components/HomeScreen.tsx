"use client";

import React, { useRef, useState } from "react";
import { ArrowRight, Star } from "lucide-react";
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
  const extColor = detected ? getExtColor(trimmed) : "#9BA3C0";

  const ensureSession = async () => {
    if (!useIdeStore.getState().user) {
      await demoLogin();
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

  const browserSupportsDirectFS = supportsFileSystemAccess();

  return (
    <div className="h-screen w-screen flex bg-[#171B28] text-[#E9EBF4] overflow-hidden">
      <AppSidebar onOpenAuthModal={onOpenAuthModal} />

      <main className="flex-1 overflow-y-auto px-5 md:px-8 py-8 pt-20 md:pt-8">
        <div className="max-w-[1160px] mx-auto space-y-10">
          {/* 1. First Impression: Brand, Welcome Message, Primary CTAs & 760px Filename Box */}
          <section className="flex flex-col items-center text-center space-y-4">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-[999px] bg-[#1F2435] border border-[#343B55] text-[12px] text-[#9BA3C0]">
              <CourceLinkLogo size={18} />
              <span className="font-semibold text-[#E9EBF4]">CourceLink</span>
              <span className="text-[#343B55]">•</span>
              <span>15+ Languages • 3 SQL Engines • Zero Setup</span>
            </div>

            <h1 className="text-[32px] md:text-[42px] font-semibold tracking-tight text-[#E9EBF4] leading-tight max-w-3xl">
              {user
                ? `Welcome back, ${user.name.split(" ")[0]}. Name a file and start coding.`
                : "Welcome to CourceLink. Write code & practice SQL in one place."}
            </h1>
            <p className="text-[14px] text-[#9BA3C0] max-w-2xl leading-relaxed">
              The extension automatically detects your language, configures the editor, and provisions the right runtime or database. Edit local folders, save cloud projects, debug step-by-step, and master SQL with instant feedback.
            </p>

            {/* Primary Next-Step CTAs */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {!user ? (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuthModal("register")}
                    className="px-5 py-2 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#171B28] text-[13px] font-semibold flex items-center gap-1.5 transition"
                  >
                    Sign Up Free <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void navigateWithSession("editor")}
                    className="px-4 py-2 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[#E9EBF4] text-[13px] font-medium transition"
                  >
                    Try Instant Demo IDE
                  </button>
                  <button
                    type="button"
                    onClick={() => void navigateWithSession("sql")}
                    className="px-4 py-2 rounded-[6px] bg-[#1F2435] hover:bg-[#272D42] border border-[#343B55] text-[#4FD1B8] text-[13px] font-medium transition"
                  >
                    Explore SQL Lab
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveScreen("editor")}
                    className="px-4 py-2 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[#E9EBF4] text-[13px] font-medium flex items-center gap-1.5 transition"
                  >
                    Open Code Editor <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveScreen("sql")}
                    className="px-4 py-2 rounded-[6px] bg-[#1F2435] hover:bg-[#272D42] border border-[#343B55] text-[#4FD1B8] text-[13px] font-medium transition"
                  >
                    Open SQL Lab
                  </button>
                </>
              )}
            </div>

            {/* 760px Amber Filename Box */}
            <form
              onSubmit={handleCreateFile}
              className="w-full max-w-[760px] mt-3 rounded-[12px] bg-[#1F2435] border border-[#F2B441] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-3"
            >
              <input
                type="text"
                value={filename}
                onChange={(e) => setFilename(e.target.value)}
                placeholder="Type a filename (e.g. main.py, app.cpp, query.sql)..."
                aria-label="Filename with extension"
                className="flex-1 bg-transparent font-mono text-[20px] text-[#E9EBF4] placeholder-[#9BA3C0]/60 focus:outline-none min-w-0"
              />

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                {detected && (
                  <div className="text-right leading-tight">
                    <div
                      className="text-[13px] font-medium"
                      style={{ color: isUnknownExt ? "#9BA3C0" : extColor }}
                    >
                      {isUnknownExt
                        ? "Plain text, can't be run"
                        : `${detected.language.display_name} detected`}
                    </div>
                    <div className="text-[11px] text-[#9BA3C0]">
                      {isUnknownExt
                        ? "Editable as plain text"
                        : detected.language.preferred_engine === "browser_worker"
                        ? "Browser Worker runtime"
                        : detected.language.preferred_engine === "sql_session"
                        ? "SQL Lab engine router"
                        : `Managed ${detected.language.runtime_version} runtime`}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!trimmed || creating}
                  className="px-4 py-2 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] disabled:opacity-40 text-[#171B28] text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9EBF4]"
                >
                  {creating ? "Opening..." : "Create file"}
                </button>
              </div>
            </form>

            {/* Quick Filename Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {QUICK_FILENAME_CHIPS.map((chip) => (
                <button
                  key={chip.filename}
                  type="button"
                  onClick={() => setFilename(chip.filename)}
                  className="px-3 py-1 rounded-[6px] bg-[#1F2435] hover:bg-[#272D42] border border-[#343B55] text-[12px] font-mono text-[#E9EBF4] flex items-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
                >
                  <span
                    className="w-[7px] h-[7px] rounded-[2px]"
                    style={{ backgroundColor: getExtColor(chip.ext) }}
                  />
                  {chip.filename}
                </button>
              ))}
            </div>
          </section>

          {homeNotice && (
            <div className="max-w-[760px] mx-auto px-4 py-2.5 rounded-[10px] bg-[#1F2435] border border-[#FF7A8A] text-[13px] text-[#FF7A8A]">
              {homeNotice}
            </div>
          )}

          {/* 2. Three Ways to Start */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-[10px] bg-[#1F2435] border border-[#343B55] flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <h2 className="text-[15px] font-semibold text-[#E9EBF4]">Local folder</h2>
                <p className="text-[13px] text-[#9BA3C0] leading-relaxed">
                  Edit files on your computer. You choose which folder we can read.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => void handleOpenFolder()}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[13px] font-medium text-[#E9EBF4] transition"
                >
                  {browserSupportsDirectFS ? "Open folder" : "Open folder (fallback)"}
                </button>
              </div>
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

            <div className="p-5 rounded-[10px] bg-[#1F2435] border border-[#343B55] flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <h2 className="text-[15px] font-semibold text-[#E9EBF4]">Cloud project</h2>
                <p className="text-[13px] text-[#9BA3C0] leading-relaxed">
                  Autosaved, with versions. Open it from any device.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => void handleNewCloudProject()}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[13px] font-medium text-[#E9EBF4] transition"
                >
                  New project
                </button>
              </div>
            </div>

            <div className="p-5 rounded-[10px] bg-[#1F2435] border border-[#343B55] flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <h2 className="text-[15px] font-semibold text-[#E9EBF4]">Import a ZIP</h2>
                <p className="text-[13px] text-[#9BA3C0] leading-relaxed">
                  For browsers that can&apos;t open local folders directly.
                </p>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => zipInputRef.current?.click()}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[13px] font-medium text-[#E9EBF4] transition"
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

          {/* 3. Highlights: Top Features, SQL Lab & What's New */}
          <section className="space-y-3">
            <h2 className="text-[18px] font-semibold text-[#E9EBF4]">Platform highlights</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {HOME_HIGHLIGHTS.map((item) => (
                <div
                  key={item.id}
                  className="p-5 rounded-[10px] bg-[#1F2435] border border-[#343B55] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <span
                      className="inline-block px-2 py-0.5 rounded-[4px] bg-[#171B28] border border-[#343B55] text-[11px] font-semibold uppercase tracking-wide"
                      style={{ color: item.color }}
                    >
                      {item.badge}
                    </span>
                    <h3 className="text-[15px] font-semibold text-[#E9EBF4]">{item.title}</h3>
                    <p className="text-[13px] text-[#9BA3C0] leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void navigateWithSession(item.targetScreen)}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#F2B441] hover:underline self-start"
                  >
                    {item.cta} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Recent Projects + Continue SQL Practice */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-semibold text-[#E9EBF4]">Recent projects</h2>
                <button
                  type="button"
                  onClick={() => void navigateWithSession("editor")}
                  className="text-[12px] text-[#9BA3C0] hover:text-[#E9EBF4]"
                >
                  View all {user ? projects.length : SAMPLE_RECENT_PROJECTS.length}
                </button>
              </div>

              <div className="rounded-[10px] bg-[#1F2435] border border-[#343B55] divide-y divide-[#343B55] overflow-hidden">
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
                        className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#272D42] text-left transition"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className="w-[40px] h-[22px] rounded-[4px] font-mono text-[11px] font-semibold text-[#171B28] flex items-center justify-center shrink-0"
                            style={{ backgroundColor: getExtColor(langExt) }}
                          >
                            {langExt}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[14px] font-medium text-[#E9EBF4] truncate">
                              {p.name}
                            </div>
                            <div className="text-[12px] text-[#9BA3C0] font-mono truncate">
                              {p.description || `${p.default_language} workspace`}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-5 shrink-0">
                          <span className="px-2.5 py-0.5 rounded-[999px] border border-[#343B55] bg-[#171B28] text-[11px] text-[#9BA3C0]">
                            {storageLabel}
                          </span>
                          <span className="text-[12px] text-[#9BA3C0] w-16 text-right">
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
                      className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#272D42] text-left transition"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span
                          className="w-[40px] h-[22px] rounded-[4px] font-mono text-[11px] font-semibold text-[#171B28] flex items-center justify-center shrink-0"
                          style={{ backgroundColor: getExtColor(sp.ext) }}
                        >
                          {sp.ext}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[14px] font-medium text-[#E9EBF4] truncate">
                            {sp.name}
                          </div>
                          <div className="text-[12px] text-[#9BA3C0] font-mono truncate">
                            {sp.mainFile}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-5 shrink-0">
                        <span className="px-2.5 py-0.5 rounded-[999px] border border-[#343B55] bg-[#171B28] text-[11px] text-[#9BA3C0]">
                          {sp.storage}
                        </span>
                        <span className="text-[12px] text-[#9BA3C0] w-16 text-right">
                          {sp.lastEdited}
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Continue SQL practice */}
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-[18px] font-semibold text-[#E9EBF4]">Continue SQL practice</h2>
              <div className="p-4 rounded-[10px] bg-[#1F2435] border border-[#343B55] space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[14px] font-semibold text-[#E9EBF4]">
                      {SAMPLE_SQL_CONTINUE.title}
                    </div>
                    <div className="text-[12px] text-[#9BA3C0]">
                      {SAMPLE_SQL_CONTINUE.engine}, {SAMPLE_SQL_CONTINUE.dataset}
                    </div>
                  </div>
                  <span className="text-[12px] font-medium text-[#F2B441]">
                    {SAMPLE_SQL_CONTINUE.difficulty}
                  </span>
                </div>

                <pre className="p-3 rounded-[6px] bg-[#171B28] border border-[#343B55] font-mono text-[12px] text-[#E9EBF4] leading-relaxed overflow-x-auto">
                  {SAMPLE_SQL_CONTINUE.query}
                </pre>

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[12px] text-[#9BA3C0]">
                    {challenges.length > 0
                      ? `${challenges.filter((c) => c.solved_by_user).length} of ${challenges.length} solved`
                      : `${SAMPLE_SQL_CONTINUE.attemptsCount} attempts so far`}
                  </span>
                  <button
                    type="button"
                    onClick={() => void resumeSqlChallenge()}
                    className="px-3.5 py-1.5 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[13px] font-medium text-[#E9EBF4] transition"
                  >
                    Resume challenge
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 5. Trust Signs: Developer & Learner Reviews */}
          <section className="space-y-3 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[18px] font-semibold text-[#E9EBF4]">
                Trusted by students, mentors &amp; engineers
              </h2>
              <span className="text-[12px] text-[#9BA3C0]">
                4.9 / 5 average across classroom &amp; interview prep teams
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {HOME_REVIEWS.map((rev) => (
                <div
                  key={rev.id}
                  className="p-5 rounded-[10px] bg-[#1F2435] border border-[#343B55] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1 text-[#F2B441]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    <p className="text-[13px] text-[#E9EBF4] leading-relaxed">
                      &ldquo;{rev.quote}&rdquo;
                    </p>
                  </div>
                  <div className="pt-2 border-t border-[#343B55]">
                    <div className="text-[13px] font-semibold text-[#E9EBF4]">{rev.name}</div>
                    <div className="text-[11px] text-[#9BA3C0]">{rev.role}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
