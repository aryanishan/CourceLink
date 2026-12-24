"use client";

import React from "react";
import { AlertTriangle, Cloud, HardDrive } from "lucide-react";
import { useIdeStore } from "@/store/useIdeStore";

export function SyncConflictModal() {
  const { syncConflicts, resolveConflict } = useIdeStore();
  if (syncConflicts.length === 0) return null;

  const conflict = syncConflicts[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="max-w-3xl w-full bg-[#11141a] border border-[#F2B441] rounded-[10px] overflow-hidden">
        <div className="px-5 py-4 bg-[#181c24] border-b border-[#232834] flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-[#F2B441]" />
          <div>
            <h3 className="text-[14px] font-semibold text-[#f0f2f5]">
              Sync Conflict Detected: {conflict.path}
            </h3>
            <p className="text-[12px] text-[#8b949e]">
              Optimistic concurrency prevented silently overwriting newer cloud changes (cloud v{conflict.cloud_file.version}).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 max-h-[60vh] overflow-auto">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#F2B441]">
              <HardDrive className="w-3.5 h-3.5" /> Your Local / Unsaved Version
            </div>
            <pre className="p-3 rounded-[6px] bg-[#0a0c10] border border-[#232834] text-[12px] font-mono text-[#f0f2f5] overflow-auto max-h-64 whitespace-pre-wrap">
              {conflict.local_content}
            </pre>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#72D690]">
              <Cloud className="w-3.5 h-3.5" /> Cloud Version (v{conflict.cloud_file.version})
            </div>
            <pre className="p-3 rounded-[6px] bg-[#0a0c10] border border-[#232834] text-[12px] font-mono text-[#f0f2f5] overflow-auto max-h-64 whitespace-pre-wrap">
              {conflict.cloud_file.content}
            </pre>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-[#0a0c10] border-t border-[#232834] flex justify-end gap-3">
          <button
            type="button"
            onClick={() => void resolveConflict(conflict.path, "keep_cloud")}
            className="px-4 py-2 rounded-[6px] bg-[#181c24] hover:bg-[#232834] text-[12px] font-medium text-[#72D690] border border-[#232834]"
          >
            Keep Cloud Version
          </button>
          <button
            type="button"
            onClick={() => void resolveConflict(conflict.path, "keep_local")}
            className="px-4 py-2 rounded-[6px] bg-[#F2B441] hover:bg-[#FACC15] text-[12px] font-semibold text-[#0a0c10]"
          >
            Keep Local &amp; Overwrite Cloud
          </button>
        </div>
      </div>
    </div>
  );
}
