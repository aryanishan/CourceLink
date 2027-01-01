"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Flame,
  FolderGit2,
  Lightbulb,
  Pencil,
  Play,
  Terminal,
  X,
  XCircle,
} from "lucide-react";
import { AppSidebar } from "@/components/AppSidebar";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { ScrollProgressBar } from "@/components/ScrollProgressBar";
import { editorBridge } from "@/lib/editorBridge";
import { diagnoseExecutionError } from "@/lib/errorDiagnostics";
import {
  buildSampleHeatmap,
  getExtColor,
  SAMPLE_PROFILE_STATS,
} from "@/lib/mockData";
import { useIdeStore } from "@/store/useIdeStore";

const HEATMAP_LEVELS = ["#181c24", "#423115", "#78571e", "#b58328", "#F2B441"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface ProfileScreenProps {
  onOpenAuthModal?: (mode: "login" | "register") => void;
}

export function ProfileScreen({ onOpenAuthModal }: ProfileScreenProps) {
  const {
    user,
    profileStats,
    updateProfileName,
    setActiveScreen,
    projects,
    loadProject,
    localFolderName,
    files,
    selectFile,
    createFile,
    updateFileContent,
  } = useIdeStore();

  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(user?.name || "");
  const [savingName, setSavingName] = useState(false);
  const [useSamplePreview, setUseSamplePreview] = useState(false);
  const [activityFilter, setActivityFilter] = useState<"all" | "passed" | "failed">("all");
  const [hoveredDay, setHoveredDay] = useState<{ date: string; count: number } | null>(null);
  const [inspectedRun, setInspectedRun] = useState<
    (typeof effectiveStats.recent_activity)[number] | null
  >(null);
  const [solutionTabOpen, setSolutionTabOpen] = useState(true);
  const [copiedRunCode, setCopiedRunCode] = useState(false);
  const profileScrollRef = useRef<HTMLElement>(null);

  const isBrandNewUser =
    !useSamplePreview &&
    profileStats &&
    profileStats.total_runs === 0 &&
    profileStats.challenges_solved === 0;

  const effectiveStats = useMemo(() => {
    if (useSamplePreview) {
      return {
        ...SAMPLE_PROFILE_STATS,
        heatmap: buildSampleHeatmap(),
        recent_activity: SAMPLE_PROFILE_STATS.recent_activity.map((r) => ({
          ...r,
          created_at: r.dateLabel,
        })),
      };
    }
    if (profileStats) {
      return profileStats;
    }
    return {
      total_runs: 0,
      code_runs: 0,
      sql_queries: 0,
      challenges_solved: 0,
      total_challenges: 6,
      projects_count: projects.length,
      day_streak: 0,
      active_days: 0,
      heatmap: buildSampleHeatmap().map((d) => ({ ...d, count: 0 })),
      languages: [],
      topic_progress: SAMPLE_PROFILE_STATS.topic_progress.map((t) => ({ ...t, solved: 0 })),
      recent_activity: [],
    };
  }, [profileStats, projects.length, useSamplePreview]);

  const heatmapWeeks = useMemo(() => {
    const cells = effectiveStats.heatmap;
    const weeks: { date: string; count: number }[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
  }, [effectiveStats.heatmap]);

  const totalLangRuns = Math.max(
    1,
    effectiveStats.languages.reduce((acc, l) => acc + l.runs, 0)
  );
  const totalTopicSolved = effectiveStats.topic_progress.reduce((a, t) => a + t.solved, 0);
  const totalTopicCount = effectiveStats.topic_progress.reduce((a, t) => a + t.total, 0);
  const sqlMasteryPct =
    totalTopicCount > 0 ? Math.round((totalTopicSolved / totalTopicCount) * 100) : 0;

  const filteredActivity = useMemo(() => {
    if (activityFilter === "passed") return effectiveStats.recent_activity.filter((a) => a.ok);
    if (activityFilter === "failed") return effectiveStats.recent_activity.filter((a) => !a.ok);
    return effectiveStats.recent_activity;
  }, [activityFilter, effectiveStats.recent_activity]);

  const initials = (user?.name || "DD")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const usernameHandle = `@${(user?.email || "developer").split("@")[0]}`;
  const joinLabel = user?.created_at
    ? new Date(user.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : "December 2026";

  const handleExportData = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      user,
      stats: effectiveStats,
      projects,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "courcelink-profile-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    setSavingName(true);
    try {
      await updateProfileName(nameDraft.trim());
      setEditing(false);
    } finally {
      setSavingName(false);
    }
  };

  const levelColor = (count: number) => {
    if (count <= 0) return HEATMAP_LEVELS[0];
    if (count === 1) return HEATMAP_LEVELS[1];
    if (count <= 3) return HEATMAP_LEVELS[2];
    if (count <= 5) return HEATMAP_LEVELS[3];
    return HEATMAP_LEVELS[4];
  };

  const successCount = effectiveStats.recent_activity.filter((a) => a.ok).length;
  const successRate =
    effectiveStats.recent_activity.length > 0
      ? Math.round((successCount / effectiveStats.recent_activity.length) * 100)
      : 100;

  return (
    <div className="h-screen w-screen flex bg-[#0a0c10] text-[#f0f2f5] overflow-hidden">
      <AppSidebar onOpenAuthModal={onOpenAuthModal} />

      <div className="flex-1 flex flex-col min-w-0 min-h-0 pt-[52px] md:pt-0">
        <ScrollProgressBar containerRef={profileScrollRef} />

        <main ref={profileScrollRef} className="flex-1 overflow-y-auto px-5 md:px-10 py-8">
        <div className="max-w-[1160px] mx-auto space-y-6">
          {/* 1. Executive Developer Hero Card */}
          <section className="rounded-[12px] bg-[#11141a] border border-[#232834] overflow-hidden">
            {/* Subtle top accent rule matching CourceLink Black & Amber */}
            <div className="h-[3px] w-full bg-[#F2B441]" />

            <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-start sm:items-center gap-5">
                {/* Avatar with Amber Ring */}
                <div className="relative shrink-0">
                  <div className="w-[74px] h-[74px] rounded-full bg-[#181c24] border-2 border-[#F2B441] text-[#F2B441] text-[24px] font-bold flex items-center justify-center tracking-tight">
                    {initials}
                  </div>
                  <span
                    className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-[#72D690] border-2 border-[#11141a]"
                    title="Active Workspace Session"
                  />
                </div>

                {/* Identity Details */}
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-[26px] font-semibold text-[#f0f2f5] tracking-tight leading-none">
                      {user?.name || "Developer"}
                    </h1>
                    <span className="px-2 py-0.5 rounded-[4px] bg-[#F2B441]/15 border border-[#F2B441]/40 text-[#F2B441] font-mono text-[10.5px] font-semibold uppercase tracking-wider">
                      {user?.role === "admin" ? "Pro Workspace" : "CourceLink Member"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[#8b949e]">
                    <span className="font-mono text-[#c9d1d9]">{usernameHandle}</span>
                    {user?.email && <span className="truncate">{user.email}</span>}
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#8b949e]" />
                      Joined {joinLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Cluster */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setUseSamplePreview((v) => !v)}
                  className="px-3 py-1.5 rounded-[6px] bg-[#0a0c10] hover:bg-[#181c24] border border-[#232834] text-[12px] text-[#8b949e] hover:text-[#f0f2f5] transition"
                >
                  {useSamplePreview ? "Live Stats" : "Sample Preview"}
                </button>
                <button
                  type="button"
                  onClick={handleExportData}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[12.5px] font-medium text-[#f0f2f5] inline-flex items-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5 text-[#8b949e]" />
                  Export Data
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(user?.name || "");
                    setEditing((v) => !v);
                  }}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[12.5px] font-medium text-[#f0f2f5] inline-flex items-center gap-1.5 transition"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#8b949e]" />
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => setActiveScreen("editor")}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Open IDE
                </button>
              </div>
            </div>

            {editing && (
              <form
                onSubmit={handleSaveName}
                className="px-6 py-3.5 border-t border-[#232834] bg-[#0a0c10]/60 flex flex-wrap items-center gap-3"
              >
                <label className="text-[12.5px] font-medium text-[#8b949e]">Display name</label>
                <input
                  type="text"
                  autoFocus
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Enter your display name..."
                  className="w-64 px-3 py-1.5 rounded-[6px] bg-[#0a0c10] border border-[#232834] text-[13px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
                />
                <button
                  type="submit"
                  disabled={savingName}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] text-[12.5px] font-semibold"
                >
                  {savingName ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-3 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#232834] text-[#8b949e] text-[12.5px]"
                >
                  Cancel
                </button>
              </form>
            )}
          </section>

          {/* Empty state CTA for brand new users */}
          {isBrandNewUser && (
            <div className="p-4 rounded-[10px] bg-[#11141a] border border-[#F2B441]/40 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[13px] text-[#c9d1d9]">
                No runs recorded yet. Execute your first program or SQL query to light up your activity heatmap.
              </div>
              <button
                type="button"
                onClick={() => setActiveScreen("editor")}
                className="px-4 py-1.5 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] text-[12.5px] font-semibold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Run your first file
              </button>
            </div>
          )}

          {/* 2. Four Professional KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              icon={<Terminal className="w-4 h-4 text-[#6FA8FF]" />}
              label="Total Executions"
              value={effectiveStats.total_runs}
              sub={`${effectiveStats.code_runs} code • ${effectiveStats.sql_queries} SQL`}
            />
            <KpiCard
              icon={<Award className="w-4 h-4 text-[#4FD1B8]" />}
              label="SQL Challenges"
              value={`${effectiveStats.challenges_solved}/${totalTopicCount || 6}`}
              sub={`${sqlMasteryPct}% curriculum completed`}
            />
            <KpiCard
              icon={<FolderGit2 className="w-4 h-4 text-[#B79CFF]" />}
              label="Workspaces"
              value={effectiveStats.projects_count}
              sub={`${successRate}% recent run pass rate`}
            />
            <KpiCard
              icon={<Flame className="w-4 h-4 text-[#F2B441]" />}
              label="Active Streak"
              value={`${effectiveStats.day_streak}d`}
              sub={`${effectiveStats.active_days} active days this year`}
              highlight
            />
          </section>

          {/* 3. Contribution & Execution Heatmap */}
          <section className="p-5 rounded-[12px] bg-[#11141a] border border-[#232834] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#F2B441]" />
                <h2 className="text-[15px] font-semibold text-[#f0f2f5]">
                  Execution Activity
                </h2>
                <span className="text-[12px] text-[#8b949e]">
                  • {effectiveStats.total_runs} runs across {effectiveStats.active_days} active days
                </span>
              </div>

              <div className="text-[11.5px] font-mono text-[#8b949e]">
                {hoveredDay
                  ? `${hoveredDay.date}: ${hoveredDay.count} run${hoveredDay.count === 1 ? "" : "s"}`
                  : "Hover any cell for daily breakdown"}
              </div>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="min-w-[780px] flex gap-2">
                {/* Weekday Legend */}
                <div className="pt-5 flex flex-col justify-between text-[10px] font-mono text-[#8b949e] pr-1 pb-1 shrink-0">
                  <span>Mon</span>
                  <span>Wed</span>
                  <span>Fri</span>
                </div>

                <div className="flex-1 space-y-1.5">
                  <div className="flex justify-between text-[11px] font-mono text-[#8b949e] px-0.5">
                    {MONTHS.map((m) => (
                      <span key={m}>{m}</span>
                    ))}
                  </div>
                  <div className="flex gap-[3px]">
                    {heatmapWeeks.map((week, wIdx) => (
                      <div key={wIdx} className="flex flex-col gap-[3px] flex-1">
                        {week.map((day) => (
                          <div
                            key={day.date}
                            onMouseEnter={() => setHoveredDay(day)}
                            onMouseLeave={() => setHoveredDay(null)}
                            title={`${day.date}: ${day.count} run${day.count === 1 ? "" : "s"}`}
                            className="w-full h-[11px] rounded-[2.5px] border border-transparent hover:border-[#f0f2f5]/50 transition"
                            style={{ backgroundColor: levelColor(day.count) }}
                          />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-1.5 text-[11px] font-mono text-[#8b949e]">
              <span>Less</span>
              {HEATMAP_LEVELS.map((c) => (
                <span key={c} className="w-[10px] h-[10px] rounded-[2px]" style={{ backgroundColor: c }} />
              ))}
              <span>More</span>
            </div>
          </section>

          {/* 4 & 5. Languages + SQL Mastery */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Languages Used */}
            <div className="p-5 rounded-[12px] bg-[#11141a] border border-[#232834] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[#f0f2f5]">Language Distribution</h2>
                <span className="font-mono text-[11.5px] text-[#8b949e]">
                  {effectiveStats.languages.length} runtime{effectiveStats.languages.length === 1 ? "" : "s"}
                </span>
              </div>

              <div className="h-[8px] rounded-full bg-[#181c24] overflow-hidden flex gap-[2px]">
                {effectiveStats.languages.map((lang) => (
                  <div
                    key={lang.ext + lang.label}
                    style={{
                      width: `${(lang.runs / totalLangRuns) * 100}%`,
                      backgroundColor: getExtColor(lang.ext),
                    }}
                    title={`${lang.label}: ${lang.runs} runs`}
                  />
                ))}
              </div>

              {effectiveStats.languages.length === 0 ? (
                <div className="text-[13px] text-[#8b949e] py-6 text-center">
                  Run code or SQL queries to populate your language breakdown.
                </div>
              ) : (
                <div className="space-y-2.5 pt-1">
                  {effectiveStats.languages.map((lang) => {
                    const pct = Math.round((lang.runs / totalLangRuns) * 100);
                    return (
                      <div key={lang.ext + lang.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[13px]">
                          <div className="flex items-center gap-2.5">
                            <FileTypeIcon filename={`sample${lang.ext}`} />
                            <span className="text-[#f0f2f5] font-medium">{lang.label}</span>
                            <span className="font-mono text-[11px] text-[#8b949e]">{lang.ext}</span>
                          </div>
                          <div className="flex items-center gap-3 font-mono text-[12px]">
                            <span className="text-[#8b949e]">{lang.runs} runs</span>
                            <span className="text-[#f0f2f5] w-9 text-right">{pct}%</span>
                          </div>
                        </div>
                        <div className="h-[4px] rounded-full bg-[#181c24] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: getExtColor(lang.ext),
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* SQL Mastery */}
            <div className="p-5 rounded-[12px] bg-[#11141a] border border-[#232834] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[#f0f2f5]">SQL Progress by Topic</h2>
                <button
                  type="button"
                  onClick={() => setActiveScreen("practice")}
                  className="text-[12px] font-medium text-[#F2B441] hover:underline inline-flex items-center gap-1"
                >
                  Open Practice <ExternalLink className="w-3 h-3" />
                </button>
              </div>

              <div className="space-y-3">
                {effectiveStats.topic_progress.map((tp) => {
                  const pct = tp.total > 0 ? Math.round((tp.solved / tp.total) * 100) : 0;
                  const done = tp.total > 0 && tp.solved >= tp.total;
                  return (
                    <div key={tp.topic} className="space-y-1">
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="text-[#f0f2f5] flex items-center gap-2 truncate">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              done ? "bg-[#72D690]" : "bg-[#232834]"
                            }`}
                          />
                          <span className="truncate">{tp.topic}</span>
                        </span>
                        <span className="font-mono text-[11.5px] text-[#8b949e] shrink-0">
                          {tp.solved} / {tp.total}
                        </span>
                      </div>
                      <div className="h-[5px] rounded-full bg-[#181c24] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#4FD1B8] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 6. Recent Activity & Workspaces Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Executions (2 columns) */}
            <div className="lg:col-span-2 p-5 rounded-[12px] bg-[#11141a] border border-[#232834] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold text-[#f0f2f5]">Recent Executions</h2>
                <div className="flex items-center gap-1 bg-[#0a0c10] p-0.5 rounded-[6px] border border-[#232834]">
                  {(["all", "passed", "failed"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setActivityFilter(f)}
                      className={`px-2.5 py-0.5 rounded-[4px] text-[11px] capitalize font-medium transition ${
                        activityFilter === f
                          ? "bg-[#F2B441] text-[#0a0c10]"
                          : "text-[#8b949e] hover:text-[#f0f2f5]"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {filteredActivity.length === 0 ? (
                <div className="text-[13px] text-[#8b949e] py-6 text-center">
                  No matching runs in this view.
                </div>
              ) : (
                <div className="divide-y divide-[#232834]">
                  {filteredActivity.map((act) => {
                    const rowTarget = act.target_path || act.title.replace(/^Ran\s+/, "");
                    const rowProject =
                      act.project_name && act.project_name !== "Local Workspace"
                        ? act.project_name
                        : localFolderName || act.project_name || "Workspace";
                    const rowFullPath = act.target_path
                      ? `${rowProject}/${rowTarget}`
                      : act.title;
                    const rowDiag = diagnoseExecutionError(
                      act.stderr || "",
                      act.stdout || "",
                      rowTarget,
                      act.source_code || ""
                    );
                    const rowOk = act.ok && !rowDiag.hasError;

                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => {
                          setCopiedRunCode(false);
                          setSolutionTabOpen(true);
                          setInspectedRun(act);
                        }}
                        title="Click to inspect full path, executed code, error solution & terminal output"
                        className="w-full py-2.5 flex items-center justify-between gap-3 text-left text-[13px] hover:bg-[#181c24]/60 px-2 rounded-[6px] transition group cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileTypeIcon filename={`file${act.ext}`} />
                          <div className="min-w-0">
                            <div className="font-mono text-[12.5px] text-[#f0f2f5] group-hover:text-[#F2B441] truncate transition-colors">
                              {rowFullPath}
                            </div>
                            {rowDiag.hasError && (
                              <div className="text-[11px] font-mono text-[#FF7A8A] truncate mt-0.5">
                                {rowDiag.errorLine ? `Line ${rowDiag.errorLine}: ` : ""}
                                {rowDiag.errorType}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[11px] font-mono text-[#8b949e] group-hover:text-[#F2B441] group-hover:border-[#F2B441]/50 transition">
                            <Eye className="w-3 h-3" />
                            View Code
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono ${
                              rowOk
                                ? "bg-[#72D690]/10 text-[#72D690]"
                                : "bg-[#FF7A8A]/10 text-[#FF7A8A]"
                            }`}
                          >
                            {rowOk ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <XCircle className="w-3 h-3" />
                            )}
                            {rowOk ? act.outcome : rowDiag.errorType || act.outcome}
                          </span>
                          <span className="text-[11.5px] font-mono text-[#8b949e] w-14 text-right">
                            {act.created_at.includes("T")
                              ? new Date(act.created_at).toLocaleDateString("en-GB", {
                                  day: "2-digit",
                                  month: "short",
                                })
                              : act.created_at}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Active Projects Card (1 column) */}
            <div className="p-5 rounded-[12px] bg-[#11141a] border border-[#232834] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-semibold text-[#f0f2f5]">Projects</h2>
                <span className="font-mono text-[11.5px] text-[#8b949e]">
                  {projects.length} total
                </span>
              </div>

              {projects.length === 0 ? (
                <div className="py-6 text-center space-y-2.5">
                  <p className="text-[12.5px] text-[#8b949e]">No cloud projects saved yet.</p>
                  <button
                    type="button"
                    onClick={() => setActiveScreen("editor")}
                    className="px-3 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[12px] text-[#f0f2f5]"
                  >
                    Launch Workspace
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {projects.slice(0, 6).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        void loadProject(p.id).then(() => setActiveScreen("editor"));
                      }}
                      className="w-full p-2.5 rounded-[8px] bg-[#0a0c10] hover:bg-[#181c24] border border-[#232834] text-left flex items-center justify-between gap-2 transition"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-[#f0f2f5] truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] font-mono text-[#8b949e] mt-0.5">
                          {p.workspace_type} • {p.default_language || "multi"}
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#8b949e] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
      </div>

      {/* Execution History Inspector: 1) Code Block + Error Line -> 2) Solution Tab -> 3) Terminal Output */}
      {inspectedRun && (() => {
        const targetPath = inspectedRun.target_path || inspectedRun.title.replace(/^Ran\s+/, "");
        const projFolder =
          inspectedRun.project_name && inspectedRun.project_name !== "Local Workspace"
            ? inspectedRun.project_name
            : localFolderName || inspectedRun.project_name || "Workspace";
        const fullPathWithFile = `${projFolder}/${targetPath}`;
        const workspaceMatch = files.find(
          (f) => f.path === targetPath || f.path.endsWith(`/${targetPath}`)
        );
        const resolvedCode = inspectedRun.source_code || workspaceMatch?.content || "";
        const codeLines = resolvedCode ? resolvedCode.replace(/\r\n/g, "\n").split("\n") : [];
        const diag = diagnoseExecutionError(
          inspectedRun.stderr || "",
          inspectedRun.stdout || "",
          targetPath,
          resolvedCode
        );
        const effectiveOk = inspectedRun.ok && !diag.hasError;
        const durationSec =
          typeof inspectedRun.duration_ms === "number"
            ? (inspectedRun.duration_ms / 1000).toFixed(2)
            : "0.00";
        const terminalRunCmd =
          inspectedRun.ext === ".cpp"
            ? `g++ -std=c++20 -O0 "${targetPath}" -o app_out.exe; .\\app_out.exe`
            : inspectedRun.ext === ".c"
            ? `gcc -std=c17 -O0 "${targetPath}" -o app_out.exe; .\\app_out.exe`
            : inspectedRun.ext === ".py"
            ? `python -I "${targetPath}"`
            : inspectedRun.ext === ".java"
            ? `javac "${targetPath}"; java ${targetPath.split("/").pop()?.replace(/\.java$/i, "")}`
            : `run "${targetPath}"`;

        return (
          <div
            onClick={() => setInspectedRun(null)}
            className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-[12px] bg-[#11141a] border border-[#232834] shadow-2xl overflow-hidden"
            >
              {/* Modal Header with Full Path + Filename */}
              <div className="px-5 py-3.5 bg-[#181c24] border-b border-[#232834] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <FileTypeIcon filename={`file${inspectedRun.ext}`} className="w-5 h-5" />
                  <div className="min-w-0">
                    <div className="text-[14px] font-mono font-semibold text-[#f0f2f5] truncate">
                      {fullPathWithFile}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#8b949e] mt-0.5">
                      <span
                        className={`inline-flex items-center gap-1 font-mono ${
                          effectiveOk ? "text-[#72D690]" : "text-[#FF7A8A]"
                        }`}
                      >
                        {effectiveOk ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        {effectiveOk ? inspectedRun.outcome : diag.errorType || inspectedRun.outcome}
                      </span>
                      {diag.hasError && diag.errorLine && (
                        <span className="px-1.5 py-0.5 rounded bg-[#FF7A8A]/15 text-[#FF7A8A] font-mono text-[10.5px]">
                          Error on Line {diag.errorLine}
                        </span>
                      )}
                      {inspectedRun.runtime_id && <span>• {inspectedRun.runtime_id}</span>}
                      {inspectedRun.exit_code !== undefined && (
                        <span>• exit={inspectedRun.exit_code}</span>
                      )}
                      <span>
                        •{" "}
                        {inspectedRun.created_at.includes("T")
                          ? new Date(inspectedRun.created_at).toLocaleString()
                          : inspectedRun.created_at}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {resolvedCode && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(resolvedCode);
                        setCopiedRunCode(true);
                        setTimeout(() => setCopiedRunCode(false), 1800);
                      }}
                      className="px-2.5 py-1.5 rounded-[6px] bg-[#0a0c10] hover:bg-[#232834] border border-[#232834] text-[12px] text-[#f0f2f5] inline-flex items-center gap-1.5"
                    >
                      {copiedRunCode ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#72D690]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Code
                        </>
                      )}
                    </button>
                  )}

                  {(workspaceMatch || resolvedCode) && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (workspaceMatch) {
                          selectFile(workspaceMatch.path);
                        } else if (resolvedCode) {
                          const snapshotName = targetPath.split("/").pop() || `history${inspectedRun.ext}`;
                          await createFile(snapshotName);
                          updateFileContent(snapshotName, resolvedCode);
                        }
                        setInspectedRun(null);
                        setActiveScreen("editor");
                        if (diag.errorLine) {
                          setTimeout(() => editorBridge.revealLine(diag.errorLine!, diag.errorColumn || 1), 120);
                        }
                      }}
                      className="px-3 py-1.5 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] text-[12px] font-semibold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {diag.errorLine ? `Fix Line ${diag.errorLine} in Editor` : "Open in Editor"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setInspectedRun(null)}
                    className="p-1.5 rounded-[6px] hover:bg-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
                    aria-label="Close execution inspector"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body: 1) Code Block -> 2) Solution Tab -> 3) Terminal Output Block */}
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4 bg-[#0a0c10]">
                {/* BLOCK 1: Executed Code (with Error Line highlighted) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11.5px] font-semibold uppercase tracking-wider text-[#8b949e]">
                    <span className="inline-flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5 text-[#F2B441]" />
                      1. Code — <span className="normal-case font-mono text-[#f0f2f5]">{fullPathWithFile}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      {diag.hasError && diag.errorLine && (
                        <span className="normal-case font-mono text-[11px] text-[#FF7A8A]">
                          Error at Line {diag.errorLine}
                        </span>
                      )}
                      {codeLines.length > 0 && (
                        <span className="font-mono text-[11px]">{codeLines.length} lines</span>
                      )}
                    </div>
                  </div>

                  {resolvedCode ? (
                    <div className="rounded-[8px] border border-[#232834] bg-[#11141a] overflow-x-auto max-h-[260px] overflow-y-auto">
                      <table className="w-full border-collapse font-mono text-[12.5px] leading-[20px]">
                        <tbody>
                          {codeLines.map((ln, idx) => {
                            const lineNum = idx + 1;
                            const isErrLine = diag.hasError && diag.errorLine === lineNum;
                            return (
                              <tr
                                key={idx}
                                className={
                                  isErrLine
                                    ? "bg-[#FF7A8A]/15 border-l-2 border-[#FF7A8A]"
                                    : "hover:bg-[#181c24]/70"
                                }
                              >
                                <td
                                  className={`select-none text-right pr-3 pl-3 py-0.5 w-10 border-r border-[#232834] align-top ${
                                    isErrLine ? "text-[#FF7A8A] font-bold" : "text-[#8b949e]/60"
                                  }`}
                                >
                                  {lineNum}
                                </td>
                                <td className="pl-3 pr-4 py-0.5 text-[#fdfaf2] whitespace-pre flex items-center justify-between gap-4">
                                  <span>{ln || " "}</span>
                                  {isErrLine && (
                                    <span className="px-1.5 py-0.5 rounded bg-[#FF7A8A]/20 text-[#FF7A8A] text-[10.5px] shrink-0">
                                      ← {diag.errorType}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-[8px] border border-[#232834] bg-[#11141a] text-[12.5px] text-[#8b949e] flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Source code snapshot was not stored for this older run.
                        {diag.hasError && diag.errorLine
                          ? ` Error occurred on Line ${diag.errorLine} of ${fullPathWithFile}.`
                          : " New runs save full executed source code automatically."}
                      </span>
                    </div>
                  )}
                </div>

                {/* BLOCK 2: Solution Tab (when an error occurred) */}
                {diag.hasError && (
                  <div className="rounded-[8px] border border-[#F2B441]/40 bg-[#11141a] overflow-hidden">
                    <div className="px-3.5 py-2 bg-[#181c24] border-b border-[#232834] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSolutionTabOpen((v) => !v)}
                        className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#F2B441]"
                      >
                        <Lightbulb className="w-3.5 h-3.5" />
                        <span>2. Solution Tab — {diag.errorType}</span>
                        {diag.errorLine && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FF7A8A]/15 text-[#FF7A8A] font-mono text-[10.5px]">
                            Line {diag.errorLine}
                            {diag.errorColumn ? `:${diag.errorColumn}` : ""}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSolutionTabOpen((v) => !v)}
                        className="text-[11px] font-mono text-[#8b949e] hover:text-[#f0f2f5]"
                      >
                        {solutionTabOpen ? "Hide Solution" : "Show Solution"}
                      </button>
                    </div>

                    {solutionTabOpen && (
                      <div className="p-4 space-y-2.5 text-[12.5px]">
                        <div className="flex items-start gap-2 text-[#FF7A8A] font-mono text-[12px]">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{diag.message}</span>
                        </div>
                        <p className="text-[#e9ebf4] leading-relaxed">{diag.explanation}</p>
                        <ul className="space-y-1 text-[#9BA3C0] list-disc pl-5">
                          {diag.solutionSteps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ul>
                        {diag.fixSnippet && (
                          <div className="pt-1">
                            <div className="text-[11px] font-mono uppercase tracking-wider text-[#72D690] mb-1">
                              Suggested Fix
                            </div>
                            <pre className="p-2.5 rounded-[6px] bg-[#0a0c10] border border-[#72D690]/30 font-mono text-[12px] text-[#72D690] overflow-x-auto">
                              {diag.fixSnippet}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* BLOCK 3: Terminal Output Block */}
                <div className="space-y-1.5">
                  <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#8b949e] inline-flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-[#72D690]" />
                    {diag.hasError ? "3. Terminal Output" : "2. Terminal Output"}
                  </div>

                  <div className="rounded-[8px] border border-[#232834] bg-[#080a0e] p-3.5 font-mono text-[12.5px] leading-[19px] max-h-[240px] overflow-y-auto space-y-1.5">
                    <div className="text-[#a3a8b3]">
                      <span className="text-[#4EC9B0] mr-1.5">●</span>
                      <span>PS CourceLink\{projFolder}&gt; </span>
                      <span className="text-[#f0f2f5]">{terminalRunCmd}</span>
                    </div>

                    {inspectedRun.stdout && (
                      <pre className="m-0 text-[#d4d4d4] whitespace-pre-wrap break-words">
                        {inspectedRun.stdout}
                      </pre>
                    )}

                    {inspectedRun.stderr && (
                      <pre className="m-0 text-[#FF7A8A] whitespace-pre-wrap break-words">
                        {inspectedRun.stderr}
                      </pre>
                    )}

                    {!inspectedRun.stdout && !inspectedRun.stderr && (
                      <div className="text-[#8b949e]">(no terminal output)</div>
                    )}

                    <div className={effectiveOk ? "text-[#72D690]" : "text-[#FF7A8A]"}>
                      {effectiveOk
                        ? `[Done] exited with code=${inspectedRun.exit_code ?? 0} in ${durationSec}s`
                        : `[Failed] ${diag.errorLine ? `line ${diag.errorLine} • ` : ""}exited with code=${inspectedRun.exit_code ?? 1} in ${durationSec}s`}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  highlight = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub: string;
  highlight?: boolean;
}) {
  return (
    <div className="p-4 rounded-[12px] bg-[#11141a] border border-[#232834] space-y-2">
      <div className="flex items-center justify-between text-[12px] font-medium text-[#8b949e]">
        <span>{label}</span>
        {icon}
      </div>
      <div
        className={`font-mono text-[26px] font-semibold leading-none ${
          highlight ? "text-[#F2B441]" : "text-[#f0f2f5]"
        }`}
      >
        {value}
      </div>
      <div className="text-[11.5px] text-[#8b949e] truncate">{sub}</div>
    </div>
  );
}
