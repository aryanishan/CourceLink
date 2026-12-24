"use client";

import React, { useState } from "react";
import {
  Code2,
  Database,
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
}

export function AppSidebar({ onOpenAuthModal }: AppSidebarProps) {
  const {
    user,
    logout,
    demoLogin,
    activeScreen,
    setActiveScreen,
    setCommandPaletteOpen,
  } = useIdeStore();

  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: ActiveScreen; label: string; icon: React.ReactNode }[] = [
    { id: "home", label: "Home", icon: <Home className="w-4 h-4" /> },
    { id: "editor", label: "Code Editor", icon: <Code2 className="w-4 h-4" /> },
    { id: "sql", label: "SQL Lab", icon: <Database className="w-4 h-4" /> },
    { id: "practice", label: "SQL Practice", icon: <Trophy className="w-4 h-4" /> },
    { id: "profile", label: "Profile", icon: <UserIcon className="w-4 h-4" /> },
  ];

  const handleNav = async (id: ActiveScreen) => {
    setMobileOpen(false);
    if (!user && id !== "home") {
      await demoLogin();
    }
    setActiveScreen(id);
  };

  const initials = (user?.name || "YN")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[#1F2435] border-r border-[#343B55] select-none">
      <div className="p-4 space-y-5">
        {/* Brand */}
        <button
          type="button"
          onClick={() => void handleNav("home")}
          className="w-full flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441] rounded-[6px]"
        >
          <CourceLinkLogo size={28} />
          <div>
            <div className="text-[15px] font-semibold text-[#E9EBF4] leading-tight">
              CourceLink
            </div>
            <div className="text-[11px] text-[#9BA3C0]">IDE + SQL Platform</div>
          </div>
        </button>

        {/* Search Trigger */}
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="w-full h-[34px] px-3 rounded-[6px] bg-[#171B28] border border-[#343B55] hover:border-[#4c567a] text-[12px] text-[#9BA3C0] flex items-center justify-between transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441]"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Search files...</span>
          </span>
          <span className="font-mono text-[10px]">Ctrl K</span>
        </button>

        {/* Navigation Links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleNav(item.id)}
                className={`relative w-full h-[36px] px-3 rounded-[6px] flex items-center gap-2.5 text-[13.5px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2B441] ${
                  active
                    ? "bg-[#272D42] text-[#E9EBF4]"
                    : "text-[#9BA3C0] hover:bg-[#272D42]/60 hover:text-[#E9EBF4]"
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-[#F2B441]" />
                )}
                <span className={active ? "text-[#F2B441]" : ""}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Account / Visitor CTA */}
      <div className="p-3.5 border-t border-[#343B55] space-y-2.5">
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleNav("profile")}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90"
            >
              <span className="w-[32px] h-[32px] rounded-full bg-[#B79CFF] text-[#171B28] text-[12px] font-semibold flex items-center justify-center shrink-0">
                {initials}
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[#E9EBF4] truncate">{user.name}</div>
                <div className="text-[11px] text-[#9BA3C0] truncate">{user.email}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              title="Sign out"
              className="p-1.5 rounded-[6px] hover:bg-[#272D42] text-[#9BA3C0] hover:text-[#FF7A8A]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => (onOpenAuthModal ? onOpenAuthModal("register") : void demoLogin())}
              className="w-full py-2 px-3 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#171B28] text-[12.5px] font-semibold transition"
            >
              Sign Up Free
            </button>
            <button
              type="button"
              onClick={() => (onOpenAuthModal ? onOpenAuthModal("login") : void demoLogin())}
              className="w-full py-1.5 px-3 rounded-[6px] bg-[#272D42] hover:bg-[#313852] border border-[#343B55] text-[#E9EBF4] text-[12.5px] font-medium flex items-center justify-center gap-1.5 transition"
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
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:block w-[236px] shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile Compact Header + Slide-Over Drawer */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-30 h-[52px] bg-[#1F2435] border-b border-[#343B55] px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => void handleNav("home")}
          className="flex items-center gap-2"
        >
          <CourceLinkLogo size={24} />
          <span className="text-[15px] font-semibold text-[#E9EBF4]">CourceLink</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-1.5 rounded-[6px] bg-[#272D42] border border-[#343B55] text-[#E9EBF4]"
          aria-label="Open navigation sidebar"
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/55" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-[250px] h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 p-1 rounded-[6px] bg-[#272D42] text-[#9BA3C0]"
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
