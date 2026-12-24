"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { HomeScreen } from "@/components/HomeScreen";
import { TopBar } from "@/components/TopBar";
import { EDITOR_THEMES } from "@/lib/editorThemes";
import { useIdeStore } from "@/store/useIdeStore";

const ActivityBar = dynamic(() =>
  import("@/components/ActivityBar").then((m) => m.ActivityBar)
);
const SideBar = dynamic(() =>
  import("@/components/SideBar").then((m) => m.SideBar)
);
const CodeEditorPane = dynamic(() =>
  import("@/components/CodeEditorPane").then((m) => m.CodeEditorPane),
  { ssr: false }
);
const BottomPanel = dynamic(() =>
  import("@/components/BottomPanel").then((m) => m.BottomPanel)
);
const StatusBar = dynamic(() =>
  import("@/components/StatusBar").then((m) => m.StatusBar)
);
const ProfileScreen = dynamic(() =>
  import("@/components/ProfileScreen").then((m) => m.ProfileScreen)
);
const CommandPaletteModal = dynamic(() =>
  import("@/components/CommandPaletteModal").then((m) => m.CommandPaletteModal)
);
const NewProjectModal = dynamic(() =>
  import("@/components/NewProjectModal").then((m) => m.NewProjectModal)
);
const ChallengeBrowserModal = dynamic(() =>
  import("@/components/ChallengeBrowserModal").then((m) => m.ChallengeBrowserModal)
);
const SyncConflictModal = dynamic(() =>
  import("@/components/SyncConflictModal").then((m) => m.SyncConflictModal)
);
const IdeModals = dynamic(() =>
  import("@/components/IdeModals").then((m) => m.IdeModals)
);
const SettingsModal = dynamic(() =>
  import("@/components/SettingsModal").then((m) => m.SettingsModal)
);

export default function CourceLinkPage() {
  const { user, authLoading, activeScreen, bootstrap, editorSettings } = useIdeStore();
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"login" | "register">("register");

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // Prevent transient script/worker Event rejections from surfacing a raw [object Event] overlay
  useEffect(() => {
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (event.reason instanceof Event) {
        event.preventDefault();
      }
    };
    window.addEventListener("unhandledrejection", onUnhandledRejection);
    return () => window.removeEventListener("unhandledrejection", onUnhandledRejection);
  }, []);

  useEffect(() => {
    const theme = EDITOR_THEMES.find((t) => t.id === editorSettings.theme) || EDITOR_THEMES[0];
    const root = document.documentElement;
    root.setAttribute("data-ide-theme", theme.id);
    root.style.setProperty("--ide-bg", theme.bg);
    root.style.setProperty("--ide-surface", theme.surface);
    root.style.setProperty("--ide-raised", theme.raised);
    root.style.setProperty("--ide-line", theme.border);
    root.style.setProperty("--ide-text", theme.text);
    root.style.setProperty("--ide-muted", theme.muted);
    root.style.setProperty("--ide-yellow", theme.accent);
  }, [editorSettings.theme]);

  const openAuth = (mode: "login" | "register") => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  if (authLoading && !user && activeScreen !== "home") {
    return (
      <div className="h-screen w-screen bg-[#0a0c10] flex flex-col items-center justify-center gap-3 text-[#f0f2f5]">
        <Loader2 className="w-7 h-7 animate-spin text-[#F2B441]" />
        <p className="text-[13px] text-[#8b949e]">Loading CourceLink...</p>
      </div>
    );
  }

  return (
    <>
      {activeScreen === "home" && (
        <HomeScreen
          onOpenNewProject={() => setNewProjectOpen(true)}
          onOpenAuthModal={openAuth}
        />
      )}

      {activeScreen === "profile" && <ProfileScreen onOpenAuthModal={openAuth} />}

      {(activeScreen === "editor" || activeScreen === "sql" || activeScreen === "practice") && (
        <div className="h-screen w-screen flex flex-col bg-[#0a0c10] overflow-hidden">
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

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
      />
      <CommandPaletteModal />
      <NewProjectModal open={newProjectOpen} onClose={() => setNewProjectOpen(false)} />
      <ChallengeBrowserModal />
      <SyncConflictModal />
      <IdeModals />
      <SettingsModal />
    </>
  );
}
