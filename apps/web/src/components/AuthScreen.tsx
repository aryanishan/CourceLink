"use client";

import React, { useState } from "react";
import { Code2, Database, FolderGit2, ShieldCheck } from "lucide-react";
import { CourceLinkLogo } from "@/components/CourceLinkLogo";
import { useIdeStore } from "@/store/useIdeStore";

export function AuthScreen() {
  const { demoLogin, login, register, authLoading, authError } = useIdeStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") {
      await login(email, password);
    } else {
      await register(email, name, password);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#171B28] text-[#E9EBF4] flex items-center justify-center p-6 overflow-auto">
      <div className="max-w-[1100px] w-full grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        {/* Left: Product Positioning */}
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <CourceLinkLogo size={38} />
            <span className="text-[22px] font-semibold tracking-tight text-[#E9EBF4]">
              CourceLink
            </span>
          </div>

          <h1 className="text-[36px] md:text-[42px] font-semibold tracking-tight text-[#E9EBF4] leading-tight">
            One IDE. Every language. <span className="text-[#F2B441]">Zero setup.</span>
          </h1>
          <p className="text-[#9BA3C0] text-[14px] leading-relaxed">
            Name a file and start coding — the extension picks the language and managed runtime automatically. Switch seamlessly between multi-file execution, debugging, and an interactive SQL Practice Lab.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <FeatureCard
              icon={<Code2 className="w-4 h-4 text-[#6FA8FF]" />}
              title="Auto Language Detection"
              desc="Python, C++, C, Java, JS/TS, Go, SQL — zero compiler pickers."
            />
            <FeatureCard
              icon={<Database className="w-4 h-4 text-[#4FD1B8]" />}
              title="First-Class SQL Lab"
              desc="PostgreSQL (PGlite), DuckDB-Wasm & isolated SQLite practice grader."
            />
            <FeatureCard
              icon={<FolderGit2 className="w-4 h-4 text-[#F2B441]" />}
              title="Local + Cloud Workspaces"
              desc="Open folder, cloud autosave, ZIP import/export & conflict-safe sync."
            />
            <FeatureCard
              icon={<ShieldCheck className="w-4 h-4 text-[#B79CFF]" />}
              title="Isolated Run & Debug"
              desc="Breakpoints, trace inspector & strict execution isolation."
            />
          </div>
        </div>

        {/* Right: Auth Card */}
        <div className="bg-[#1F2435] border border-[#343B55] rounded-[10px] p-7 space-y-5">
          <div>
            <h2 className="text-[18px] font-semibold text-[#E9EBF4]">
              {mode === "login" ? "Sign in to CourceLink" : "Create your CourceLink account"}
            </h2>
            <p className="text-[12px] text-[#9BA3C0] mt-1">
              Start immediately with the Demo Workspace or sign in with your credentials.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void demoLogin()}
            disabled={authLoading}
            className="w-full py-2.5 px-4 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#171B28] font-semibold text-[13px] transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {authLoading ? "Provisioning workspace..." : "Launch Demo Workspace"}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#343B55]" />
            <span className="px-3 text-[11px] text-[#9BA3C0] uppercase tracking-wider">or with email</span>
            <div className="flex-grow border-t border-[#343B55]" />
          </div>

          {authError && (
            <div className="p-3 rounded-[6px] bg-[#171B28] border border-[#FF7A8A] text-[#FF7A8A] text-[12px]">
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <div>
                <label className="block text-[12px] font-medium text-[#9BA3C0] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#171B28] border border-[#343B55] text-[13px] text-[#E9EBF4] focus:outline-none focus:border-[#F2B441]"
                />
              </div>
            )}
            <div>
              <label className="block text-[12px] font-medium text-[#9BA3C0] mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 rounded-[6px] bg-[#171B28] border border-[#343B55] text-[13px] text-[#E9EBF4] focus:outline-none focus:border-[#F2B441]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[#9BA3C0] mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3 py-2 rounded-[6px] bg-[#171B28] border border-[#343B55] text-[13px] text-[#E9EBF4] focus:outline-none focus:border-[#F2B441]"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 px-4 rounded-[6px] bg-[#272D42] hover:bg-[#313852] text-[#E9EBF4] font-medium text-[13px] border border-[#343B55] transition"
            >
              {mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <div className="text-center text-[12px] text-[#9BA3C0]">
            {mode === "login" ? (
              <>
                New here?{" "}
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="text-[#F2B441] hover:underline font-medium"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="text-[#F2B441] hover:underline font-medium"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="p-3.5 rounded-[10px] bg-[#1F2435] border border-[#343B55] space-y-1">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-[#E9EBF4]">
        {icon}
        {title}
      </div>
      <p className="text-[12px] text-[#9BA3C0] leading-relaxed">{desc}</p>
    </div>
  );
}
