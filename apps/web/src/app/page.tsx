"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AuthScreen } from "@/components/AuthScreen";
import { BottomPanel } from "@/components/BottomPanel";
import { ChallengeBrowserModal } from "@/components/ChallengeBrowserModal";
import { CodeEditorPane } from "@/components/CodeEditorPane";
import { CommandPaletteModal } from "@/components/CommandPaletteModal";
import { DatabaseExplorer } from "@/components/DatabaseExplorer";
import { FileExplorer } from "@/components/FileExplorer";
import { NewProjectModal } from "@/components/NewProjectModal";
import { StatusBar } from "@/components/StatusBar";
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
      <div className="h-screen w-screen bg-[#0b0e14] flex flex-col items-center justify-center gap-3 text-[#e2e8f0]">
        <Loader2 className="w-7 h-7 animate-spin text-[#f2c94c]" />
        <p className="text-xs tracking-wide text-[#8b949e]">Loading IDE Editor...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0b0e14] overflow-hidden">
      <TopBar onOpenNewProject={() => setNewProjectOpen(true)} />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {activeMode === "code" ? <FileExplorer /> : <DatabaseExplorer />}

        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <CodeEditorPane />
          <BottomPanel />
        </main>
      </div>

      <StatusBar />

      <CommandPaletteModal />
      <NewProjectModal open={newProjectOpen} onClose={() => setNewProjectOpen(false)} />
      <ChallengeBrowserModal />
      <SyncConflictModal />
    </div>
  );
}
