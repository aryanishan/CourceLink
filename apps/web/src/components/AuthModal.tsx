"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { CourceLinkLogo } from "@/components/CourceLinkLogo";
import { useIdeStore } from "@/store/useIdeStore";

interface AuthModalProps {
  open: boolean;
  initialMode: "login" | "register";
  onClose: () => void;
}

export function AuthModal({ open, initialMode, onClose }: AuthModalProps) {
  const { demoLogin, login, register, authLoading, authError } = useIdeStore();
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (open) {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "login") {
      await login(email, password);
    } else {
      await register(email, name, password);
    }
    if (useIdeStore.getState().user) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[#11141a] border border-[#232834] rounded-[10px] p-6 space-y-5 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-[6px] hover:bg-[#181c24] text-[#8b949e]"
          aria-label="Close sign in dialog"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <CourceLinkLogo size={28} />
          <div>
            <h2 className="text-[18px] font-semibold text-[#f0f2f5]">
              {mode === "login" ? "Sign in to CourceLink" : "Create your CourceLink account"}
            </h2>
            <p className="text-[12px] text-[#8b949e]">
              Save cloud projects, track SQL progress &amp; debug across devices.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            await demoLogin();
            if (useIdeStore.getState().user) onClose();
          }}
          disabled={authLoading}
          className="w-full py-2.5 px-4 rounded-[6px] bg-[#F2B441] hover:bg-[#f5bf5b] text-[#0a0c10] font-semibold text-[13px] transition disabled:opacity-60"
        >
          {authLoading ? "Provisioning workspace..." : "Continue with Instant Demo"}
        </button>

        <div className="relative flex items-center">
          <div className="flex-grow border-t border-[#232834]" />
          <span className="px-3 text-[11px] text-[#8b949e] uppercase tracking-wider">or with email</span>
          <div className="flex-grow border-t border-[#232834]" />
        </div>

        {authError && (
          <div className="p-2.5 rounded-[6px] bg-[#0a0c10] border border-[#FF7A8A] text-[#FF7A8A] text-[12px]">
            {authError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === "register" && (
            <div>
              <label className="block text-[12px] text-[#8b949e] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ada Lovelace"
                className="w-full px-3 py-2 rounded-[6px] bg-[#0a0c10] border border-[#232834] text-[13px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
              />
            </div>
          )}
          <div>
            <label className="block text-[12px] text-[#8b949e] mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 rounded-[6px] bg-[#0a0c10] border border-[#232834] text-[13px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
            />
          </div>
          <div>
            <label className="block text-[12px] text-[#8b949e] mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3 py-2 rounded-[6px] bg-[#0a0c10] border border-[#232834] text-[13px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
            />
          </div>
          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-2 px-4 rounded-[6px] bg-[#181c24] hover:bg-[#313852] border border-[#232834] text-[#f0f2f5] text-[13px] font-medium transition"
          >
            {mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div className="text-center text-[12px] text-[#8b949e]">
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
  );
}
