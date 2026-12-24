"use client";

import React, { useState } from "react";
import { Code2, Database, FolderGit2, ShieldCheck, Sparkles } from "lucide-react";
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
    <div className="min-h-screen w-full bg-[#070b12] text-slate-100 flex items-center justify-center p-6 overflow-auto">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        {/* Left: Product Positioning */}
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Universal IDE + SQL & Database Practice Platform v2.0
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-white leading-tight">
            One IDE. Every language. <span className="text-sky-400">Zero environment setup.</span>
          </h1>
          <p className="text-slate-400 text-base leading-relaxed">
            Create files by extension — the platform detects your language and provisions the right managed runtime automatically. Switch seamlessly between multi-file code execution and an interactive SQL Lab powered by PostgreSQL (PGlite), SQLite, and DuckDB.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <FeatureCard
              icon={<Code2 className="w-4 h-4 text-sky-400" />}
              title="Auto Language Detection"
              desc="Python, C++, C, Java, JS/TS, Go, HTML — zero compiler pickers."
            />
            <FeatureCard
              icon={<Database className="w-4 h-4 text-emerald-400" />}
              title="First-Class SQL Lab"
              desc="PGlite PostgreSQL, DuckDB-Wasm & isolated SQLite practice grader."
            />
            <FeatureCard
              icon={<FolderGit2 className="w-4 h-4 text-amber-400" />}
              title="Local + Cloud Workspaces"
              desc="File System Access API, ZIP import/export, and conflict-safe sync."
            />
            <FeatureCard
              icon={<ShieldCheck className="w-4 h-4 text-violet-400" />}
              title="Isolated Execution Planes"
              desc="Strict separation between control DB, code workers, and learner SQL."
            />
          </div>
        </div>

        {/* Right: Auth Card */}
        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-7 shadow-2xl space-y-5">
          <div>
            <h2 className="text-xl font-semibold text-white">
              {mode === "login" ? "Sign in to your workspace" : "Create your developer account"}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Start immediately with the Demo Workspace or sign in with your credentials.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void demoLogin()}
            disabled={authLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {authLoading ? "Provisioning workspace..." : "Launch Instant Demo Workspace"}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-800" />
            <span className="px-3 text-xs text-slate-500 uppercase tracking-wider">or with email</span>
            <div className="flex-grow border-t border-slate-800" />
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {authError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                  className="w-full px-3 py-2 rounded-lg bg-[#0b0f17] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 rounded-lg bg-[#0b0f17] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3 py-2 rounded-lg bg-[#0b0f17] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-500"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-sm border border-slate-700 transition"
            >
              {mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <div className="text-center text-xs text-slate-400">
            {mode === "login" ? (
              <>
                New here?{" "}
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="text-sky-400 hover:underline font-medium"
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
                  className="text-sky-400 hover:underline font-medium"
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
    <div className="p-3.5 rounded-xl bg-[#111827] border border-slate-800/80 space-y-1">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
        {icon}
        {title}
      </div>
      <p className="text-xs text-slate-400 leading-relaxed">{desc}</p>
    </div>
  );
}
