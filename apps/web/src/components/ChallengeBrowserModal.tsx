"use client";

import React from "react";
import { CheckCircle2, Trophy, X } from "lucide-react";
import { useIdeStore } from "@/store/useIdeStore";

export function ChallengeBrowserModal() {
  const { showChallengePanel, setShowChallengePanel, challenges, selectChallenge, setActiveScreen } =
    useIdeStore();
  if (!showChallengePanel) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="max-w-3xl w-full bg-[#11141a] border border-[#232834] rounded-[10px] overflow-hidden flex flex-col max-h-[82vh]">
        <div className="px-5 py-4 border-b border-[#232834] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-[#F2B441]" />
            <div>
              <h2 className="text-[15px] font-semibold text-[#f0f2f5]">SQL Practice Challenges</h2>
              <p className="text-[12px] text-[#8b949e]">
                Semantic grader validates column shape, NULLs, duplicates, DML state, and ordering rules.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowChallengePanel(false)}
            className="p-1.5 rounded-[6px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#f0f2f5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5">
          {challenges.map((c) => (
            <div
              key={c.id}
              onClick={() => {
                setActiveScreen("sql");
                void selectChallenge(c);
              }}
              className="p-3.5 rounded-[10px] bg-[#0a0c10] hover:bg-[#181c24] border border-[#232834] cursor-pointer transition flex items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="px-2 py-0.5 rounded-[4px] text-[10px] font-semibold uppercase bg-[#181c24]"
                    style={{
                      color:
                        c.difficulty === "Beginner"
                          ? "#72D690"
                          : c.difficulty === "Intermediate"
                          ? "#F2B441"
                          : "#FF7A8A",
                    }}
                  >
                    {c.difficulty}
                  </span>
                  <span className="text-[11px] text-[#8b949e]">{c.topic}</span>
                  <span className="text-[10px] text-[#8b949e] font-mono">• {c.dataset_id}</span>
                </div>
                <h3 className="text-[14px] font-medium text-[#f0f2f5]">{c.title}</h3>
                <p className="text-[12px] text-[#8b949e] line-clamp-2">{c.prompt_markdown}</p>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                {c.solved_by_user ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#181c24] text-[#72D690] text-[12px] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Solved
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-[6px] bg-[#181c24] text-[#F2B441] text-[12px] font-medium">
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
