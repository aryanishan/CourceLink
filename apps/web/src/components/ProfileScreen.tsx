"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { AppSidebar } from "@/components/AppSidebar";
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
    goBack,
    projects,
  } = useIdeStore();

  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(user?.name || "");
  const [savingName, setSavingName] = useState(false);
  const [useSamplePreview, setUseSamplePreview] = useState(false);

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

  const initials = (user?.name || "YN")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const usernameHandle = `@${(user?.email || "yourname").split("@")[0]}`;
  const joinLabel = user?.created_at
    ? new Date(user.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" })
    : "July 2026";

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
    a.download = "universal-ide-profile-export.json";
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

  return (
    <div className="h-screen w-screen flex bg-[#0a0c10] text-[#f0f2f5] overflow-hidden">
      <AppSidebar onOpenAuthModal={onOpenAuthModal} />

      <main className="flex-1 overflow-y-auto px-5 md:px-8 py-8 pt-20 md:pt-8">
        <div className="max-w-[1200px] mx-auto space-y-6">
          <div>
            <button
              type="button"
              onClick={() => goBack()}
              className="px-3 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[12.5px] font-medium text-[#f0f2f5] inline-flex items-center gap-1.5 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#F2B441]" />
              Back
            </button>
          </div>
          {/* 1. Profile Header */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-[68px] h-[68px] rounded-full bg-[#B79CFF] text-[#0a0c10] text-[24px] font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div>
                <h1 className="text-[28px] font-semibold text-[#f0f2f5] leading-tight">
                  {user?.name || "Your Name"}
                </h1>
                <p className="text-[13px] text-[#8b949e]">
                  {usernameHandle}, joined {joinLabel}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setUseSamplePreview((v) => !v)}
                className="px-3 py-1.5 rounded-[6px] bg-[#11141a] hover:bg-[#181c24] border border-[#232834] text-[12px] text-[#8b949e]"
              >
                {useSamplePreview ? "Show Live DB Stats" : "Preview Sample Stats"}
              </button>
              <button
                type="button"
                onClick={handleExportData}
                className="px-3.5 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#313852] border border-[#232834] text-[13px] font-medium text-[#f0f2f5]"
              >
                Export my data
              </button>
              <button
                type="button"
                onClick={() => {
                  setNameDraft(user?.name || "");
                  setEditing(true);
                }}
                className="px-3.5 py-1.5 rounded-[6px] bg-[#181c24] hover:bg-[#313852] border border-[#232834] text-[13px] font-medium text-[#f0f2f5]"
              >
                Edit profile
              </button>
            </div>
          </section>

          {editing && (
            <form
              onSubmit={handleSaveName}
              className="p-4 rounded-[10px] bg-[#11141a] border border-[#232834] flex flex-wrap items-center gap-3"
            >
              <label className="text-[13px] text-[#8b949e]">Display name:</label>
              <input
                type="text"
                autoFocus
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="px-3 py-1.5 rounded-[6px] bg-[#0a0c10] border border-[#232834] text-[13px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
              />
              <button
                type="submit"
                disabled={savingName}
                className="px-3.5 py-1.5 rounded-[6px] bg-[#F2B441] text-[#0a0c10] text-[13px] font-semibold"
              >
                {savingName ? "Saving..." : "Save"}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-[6px] bg-[#181c24] text-[#8b949e] text-[13px]"
              >
                Cancel
              </button>
            </form>
          )}

          {/* Empty state CTA for brand new users */}
          {isBrandNewUser && (
            <div className="p-4 rounded-[10px] bg-[#11141a] border border-[#232834] flex flex-wrap items-center justify-between gap-3">
              <div className="text-[13px] text-[#8b949e]">
                No runs recorded yet. Execute your first program or SQL query to light up your activity heatmap.
              </div>
              <button
                type="button"
                onClick={() => setActiveScreen("editor")}
                className="px-4 py-1.5 rounded-[6px] bg-[#F2B441] text-[#0a0c10] text-[13px] font-semibold"
              >
                Run your first file
              </button>
            </div>
          )}

          {/* 2. Four Stats Row */}
          <section className="rounded-[10px] bg-[#11141a] border border-[#232834] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#232834]">
            <StatCell value={effectiveStats.total_runs} label="Code and query runs" />
            <StatCell value={effectiveStats.challenges_solved} label="SQL challenges solved" />
            <StatCell value={effectiveStats.projects_count} label="Projects" />
            <StatCell value={effectiveStats.day_streak} label="Day streak" amber />
          </section>

          {/* 3. Activity Heatmap */}
          <section className="p-5 rounded-[10px] bg-[#11141a] border border-[#232834] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-semibold text-[#f0f2f5]">Activity in the last year</h2>
              <span className="text-[12px] text-[#8b949e]">
                {effectiveStats.active_days} active days
              </span>
            </div>

            <div className="overflow-x-auto pb-1">
              <div className="min-w-[820px] space-y-1.5">
                <div className="flex justify-between text-[11px] text-[#8b949e] px-1">
                  {MONTHS.map((m) => (
                    <span key={m}>{m}</span>
                  ))}
                </div>
                <div className="flex gap-[4px]">
                  {heatmapWeeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-[4px] flex-1">
                      {week.map((day) => (
                        <div
                          key={day.date}
                          title={`${day.date}: ${day.count} run${day.count === 1 ? "" : "s"}`}
                          className="w-full aspect-square rounded-[3px]"
                          style={{ backgroundColor: levelColor(day.count) }}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-1.5 text-[11px] text-[#8b949e]">
              <span>Less</span>
              {HEATMAP_LEVELS.map((c) => (
                <span key={c} className="w-[10px] h-[10px] rounded-[2px]" style={{ backgroundColor: c }} />
              ))}
              <span>More</span>
            </div>
          </section>

          {/* 4 & 5. Languages You Use + SQL Progress by Topic */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-[10px] bg-[#11141a] border border-[#232834] space-y-4">
              <h2 className="text-[18px] font-semibold text-[#f0f2f5]">Languages you use</h2>

              <div className="h-[10px] rounded-[5px] bg-[#181c24] overflow-hidden flex gap-[2px]">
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
                <div className="text-[13px] text-[#8b949e] py-4">
                  Run code or SQL queries to populate your language breakdown.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {effectiveStats.languages.map((lang) => (
                    <div key={lang.ext + lang.label} className="flex items-center justify-between text-[13px]">
                      <div className="flex items-center gap-3">
                        <span
                          className="w-[42px] h-[22px] rounded-[4px] font-mono text-[11px] font-semibold text-[#0a0c10] flex items-center justify-center"
                          style={{ backgroundColor: getExtColor(lang.ext) }}
                        >
                          {lang.ext}
                        </span>
                        <span className="text-[#f0f2f5] font-medium">{lang.label}</span>
                      </div>
                      <span className="font-mono text-[#8b949e]">{lang.runs} runs</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-5 rounded-[10px] bg-[#11141a] border border-[#232834] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-semibold text-[#f0f2f5]">SQL progress by topic</h2>
                <span className="font-mono text-[12px] text-[#8b949e]">
                  {totalTopicSolved} of {totalTopicCount}
                </span>
              </div>

              <div className="space-y-3.5">
                {effectiveStats.topic_progress.map((tp) => {
                  const pct = tp.total > 0 ? Math.round((tp.solved / tp.total) * 100) : 0;
                  return (
                    <div key={tp.topic} className="grid grid-cols-12 items-center gap-3 text-[13px]">
                      <span className="col-span-5 text-[#f0f2f5] truncate">{tp.topic}</span>
                      <div className="col-span-5 h-[6px] rounded-full bg-[#181c24] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#4FD1B8]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="col-span-2 text-right font-mono text-[12px] text-[#8b949e]">
                        {tp.solved} / {tp.total}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 6. Recent Activity */}
          <section className="p-5 rounded-[10px] bg-[#11141a] border border-[#232834] space-y-3">
            <h2 className="text-[18px] font-semibold text-[#f0f2f5]">Recent activity</h2>

            {effectiveStats.recent_activity.length === 0 ? (
              <div className="text-[13px] text-[#8b949e] py-3">
                No recent runs or SQL challenge attempts yet.
              </div>
            ) : (
              <div className="divide-y divide-[#232834]">
                {effectiveStats.recent_activity.map((act) => (
                  <div key={act.id} className="py-3 flex items-center justify-between gap-4 text-[13px]">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-[42px] h-[22px] rounded-[4px] font-mono text-[11px] font-semibold text-[#0a0c10] flex items-center justify-center shrink-0"
                        style={{ backgroundColor: getExtColor(act.ext) }}
                      >
                        {act.ext}
                      </span>
                      <span className="text-[#f0f2f5] truncate">{act.title}</span>
                    </div>
                    <div className="flex items-center gap-6 shrink-0">
                      <span
                        className="font-mono text-[12px]"
                        style={{ color: act.ok ? "#8b949e" : "#FF7A8A" }}
                      >
                        {act.outcome}
                      </span>
                      <span className="text-[12px] text-[#8b949e] w-14 text-right">
                        {act.created_at.includes("T")
                          ? new Date(act.created_at).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                            })
                          : act.created_at}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

function StatCell({
  value,
  label,
  amber = false,
}: {
  value: number;
  label: string;
  amber?: boolean;
}) {
  return (
    <div className="p-5 space-y-1">
      <div
        className="font-mono text-[28px] font-semibold leading-none"
        style={{ color: amber ? "#F2B441" : "#f0f2f5" }}
      >
        {value}
      </div>
      <div className="text-[13px] text-[#8b949e]">{label}</div>
    </div>
  );
}
