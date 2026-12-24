"use client";

import React, { useRef, useState } from "react";
import { SharedNav } from "@/components/SharedNav";
import { detectLanguageClient } from "@/lib/languageRegistry";
import {
  getExtColor,
  QUICK_FILENAME_CHIPS,
  SAMPLE_SQL_CONTINUE,
} from "@/lib/mockData";
import { importWorkspaceFromZip, supportsFileSystemAccess } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

interface HomeScreenProps {
  onOpenNewProject: () => void;
}

export function HomeScreen({ onOpenNewProject }: HomeScreenProps) {
  const {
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

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmed) return;
    setCreating(true);
    try {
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
    await loadProject(id);
    setActiveScreen("editor");
  };

  const resumeSqlChallenge = async () => {
    const target =
      challenges.find((c) => c.id === SAMPLE_SQL_CONTINUE.challengeId) || challenges[0];
    if (target) {
      await selectChallenge(target);
      setActiveScreen("sql");
    } else {
      setActiveScreen("sql");
    }
  };

  const browserSupportsDirectFS = supportsFileSystemAccess();

  return (
    <div className="h-screen w-screen flex flex-col bg-[#171B28] text-[#E9EBF4] overflow-hidden">
      <SharedNav />

      <main className="flex-1 overflow-y-auto px-5 py-10">
        <div className="max-w-[1200px] mx-auto space-y-10">
          {/* 1. Headline + 760px Filename Box */}
          <section className="flex flex-col items-center text-center space-y-3">
            <h1 className="text-[32px] md:text-[42px] font-semibold tracking-tight text-[#E9EBF4] leading-tight">
              Name a file and start coding
            </h1>
            <p className="text-[14px] text-[#9BA3C0]">
              The extension picks the language and runtime. Nothing to install.
            </p>

            <form
              onSubmit={handleCreateFile}
              className="w-full max-w-[760px] mt-4 rounded-[12px] bg-[#1F2435] border border-[#F2B441] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-3"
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
                  {creating ? "Creating..." : "Create file"}
                </button>
              </div>
            </form>

            {/* Quick Filename Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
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
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleOpenFolder()}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[13px] font-medium text-[#E9EBF4] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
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
                    void openLocalFolderFromInput(fl).then(() => setActiveScreen("editor"));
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
                  onClick={onOpenNewProject}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[13px] font-medium text-[#E9EBF4] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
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
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[13px] font-medium text-[#E9EBF4] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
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

          {/* 3. Recent Projects + Continue SQL Practice */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Recent projects (7 cols) */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-semibold text-[#E9EBF4]">Recent projects</h2>
                <button
                  type="button"
                  onClick={() => setActiveScreen("editor")}
                  className="text-[12px] text-[#9BA3C0] hover:text-[#E9EBF4]"
                >
                  View all {projects.length}
                </button>
              </div>

              <div className="rounded-[10px] bg-[#1F2435] border border-[#343B55] divide-y divide-[#343B55] overflow-hidden">
                {projects.length === 0 ? (
                  <div className="p-6 text-center text-[13px] text-[#9BA3C0]">
                    No projects yet. Create a file above or start a new cloud project.
                  </div>
                ) : (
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
                        className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-[#272D42] text-left transition focus-visible:outline-none focus-visible:bg-[#272D42]"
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
                )}
              </div>
            </div>

            {/* Continue SQL practice (5 cols) */}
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
                    {SAMPLE_SQL_CONTINUE.attemptsCount} attempts so far
                  </span>
                  <button
                    type="button"
                    onClick={() => void resumeSqlChallenge()}
                    className="px-3.5 py-1.5 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[13px] font-medium text-[#E9EBF4] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
                  >
                    Resume challenge
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
