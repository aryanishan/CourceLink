"use client";

import React, { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { ActivityBar } from "@/components/ActivityBar";
import { AuthScreen } from "@/components/AuthScreen";
import { BottomPanel } from "@/components/BottomPanel";
import { ChallengeBrowserModal } from "@/components/ChallengeBrowserModal";
import { CodeEditorPane } from "@/components/CodeEditorPane";
import { CommandPaletteModal } from "@/components/CommandPaletteModal";
import { NewProjectModal } from "@/components/NewProjectModal";
import { SideBar } from "@/components/SideBar";
import { StatusBar } from "@/components/StatusBar";
import { SyncConflictModal } from "@/components/SyncConflictModal";
import { TopBar } from "@/components/TopBar";
import { supportsFileSystemAccess } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

export default function UniversalIdePage() {
  const { user, authLoading, bootstrap, openLocalFolder, openLocalFolderFromInput } = useIdeStore();
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const folderFallbackRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const triggerOpenFolder = () => {
    if (supportsFileSystemAccess()) {
      void openLocalFolder().catch(() => {});
    } else {
      folderFallbackRef.current?.click();
    }
  };

  if (authLoading && !user) {
    return (
      <div className="h-screen w-screen bg-[#181818] flex flex-col items-center justify-center gap-3 text-[#cccccc]">
        <Loader2 className="w-7 h-7 animate-spin text-[#0078d4]" />
        <p className="text-xs tracking-wide text-[#858585]">Loading Universal IDE...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#1f1f1f] overflow-hidden">
      <TopBar
        onOpenNewProject={() => setNewProjectOpen(true)}
        onTriggerOpenFolder={triggerOpenFolder}
      />

      <input
        ref={folderFallbackRef}
        type="file"
        multiple
        {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
        onChange={(e) => {
          const files = e.target.files;
          if (files && files.length > 0) {
            void openLocalFolderFromInput(files);
          }
          e.target.value = "";
        }}
        className="hidden"
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <ActivityBar />
        <SideBar />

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
