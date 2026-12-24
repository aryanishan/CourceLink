"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ActivityBar } from "@/components/ActivityBar";
import { AuthScreen } from "@/components/AuthScreen";
import { BottomPanel } from "@/components/BottomPanel";
import { ChallengeBrowserModal } from "@/components/ChallengeBrowserModal";
import { CodeEditorPane } from "@/components/CodeEditorPane";
import { CommandPaletteModal } from "@/components/CommandPaletteModal";
import { HomeScreen } from "@/components/HomeScreen";
import { NewProjectModal } from "@/components/NewProjectModal";
import { ProfileScreen } from "@/components/ProfileScreen";
import { SideBar } from "@/components/SideBar";
import { StatusBar } from "@/components/StatusBar";
import { SyncConflictModal } from "@/components/SyncConflictModal";
import { TopBar } from "@/components/TopBar";
import { useIdeStore } from "@/store/useIdeStore";

export default function UniversalIdePage() {
  const { user, authLoading, activeScreen, bootstrap } = useIdeStore();
  const [newProjectOpen, setNewProjectOpen] = useState(false);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (authLoading && !user) {
    return (
      <div className="h-screen w-screen bg-[#171B28] flex flex-col items-center justify-center gap-3 text-[#E9EBF4]">
        <Loader2 className="w-7 h-7 animate-spin text-[#F2B441]" />
        <p className="text-[13px] text-[#9BA3C0]">Loading universal_ide...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <>
      {activeScreen === "home" && (
        <HomeScreen onOpenNewProject={() => setNewProjectOpen(true)} />
      )}

      {activeScreen === "profile" && <ProfileScreen />}

      {(activeScreen === "editor" || activeScreen === "sql" || activeScreen === "practice") && (
        <div className="h-screen w-screen flex flex-col bg-[#171B28] overflow-hidden">
          <TopBar onOpenNewProject={() => setNewProjectOpen(true)} />

          <div className="flex-1 flex min-h-0 overflow-hidden">
            <ActivityBar />
            <SideBar />

            <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
              <CodeEditorPane />
              <BottomPanel />
            </main>
          </div>

          <StatusBar />
        </div>
      )}

      <CommandPaletteModal />
      <NewProjectModal open={newProjectOpen} onClose={() => setNewProjectOpen(false)} />
      <ChallengeBrowserModal />
      <SyncConflictModal />
    </>
  );
}
