"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Blocks,
  Bug,
  Check,
  ChevronRight,
  Database,
  Files,
  FlaskConical,
  GitBranch,
  Search,
  Settings,
  UserCircle2,
} from "lucide-react";
import { EDITOR_THEMES } from "@/lib/editorThemes";
import { type ActivityView, useIdeStore } from "@/store/useIdeStore";

export function ActivityBar() {
  const activityView = useIdeStore((s) => s.activityView);
  const sidebarOpen = useIdeStore((s) => s.sidebarOpen);
  const setActivityView = useIdeStore((s) => s.setActivityView);
  const setActiveScreen = useIdeStore((s) => s.setActiveScreen);
  const setCommandPaletteOpen = useIdeStore((s) => s.setCommandPaletteOpen);
  const setSettingsOpen = useIdeStore((s) => s.setSettingsOpen);
  const setActiveIdeModal = useIdeStore((s) => s.setActiveIdeModal);
  const editorSettings = useIdeStore((s) => s.editorSettings);
  const updateSettings = useIdeStore((s) => s.updateSettings);
  const syncWithCloud = useIdeStore((s) => s.syncWithCloud);
  const activeProject = useIdeStore((s) => s.activeProject);
  const workspaceMode = useIdeStore((s) => s.workspaceMode);
  const setIdeNotice = useIdeStore((s) => s.setIdeNotice);
  const bpCount = useIdeStore((s) =>
    s.activeFilePath ? s.breakpoints[s.activeFilePath]?.length ?? 0 : 0
  );
  const dirtyCount = useIdeStore((s) => {
    let cnt = 0;
    for (const f of s.files) if (f.dirty) cnt++;
    return cnt;
  });

  const [manageOpen, setManageOpen] = useState(false);
  const [subMenu, setSubMenu] = useState<"themes" | "density" | null>(null);
  const manageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      if (manageRef.current && !manageRef.current.contains(e.target as Node)) {
        setManageOpen(false);
        setSubMenu(null);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  const items: { id: ActivityView; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "explorer", label: "Explorer (Ctrl+Shift+E)", icon: <Files className="w-[20px] h-[20px] stroke-[1.6]" /> },
    { id: "search", label: "Search (Ctrl+Shift+F)", icon: <Search className="w-[20px] h-[20px] stroke-[1.6]" /> },
    {
      id: "scm",
      label: "Source Control (Ctrl+Shift+G)",
      icon: <GitBranch className="w-[20px] h-[20px] stroke-[1.6]" />,
      badge: dirtyCount > 0 ? dirtyCount : undefined,
    },
    { id: "sql", label: "Database Explorer", icon: <Database className="w-[20px] h-[20px] stroke-[1.6]" /> },
    {
      id: "debug",
      label: "Run & Debug (Ctrl+Shift+D)",
      icon: <Bug className="w-[20px] h-[20px] stroke-[1.6]" />,
      badge: bpCount > 0 ? bpCount : undefined,
    },
    { id: "testing", label: "Testing & Challenges", icon: <FlaskConical className="w-[20px] h-[20px] stroke-[1.6]" /> },
    { id: "settings", label: "Extensions & 125 Themes (Ctrl+Shift+X)", icon: <Blocks className="w-[20px] h-[20px] stroke-[1.6]" /> },
  ];

  const itemPad = editorSettings.layoutDensity === "compact" ? "py-1.5 gap-1" : "py-2 gap-1.5";

  return (
    <aside
      className={`w-[52px] bg-[#11141a] border-r border-[#232834] flex flex-col justify-between items-center ${itemPad} select-none shrink-0`}
    >
      {/* Top Activity Icons */}
      <div className="flex flex-col items-center gap-1.5">
        {items.map((item) => {
          const active = sidebarOpen && activityView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivityView(item.id)}
              title={item.label}
              className={`relative w-[38px] h-[38px] rounded-[6px] flex items-center justify-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441] ${
                active
                  ? "bg-[#181c24] text-[#f0f2f5]"
                  : "text-[#8b949e] hover:text-[#f0f2f5] hover:bg-[#181c24]/60"
              }`}
            >
              {active && (
                <span className="absolute -left-[7px] top-1.5 bottom-1.5 w-[2px] bg-[#F2B441] rounded-r" />
              )}
              {item.icon}
              {item.badge !== undefined && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#FF7A8A] text-[#0a0c10] text-[9px] font-bold flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom VS Code Accounts + Manage Gear */}
      <div ref={manageRef} className="flex flex-col items-center gap-1.5 relative">
        <button
          type="button"
          onClick={() => setActiveScreen("profile")}
          title="Accounts & Profile"
          className="w-[38px] h-[38px] rounded-[6px] flex items-center justify-center text-[#8b949e] hover:text-[#f0f2f5] hover:bg-[#181c24]/60 transition"
        >
          <UserCircle2 className="w-[20px] h-[20px] stroke-[1.6]" />
        </button>

        <button
          type="button"
          onClick={() => {
            setManageOpen((v) => !v);
            setSubMenu(null);
          }}
          title="Manage (Settings, Themes, Shortcuts...)"
          className={`w-[38px] h-[38px] rounded-[6px] flex items-center justify-center transition ${
            manageOpen
              ? "bg-[#181c24] text-[#F2B441]"
              : "text-[#8b949e] hover:text-[#f0f2f5] hover:bg-[#181c24]/60"
          }`}
        >
          <Settings className="w-[20px] h-[20px] stroke-[1.6]" />
        </button>

        {manageOpen && (
          <div className="absolute left-full bottom-0 ml-1.5 z-50 w-[260px] py-1.5 rounded-[8px] bg-[#11141a] border border-[#232834] shadow-2xl text-[12.5px]">
            <ManageItem
              label="Command Palette..."
              shortcut="Ctrl+Shift+P"
              onClick={() => {
                setManageOpen(false);
                setCommandPaletteOpen(true);
              }}
            />
            <div className="my-1 border-t border-[#232834]" />
            <ManageItem
              label="Profiles"
              onClick={() => {
                setManageOpen(false);
                setActiveScreen("profile");
              }}
            />
            <ManageItem
              label="Settings"
              shortcut="Ctrl+,"
              onClick={() => {
                setManageOpen(false);
                setSettingsOpen(true);
              }}
            />
            <ManageItem
              label="Extensions"
              shortcut="Ctrl+Shift+X"
              onClick={() => {
                setManageOpen(false);
                setActivityView("settings");
              }}
            />
            <ManageItem
              label="Keyboard Shortcuts"
              shortcut="Ctrl+K Ctrl+S"
              onClick={() => {
                setManageOpen(false);
                setActiveIdeModal("shortcuts");
              }}
            />
            <ManageItem
              label="Snippets"
              onClick={() => {
                setManageOpen(false);
                setActiveIdeModal("playground");
              }}
            />
            <ManageItem
              label="Tasks"
              onClick={() => {
                setManageOpen(false);
                setActiveIdeModal("tasks");
              }}
            />

            {/* Themes Submenu */}
            <div
              className="relative"
              onMouseEnter={() => setSubMenu("themes")}
            >
              <button
                type="button"
                className="w-full px-3 py-1.5 text-left flex items-center justify-between text-[#f0f2f5] hover:bg-[#F2B441] hover:text-[#0a0c10]"
              >
                <span>Themes</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              {subMenu === "themes" && (
                <div className="absolute left-full bottom-0 ml-1 w-[250px] max-h-[340px] overflow-y-auto py-1.5 rounded-[8px] bg-[#11141a] border border-[#232834] shadow-2xl">
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8b949e] border-b border-[#232834] mb-1">
                    {EDITOR_THEMES.length} VS Code Color Themes
                  </div>
                  {EDITOR_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        updateSettings({ theme: t.id });
                        setManageOpen(false);
                        setSubMenu(null);
                      }}
                      className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-[#f0f2f5] hover:bg-[#F2B441] hover:text-[#0a0c10]"
                    >
                      <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                        {editorSettings.theme === t.id && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-[#232834] shrink-0"
                        style={{ background: t.accent }}
                      />
                      <span className="truncate">{t.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Layout Density Submenu */}
            <div
              className="relative"
              onMouseEnter={() => setSubMenu("density")}
            >
              <button
                type="button"
                className="w-full px-3 py-1.5 text-left flex items-center justify-between text-[#f0f2f5] hover:bg-[#F2B441] hover:text-[#0a0c10]"
              >
                <span>Layout Density</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              {subMenu === "density" && (
                <div className="absolute left-full bottom-0 ml-1 w-[170px] py-1.5 rounded-[8px] bg-[#11141a] border border-[#232834] shadow-2xl">
                  {(["default", "compact"] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        updateSettings({ layoutDensity: d });
                        setManageOpen(false);
                        setSubMenu(null);
                      }}
                      className="w-full px-3 py-1.5 text-left flex items-center gap-2 text-[#f0f2f5] hover:bg-[#F2B441] hover:text-[#0a0c10] capitalize"
                    >
                      <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                        {editorSettings.layoutDensity === d && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <span>{d}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="my-1 border-t border-[#232834]" />
            <ManageItem
              label="Backup and Sync Settings..."
              onClick={() => {
                if (workspaceMode === "cloud" && activeProject) void syncWithCloud(false);
                setManageOpen(false);
                setIdeNotice("Settings synced.");
              }}
            />
            <div className="my-1 border-t border-[#232834]" />
            <ManageItem
              label="Check for Updates..."
              onClick={() => {
                setManageOpen(false);
                setIdeNotice("CourceLink Studio 2.0 (Registry 2026.12.1) is up to date.");
              }}
            />
          </div>
        )}
      </div>
    </aside>
  );
}

function ManageItem({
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
      className="w-full px-3 py-1.5 text-left flex items-center justify-between gap-4 text-[#f0f2f5] hover:bg-[#F2B441] hover:text-[#0a0c10] transition"
    >
      <span>{label}</span>
      {shortcut && <span className="font-mono text-[11px] opacity-70">{shortcut}</span>}
    </button>
  );
}
