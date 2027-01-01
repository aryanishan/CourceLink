"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Activity,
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
  Pencil,
  Play,
  Terminal,
  X,
  XCircle,
} from "lucide-react";
import { AppSidebar } from "@/components/AppSidebar";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { ScrollProgressBar } from "@/components/ScrollProgressBar";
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
                  {filteredActivity.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        setCopiedRunCode(false);
                        setInspectedRun(act);
                      }}
                      title="Click to inspect executed code & output"
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left text-[13px] hover:bg-[#181c24]/60 px-2 rounded-[6px] transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileTypeIcon filename={`file${act.ext}`} />
                        <span className="font-mono text-[12.5px] text-[#f0f2f5] group-hover:text-[#F2B441] truncate transition-colors">
                          {act.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] bg-[#0a0c10] border border-[#232834] text-[11px] font-mono text-[#8b949e] group-hover:text-[#F2B441] group-hover:border-[#F2B441]/50 transition">
                          <Eye className="w-3 h-3" />
                          View Code
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono ${
                            act.ok
                              ? "bg-[#72D690]/10 text-[#72D690]"
                              : "bg-[#FF7A8A]/10 text-[#FF7A8A]"
                          }`}
                        >
                          {act.ok ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {act.outcome}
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
                  ))}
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

      {/* Execution History Code & Output Inspector Modal */}
      {inspectedRun && (() => {
        const targetPath = inspectedRun.target_path || inspectedRun.title.replace(/^Ran\s+/, "");
        const workspaceMatch = files.find((f) => f.path === targetPath);
        const resolvedCode = inspectedRun.source_code || workspaceMatch?.content || "";
        const codeLines = resolvedCode ? resolvedCode.replace(/\r\n/g, "\n").split("\n") : [];

        return (
          <div
            onClick={() => setInspectedRun(null)}
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-[12px] bg-[#11141a] border border-[#232834] shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-5 py-3.5 bg-[#181c24] border-b border-[#232834] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <FileTypeIcon filename={`file${inspectedRun.ext}`} className="w-5 h-5" />
                  <div className="min-w-0">
                    <div className="text-[14px] font-mono font-semibold text-[#f0f2f5] truncate">
                      {targetPath}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#8b949e] mt-0.5">
                      <span
                        className={`inline-flex items-center gap-1 font-mono ${
                          inspectedRun.ok ? "text-[#72D690]" : "text-[#FF7A8A]"
                        }`}
                      >
                        {inspectedRun.ok ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <XCircle className="w-3 h-3" />
                        )}
                        {inspectedRun.outcome}
                      </span>
                      {inspectedRun.runtime_id && (
                        <span>• {inspectedRun.runtime_id}</span>
                      )}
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
                      }}
                      className="px-3 py-1.5 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] text-[12px] font-semibold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open in Editor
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

              {/* Modal Body: Code + Output */}
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4 bg-[#0a0c10]">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11.5px] font-semibold uppercase tracking-wider text-[#8b949e]">
                    <span className="inline-flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5 text-[#F2B441]" />
                      Executed Code
                      {!inspectedRun.source_code && workspaceMatch && (
                        <span className="normal-case font-normal text-[#8b949e]">
                          (loaded from workspace file)
                        </span>
                      )}
                    </span>
                    {codeLines.length > 0 && (
                      <span className="font-mono text-[11px]">{codeLines.length} lines</span>
                    )}
                  </div>

                  {resolvedCode ? (
                    <div className="rounded-[8px] border border-[#232834] bg-[#11141a] overflow-x-auto max-h-[340px] overflow-y-auto">
                      <table className="w-full border-collapse font-mono text-[12.5px] leading-[20px]">
                        <tbody>
                          {codeLines.map((ln, idx) => (
                            <tr key={idx} className="hover:bg-[#181c24]/70">
                              <td className="select-none text-right pr-3 pl-3 py-0.5 text-[#8b949e]/60 w-10 border-r border-[#232834] align-top">
                                {idx + 1}
                              </td>
                              <td className="pl-3 pr-4 py-0.5 text-[#fdfaf2] whitespace-pre">
                                {ln || " "}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="p-4 rounded-[8px] border border-[#232834] bg-[#11141a] text-[12.5px] text-[#8b949e]">
                      Source code snapshot was not captured for this earlier run. Any new run saves the full executed code automatically.
                    </div>
                  )}
                </div>

                {(inspectedRun.stdout || inspectedRun.stderr) && (
                  <div className="space-y-2">
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#8b949e] inline-flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5 text-[#72D690]" />
                      Execution Output
                    </div>

                    {inspectedRun.stdout && (
                      <pre className="p-3.5 rounded-[8px] border border-[#232834] bg-[#11141a] font-mono text-[12.5px] leading-[19px] text-[#e9ebf4] whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto">
                        {inspectedRun.stdout}
                      </pre>
                    )}

                    {inspectedRun.stderr && (
                      <pre className="p-3.5 rounded-[8px] border border-[#FF7A8A]/40 bg-[#11141a] font-mono text-[12.5px] leading-[19px] text-[#FF7A8A] whitespace-pre-wrap break-words max-h-[200px] overflow-y-auto">
                        {inspectedRun.stderr}
                      </pre>
                    )}
                  </div>
                )}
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
