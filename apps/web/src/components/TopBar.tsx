"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Database,
  LogOut,
  PanelBottom,
  PanelLeft,
  Play,
  Search,
  Square,
} from "lucide-react";
import { exportWorkspaceAsZip } from "@/lib/workspaceProvider";
import { useIdeStore } from "@/store/useIdeStore";

interface TopBarProps {
  onOpenNewProject: () => void;
  onTriggerOpenFolder: () => void;
}

type MenuKey = "file" | "view" | "run" | "sql" | "help" | null;

export function TopBar({ onOpenNewProject, onTriggerOpenFolder }: TopBarProps) {
  const {
    user,
    logout,
    activeMode,
    setActiveMode,
    sidebarOpen,
    setSidebarOpen,
    bottomCollapsed,
    setBottomCollapsed,
    setCommandPaletteOpen,
    setActivityView,
    projects,
    activeProject,
    loadProject,
    workspaceMode,
    localFolderName,
    files,
    activeFilePath,
    saveFile,
    syncWithCloud,
    isRunningCode,
    runActiveFile,
    stopExecution,
    sqlEngine,
    isRunningSql,
    runSqlQuery,
    activeChallenge,
    submitChallengeAttempt,
    setShowChallengePanel,
  } = useIdeStore();

  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener("mousedown", handleClickOutside);
    return () => window.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const workspaceTitle =
    workspaceMode === "local" && localFolderName
      ? localFolderName
      : activeProject?.name || "CourceLink";

  return (
    <header
      ref={menuRef}
      className="h-[35px] bg-[#181818] border-b border-[#2b2b2b] px-2.5 flex items-center justify-between gap-2 select-none shrink-0 text-[12px] text-[#cccccc]"
    >
      {/* Left: VS Code App Mark + Classic Menu Bar */}
      <div className="flex items-center gap-1 min-w-0">
        <div className="w-6 h-6 flex items-center justify-center mr-1 shrink-0" title="Universal IDE">
          <svg viewBox="0 0 32 32" className="w-4 h-4" fill="none">
            <path
              d="M22.5 5.5L11.2 15.8L6.8 12.4L5 13.6L9.4 17.5L5 21.4L6.8 22.6L11.2 19.2L22.5 29.5L27 27.3V7.7L22.5 5.5ZM22.5 11.4V23.6L14.5 17.5L22.5 11.4Z"
              fill="#0078D4"
            />
          </svg>
        </div>

        {/* Classic Menu Bar */}
        <nav className="hidden md:flex items-center gap-0.5 relative">
          <MenuButton label="File" open={openMenu === "file"} onClick={() => setOpenMenu(openMenu === "file" ? null : "file")}>
            <MenuItem label="New Cloud Workspace..." onClick={() => { setOpenMenu(null); onOpenNewProject(); }} />
            <MenuItem label="Open Local Folder..." onClick={() => { setOpenMenu(null); onTriggerOpenFolder(); }} />
            <MenuDivider />
            <MenuItem label="Save" shortcut="Ctrl+S" onClick={() => { setOpenMenu(null); void saveFile(); }} />
            <MenuItem
              label="Sync with Cloud"
              onClick={() => { setOpenMenu(null); void syncWithCloud(false); }}
            />
            <MenuItem
              label="Export Workspace ZIP"
              onClick={() => {
                setOpenMenu(null);
                void exportWorkspaceAsZip(workspaceTitle, files);
              }}
            />
            <MenuDivider />
            {projects.slice(0, 5).map((p) => (
              <MenuItem
                key={p.id}
                label={`Switch: ${p.name}`}
                onClick={() => { setOpenMenu(null); void loadProject(p.id); }}
              />
            ))}
          </MenuButton>

          <MenuButton label="View" open={openMenu === "view"} onClick={() => setOpenMenu(openMenu === "view" ? null : "view")}>
            <MenuItem label="Command Palette..." shortcut="Ctrl+P" onClick={() => { setOpenMenu(null); setCommandPaletteOpen(true); }} />
            <MenuDivider />
            <MenuItem label="Explorer" onClick={() => { setOpenMenu(null); setActivityView("explorer"); }} />
            <MenuItem label="Search" onClick={() => { setOpenMenu(null); setActivityView("search"); }} />
            <MenuItem label="SQL Lab" onClick={() => { setOpenMenu(null); setActivityView("sql"); }} />
            <MenuItem label="SQL Practice" onClick={() => { setOpenMenu(null); setActivityView("practice"); }} />
            <MenuDivider />
            <MenuItem label="Toggle Primary Side Bar" shortcut="Ctrl+B" onClick={() => { setOpenMenu(null); setSidebarOpen(!sidebarOpen); }} />
            <MenuItem label="Toggle Panel" shortcut="Ctrl+J" onClick={() => { setOpenMenu(null); setBottomCollapsed(!bottomCollapsed); }} />
          </MenuButton>

          <MenuButton label="Run" open={openMenu === "run"} onClick={() => setOpenMenu(openMenu === "run" ? null : "run")}>
            <MenuItem
              label={activeMode === "sql" ? "Execute SQL Query" : "Run Active File"}
              shortcut="Ctrl+Enter"
              onClick={() => {
                setOpenMenu(null);
                if (activeMode === "sql") void runSqlQuery();
                else void runActiveFile();
              }}
            />
            {isRunningCode && (
              <MenuItem label="Stop Execution" onClick={() => { setOpenMenu(null); void stopExecution(); }} />
            )}
          </MenuButton>

          <MenuButton label="SQL" open={openMenu === "sql"} onClick={() => setOpenMenu(openMenu === "sql" ? null : "sql")}>
            <MenuItem label="Open SQL Lab" onClick={() => { setOpenMenu(null); setActiveMode("sql"); }} />
            <MenuItem label="Browse Practice Challenges..." onClick={() => { setOpenMenu(null); setActiveMode("sql"); setShowChallengePanel(true); }} />
          </MenuButton>

          <MenuButton label="Help" open={openMenu === "help"} onClick={() => setOpenMenu(openMenu === "help" ? null : "help")}>
            <MenuItem label="Language & Runtime Registry" onClick={() => { setOpenMenu(null); setActivityView("settings"); }} />
            <MenuItem label="Keyboard Shortcuts (Ctrl+P)" onClick={() => { setOpenMenu(null); setCommandPaletteOpen(true); }} />
          </MenuButton>
        </nav>
      </div>

      {/* Center: VS Code Command Center */}
      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className="flex items-center justify-center gap-2 h-[24px] w-[320px] max-w-[38vw] px-3 rounded-[6px] bg-[#222222] hover:bg-[#2a2a2a] border border-[#3c3c3c] text-[12px] text-[#cccccc] transition truncate"
        title="Search files & commands (Ctrl+P)"
      >
        <Search className="w-3.5 h-3.5 text-[#858585] shrink-0" />
        <span className="truncate">{workspaceTitle}</span>
        <span className="text-[11px] text-[#858585] hidden sm:inline shrink-0">— Ctrl+P</span>
      </button>

      {/* Right: Mode Switch + Run/Stop + Layout Toggles + User */}
      <div className="flex items-center gap-1.5">
        <div className="flex items-center bg-[#222222] border border-[#333333] rounded p-[1px] mr-1">
          <button
            type="button"
            onClick={() => setActiveMode("code")}
            className={`px-2 py-0.5 rounded-[3px] text-[11px] flex items-center gap-1 transition ${
              activeMode === "code" ? "bg-[#0078d4] text-white font-medium" : "text-[#9d9d9d] hover:text-white"
            }`}
          >
            <Code2 className="w-3 h-3" />
            <span className="hidden sm:inline">Code</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveMode("sql")}
            className={`px-2 py-0.5 rounded-[3px] text-[11px] flex items-center gap-1 transition ${
              activeMode === "sql" ? "bg-[#0078d4] text-white font-medium" : "text-[#9d9d9d] hover:text-white"
            }`}
          >
            <Database className="w-3 h-3" />
            <span className="hidden sm:inline">SQL Lab</span>
          </button>
        </div>

        {/* Run / Stop Button */}
        {activeMode === "code" ? (
          isRunningCode ? (
            <button
              type="button"
              onClick={() => void stopExecution()}
              className="h-[24px] px-2.5 rounded-[4px] bg-[#c72e0f] hover:bg-[#e03e1a] text-white text-[11px] font-medium flex items-center gap-1"
              title="Stop execution"
            >
              <Square className="w-3 h-3 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              disabled={!activeFilePath}
              onClick={() => void runActiveFile()}
              className="h-[24px] px-2.5 rounded-[4px] bg-[#0078d4] hover:bg-[#1a8ad4] disabled:opacity-40 text-white text-[11px] font-medium flex items-center gap-1"
              title="Run active file (Ctrl+Enter)"
            >
              <Play className="w-3 h-3 fill-current" />
              Run
            </button>
          )
        ) : (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={isRunningSql}
              onClick={() => void runSqlQuery()}
              className="h-[24px] px-2.5 rounded-[4px] bg-[#0078d4] hover:bg-[#1a8ad4] disabled:opacity-40 text-white text-[11px] font-medium flex items-center gap-1"
            >
              <Play className="w-3 h-3 fill-current" />
              Run ({sqlEngine === "pglite" ? "PG" : sqlEngine === "duckdb" ? "DuckDB" : "SQLite"})
            </button>
            {activeChallenge && (
              <button
                type="button"
                disabled={isRunningSql}
                onClick={() => void submitChallengeAttempt()}
                className="h-[24px] px-2.5 rounded-[4px] bg-[#16825d] hover:bg-[#1a9c70] disabled:opacity-40 text-white text-[11px] font-medium flex items-center gap-1"
              >
                <CheckCircle2 className="w-3 h-3" />
                Grade
              </button>
            )}
          </div>
        )}

        {/* VS Code Layout Toggles */}
        <div className="hidden sm:flex items-center gap-0.5 ml-1 pl-1.5 border-l border-[#2b2b2b]">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title="Toggle Primary Side Bar (Ctrl+B)"
            className={`p-1 rounded hover:bg-[#2a2d2e] ${sidebarOpen ? "text-white" : "text-[#858585]"}`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setBottomCollapsed(!bottomCollapsed)}
            title="Toggle Panel (Ctrl+J)"
            className={`p-1 rounded hover:bg-[#2a2d2e] ${!bottomCollapsed ? "text-white" : "text-[#858585]"}`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          title={`Signed in as ${user?.name} — Click to sign out`}
          className="p-1 rounded hover:bg-[#2a2d2e] text-[#858585] hover:text-[#f48771]"
        >
          <LogOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}

function MenuButton({
  label,
  open,
  onClick,
  children,
}: {
  label: string;
  open: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onClick}
        className={`px-2 py-0.5 rounded-[4px] text-[12px] transition ${
          open ? "bg-[#2a2d2e] text-white" : "text-[#cccccc] hover:bg-[#2a2d2e]"
        }`}
      >
        {label}
      </button>
      {open && (
        <div className="absolute left-0 top-full mt-1 w-56 py-1 rounded-[6px] bg-[#252526] border border-[#454545] shadow-2xl z-50">
          {children}
        </div>
      )}
    </div>
  );
}

function MenuItem({
  label,
  shortcut,
  onClick,
}: {
  label: string;
  shortcut?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-3 py-1 text-left text-[12px] text-[#cccccc] hover:bg-[#04395e] hover:text-white flex items-center justify-between"
    >
      <span className="truncate">{label}</span>
      {shortcut && <span className="text-[11px] text-[#858585] ml-3 shrink-0">{shortcut}</span>}
    </button>
  );
}

function MenuDivider() {
  return <div className="my-1 border-t border-[#3c3c3c]" />;
}
