"use client";

import React from "react";
import { AlertTriangle, Cloud, HardDrive } from "lucide-react";
import { useIdeStore } from "@/store/useIdeStore";

export function SyncConflictModal() {
  const { syncConflicts, resolveConflict } = useIdeStore();
  if (syncConflicts.length === 0) return null;

  const conflict = syncConflicts[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-3xl w-full bg-[#111827] border border-amber-500/40 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-amber-500/10 border-b border-slate-800 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">Sync Conflict Detected: {conflict.path}</h3>
            <p className="text-xs text-slate-400">
              Optimistic concurrency prevented silently overwriting newer cloud changes (cloud v{conflict.cloud_file.version}).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 max-h-[60vh] overflow-auto">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-400">
              <HardDrive className="w-3.5 h-3.5" /> Your Local / Unsaved Version
            </div>
            <pre className="p-3 rounded-lg bg-[#0b0f17] border border-slate-800 text-xs font-mono text-slate-200 overflow-auto max-h-64 whitespace-pre-wrap">
              {conflict.local_content}
            </pre>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <Cloud className="w-3.5 h-3.5" /> Cloud Version (v{conflict.cloud_file.version})
            </div>
            <pre className="p-3 rounded-lg bg-[#0b0f17] border border-slate-800 text-xs font-mono text-slate-200 overflow-auto max-h-64 whitespace-pre-wrap">
              {conflict.cloud_file.content}
            </pre>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[#0b0f17] border-t border-slate-800 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => void resolveConflict(conflict.path, "keep_cloud")}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-emerald-300 border border-slate-700"
          >
            Keep Cloud Version
          </button>
          <button
            type="button"
            onClick={() => void resolveConflict(conflict.path, "keep_local")}
            className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-slate-950"
          >
            Keep Local & Overwrite Cloud
          </button>
        </div>
      </div>
    </div>
  );
}
