"use client";

import React, { useState } from "react";
import { FolderPlus, X } from "lucide-react";
import { useIdeStore } from "@/store/useIdeStore";

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
}

const TEMPLATES = [
  { id: "blank", name: "Blank Workspace", desc: "Clean empty workspace — add only the files you want" },
  { id: "python", name: "Python Project", desc: "Clean main.py workspace" },
  { id: "cpp", name: "C++20 Project", desc: "Managed g++ C++20 starter" },
  { id: "web", name: "Web (HTML/CSS/JS)", desc: "Live sandboxed browser preview" },
  { id: "sql", name: "SQL Analytics", desc: "Query starter for SQL Lab" },
];

export function NewProjectModal({ open, onClose }: NewProjectModalProps) {
  const { createProject, setActiveScreen } = useIdeStore();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [template, setTemplate] = useState("blank");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createProject(name.trim() || "New Project", description, template);
      setName("");
      setDescription("");
      setActiveScreen(template === "sql" ? "sql" : "editor");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-[#11141a] border border-[#232834] rounded-[10px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#232834] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-[#F2B441]" />
            <h2 className="text-[15px] font-semibold text-[#f0f2f5]">New Cloud Project</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[6px] hover:bg-[#181c24] text-[#8b949e]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#8b949e] mb-1">Project Name</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. dsa-practice or sales-analysis"
              className="w-full px-3 py-2 rounded-[6px] bg-[#0a0c10] border border-[#232834] text-[13px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#8b949e] mb-1">
              Description (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Algorithms, SQL exercises, or multi-file app"
              className="w-full px-3 py-2 rounded-[6px] bg-[#0a0c10] border border-[#232834] text-[13px] text-[#f0f2f5] focus:outline-none focus:border-[#F2B441]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#8b949e] mb-2">Starter Template</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={`p-2.5 rounded-[8px] border text-left transition ${
                    template === t.id
                      ? "bg-[#181c24] border-[#F2B441] text-[#f0f2f5]"
                      : "bg-[#0a0c10] border-[#232834] text-[#8b949e] hover:text-[#f0f2f5]"
                  }`}
                >
                  <div className="text-[13px] font-semibold">{t.name}</div>
                  <div className="text-[11px] text-[#8b949e]">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-[6px] bg-[#181c24] border border-[#232834] text-[13px] text-[#8b949e]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded-[6px] bg-[#F2B441] text-[13px] font-semibold text-[#0a0c10]"
            >
              {submitting ? "Creating..." : "Create project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
