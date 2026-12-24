"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Code2,
  Home,
  LogIn,
  LogOut,
  Menu,
  Search,
  Trophy,
  User as UserIcon,
  X,
} from "lucide-react";
import { CourceLinkLogo } from "@/components/CourceLinkLogo";
import { type ActiveScreen, useIdeStore } from "@/store/useIdeStore";

interface AppSidebarProps {
  onOpenAuthModal?: (mode: "login" | "register") => void;
  onJumpSection?: (sectionId: string) => void;
}

export function AppSidebar({ onOpenAuthModal, onJumpSection }: AppSidebarProps) {
  const {
    user,
    logout,
    demoLogin,
    activeScreen,
    screenHistory,
    setActiveScreen,
    goBack,
    setCommandPaletteOpen,
  } = useIdeStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    workspace: true,
    guides: true,
    platform: true,
  });

  const toggleGroup = (key: string) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleNav = async (id: ActiveScreen) => {
    setMobileOpen(false);
    if (!user && id !== "home") {
      await demoLogin();
    }
    setActiveScreen(id);
  };

  const handleAnchor = (sectionId: string) => {
    setMobileOpen(false);
    if (activeScreen !== "home") {
      setActiveScreen("home");
    }
    onJumpSection?.(sectionId);
  };

  const initials = (user?.name || "YN")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[#0d1016] border-r border-[#232834] select-none">
      <div className="flex-1 overflow-y-auto">
        {/* Top Brand + Back + Search */}
        <div className="p-4 border-b border-[#232834] space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleNav("home")}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441] rounded-[6px]"
            >
              <CourceLinkLogo size={26} />
              <div>
                <div className="text-[15px] font-semibold text-[#f0f2f5] leading-tight">
                  CourceLink
                </div>
                <div className="text-[11px] text-[#8b949e]">Universal IDE</div>
              </div>
            </button>
            {screenHistory.length > 0 && (
              <button
                type="button"
                onClick={() => goBack()}
                title="Back to previous page"
                className="px-2 py-1 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[11px] text-[#f0f2f5] flex items-center gap-1 shrink-0"
              >
                <ArrowLeft className="w-3 h-3 text-[#F2B441]" />
                Back
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="w-full h-[32px] px-2.5 rounded-[6px] bg-[#0a0c10] border border-[#232834] hover:border-[#F2B441]/60 text-[12px] text-[#8b949e] flex items-center justify-between transition"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Search</span>
            </span>
            <span className="font-mono text-[10px]">Ctrl K</span>
          </button>
        </div>

        {/* Collapsible Documentation & App Navigation */}
        <div className="p-3 space-y-3 text-[13px]">
          <div className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#8b949e]">
            Documentation
          </div>

          <button
            type="button"
            onClick={() => void handleNav("home")}
            className={`w-full h-[32px] px-2.5 rounded-[6px] flex items-center gap-2.5 transition ${
              activeScreen === "home"
                ? "bg-[#181c24] text-[#f0f2f5] border-l-2 border-[#F2B441]"
                : "text-[#8b949e] hover:text-[#f0f2f5] hover:bg-[#11141a]"
            }`}
          >
            <Home className={`w-3.5 h-3.5 ${activeScreen === "home" ? "text-[#F2B441]" : ""}`} />
            <span>Overview</span>
          </button>

          {/* WORKSPACE */}
          <div>
            <button
              type="button"
              onClick={() => toggleGroup("workspace")}
              className="w-full px-2 py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#8b949e] hover:text-[#f0f2f5]"
            >
              <span>Workspace</span>
              {openGroups.workspace ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
            {openGroups.workspace && (
              <div className="mt-0.5 space-y-0.5 pl-1">
                <SidebarNavBtn
                  active={activeScreen === "editor"}
                  icon={<Code2 className="w-3.5 h-3.5" />}
                  label="Code Editor"
                  onClick={() => void handleNav("editor")}
                />
                <SidebarNavBtn
                  active={activeScreen === "practice"}
                  icon={<Trophy className="w-3.5 h-3.5" />}
                  label="SQL Practice"
                  onClick={() => void handleNav("practice")}
                />
                <SidebarNavBtn
                  active={activeScreen === "profile"}
                  icon={<UserIcon className="w-3.5 h-3.5" />}
                  label="Profile & Activity"
                  onClick={() => void handleNav("profile")}
                />
              </div>
            )}
          </div>

          {/* GUIDES */}
          {onJumpSection && (
            <div>
              <button
                type="button"
                onClick={() => toggleGroup("guides")}
                className="w-full px-2 py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#8b949e] hover:text-[#f0f2f5]"
              >
                <span>Guides</span>
                {openGroups.guides ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
              {openGroups.guides && (
                <div className="mt-0.5 space-y-0.5 pl-1">
                  <SidebarAnchorBtn label="Supported languages" onClick={() => handleAnchor("languages")} />
                  <SidebarAnchorBtn label="Opening a project" onClick={() => handleAnchor("opening-projects")} />
                  <SidebarAnchorBtn label="Run & Debug" onClick={() => handleAnchor("run-and-debug")} />
                  <SidebarAnchorBtn label="Using .sql files" onClick={() => handleAnchor("sql-files")} />
                </div>
              )}
            </div>
          )}

          {/* PLATFORM */}
          {onJumpSection && (
            <div>
              <button
                type="button"
                onClick={() => toggleGroup("platform")}
                className="w-full px-2 py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#8b949e] hover:text-[#f0f2f5]"
              >
                <span>Platform</span>
                {openGroups.platform ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
              {openGroups.platform && (
                <div className="mt-0.5 space-y-0.5 pl-1">
                  <SidebarAnchorBtn label="Platform highlights" onClick={() => handleAnchor("highlights")} />
                  <SidebarAnchorBtn label="Recent projects" onClick={() => handleAnchor("recent-projects")} />
                  <SidebarAnchorBtn label="Security & isolation" onClick={() => handleAnchor("security")} />
                  <SidebarAnchorBtn label="Developer reviews" onClick={() => handleAnchor("reviews")} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Account / Sign Up */}
      <div className="p-3.5 border-t border-[#232834] space-y-2 bg-[#0a0c10]">
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleNav("profile")}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90"
            >
              <span className="w-[30px] h-[30px] rounded-full bg-[#F2B441] text-[#0a0c10] text-[11px] font-bold flex items-center justify-center shrink-0">
                {initials}
              </span>
              <div className="min-w-0">
                <div className="text-[12.5px] font-medium text-[#f0f2f5] truncate">{user.name}</div>
                <div className="text-[11px] text-[#8b949e] truncate">{user.email}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              title="Sign out"
              className="p-1.5 rounded-[6px] hover:bg-[#181c24] text-[#8b949e] hover:text-[#ff7a8a]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => (onOpenAuthModal ? onOpenAuthModal("register") : void demoLogin())}
              className="w-full py-1.5 px-3 rounded-[6px] bg-[#F2B441] hover:bg-[#FACC15] text-[#0a0c10] text-[12.5px] font-semibold transition"
            >
              Sign Up Free
            </button>
            <button
              type="button"
              onClick={() => (onOpenAuthModal ? onOpenAuthModal("login") : void demoLogin())}
              className="w-full py-1.5 px-3 rounded-[6px] bg-[#181c24] hover:bg-[#232834] border border-[#232834] text-[#f0f2f5] text-[12.5px] font-medium flex items-center justify-center gap-1.5 transition"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block w-[248px] shrink-0 h-full">{sidebarContent}</aside>

      <div className="md:hidden fixed top-0 left-0 right-0 z-30 h-[52px] bg-[#0d1016] border-b border-[#232834] px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => void handleNav("home")}
          className="flex items-center gap-2"
        >
          <CourceLinkLogo size={24} />
          <span className="text-[15px] font-semibold text-[#f0f2f5]">CourceLink</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-1.5 rounded-[6px] bg-[#181c24] border border-[#232834] text-[#f0f2f5]"
          aria-label="Open navigation sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/65" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-[260px] h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 p-1 rounded-[6px] bg-[#181c24] text-[#8b949e]"
              aria-label="Close navigation sidebar"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}

function SidebarNavBtn({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full h-[30px] px-2.5 rounded-[6px] flex items-center gap-2 text-[13px] transition ${
        active
          ? "bg-[#181c24] text-[#f0f2f5] border-l-2 border-[#F2B441]"
          : "text-[#8b949e] hover:text-[#f0f2f5] hover:bg-[#11141a]"
      }`}
    >
      <span className={active ? "text-[#F2B441]" : ""}>{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function SidebarAnchorBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-[28px] pl-7 pr-2 rounded-[6px] text-left text-[12.5px] text-[#8b949e] hover:text-[#F2B441] hover:bg-[#11141a] transition truncate"
    >
      {label}
    </button>
  );
}
