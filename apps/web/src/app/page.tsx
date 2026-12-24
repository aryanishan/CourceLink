"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthScreen } from "@/components/AuthScreen";
import { BottomPanel } from "@/components/BottomPanel";
import { ChallengeBrowserModal } from "@/components/ChallengeBrowserModal";
import { CodeEditorPane } from "@/components/CodeEditorPane";
import { DatabaseExplorer } from "@/components/DatabaseExplorer";
import { FileExplorer } from "@/components/FileExplorer";
import { NewProjectModal } from "@/components/NewProjectModal";
import { SyncConflictModal } from "@/components/SyncConflictModal";
import { TopBar } from "@/components/TopBar";
import { useIdeStore } from "@/store/useIdeStore";

export default function UniversalIdePage() {
  const { user, authLoading, activeMode, bootstrap } = useIdeStore();
  const [newProjectOpen, setNewProjectOpen] = useState(false);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (authLoading && !user) {
    return (
      <div className="h-screen w-screen bg-[#070b12] flex flex-col items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-7 h-7 animate-spin text-sky-400" />
        <p className="text-xs tracking-wide text-slate-400">Loading Universal IDE + SQL Lab...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0b0f17] overflow-hidden">
      <TopBar onOpenNewProject={() => setNewProjectOpen(true)} />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {activeMode === "code" ? <FileExplorer /> : <DatabaseExplorer />}

        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <CodeEditorPane />
          <BottomPanel />
        </main>
      </div>

      <NewProjectModal open={newProjectOpen} onClose={() => setNewProjectOpen(false)} />
      <ChallengeBrowserModal />
      <SyncConflictModal />
    </div>
  );
}
