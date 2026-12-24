"use client";

import React from "react";
import { CheckCircle2, Trophy, X } from "lucide-react";
import { useIdeStore } from "@/store/useIdeStore";

export function ChallengeBrowserModal() {
  const { showChallengePanel, setShowChallengePanel, challenges, selectChallenge } = useIdeStore();
  if (!showChallengePanel) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-3xl w-full bg-[#111827] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">SQL Practice Challenges</h2>
              <p className="text-xs text-slate-400">
                Semantic grader validates column shape, NULLs, duplicates, DML state, and ordering rules.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowChallengePanel(false)}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5">
          {challenges.map((c) => (
            <div
              key={c.id}
              onClick={() => void selectChallenge(c)}
              className="p-3.5 rounded-xl bg-[#0b0f17] hover:bg-slate-800/70 border border-slate-800 hover:border-sky-500/40 cursor-pointer transition flex items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                      c.difficulty === "Beginner"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : c.difficulty === "Intermediate"
                        ? "bg-amber-500/15 text-amber-300"
                        : "bg-rose-500/15 text-rose-300"
                    }`}
                  >
                    {c.difficulty}
                  </span>
                  <span className="text-[11px] text-slate-400">{c.topic}</span>
                  <span className="text-[10px] text-slate-500 font-mono">• {c.dataset_id}</span>
                </div>
                <h3 className="text-sm font-medium text-white">{c.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-2">{c.prompt_markdown}</p>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                {c.solved_by_user ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Solved
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-lg bg-sky-500/15 text-sky-300 text-xs font-medium">
                    Practice
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
