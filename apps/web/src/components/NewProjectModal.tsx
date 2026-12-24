"use client";

import React, { useState } from "react";
import { FolderPlus, X } from "lucide-react";
import { useIdeStore } from "@/store/useIdeStore";

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
}

const TEMPLATES = [
  { id: "polyglot", name: "Polyglot Starter", desc: "Python, C++, Java, JS, HTML & SQL" },
  { id: "python", name: "Python Project", desc: "Clean main.py workspace" },
  { id: "cpp", name: "C++20 Project", desc: "Managed g++ C++20 starter" },
  { id: "web", name: "Web (HTML/CSS/JS)", desc: "Live sandboxed browser preview" },
  { id: "sql", name: "SQL Analytics", desc: "Query starter for SQL Lab" },
];

export function NewProjectModal({ open, onClose }: NewProjectModalProps) {
  const { createProject, setActiveScreen } = useIdeStore();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [template, setTemplate] = useState("polyglot");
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
      <div className="max-w-lg w-full bg-[#1F2435] border border-[#343B55] rounded-[10px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#343B55] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-[#F2B441]" />
            <h2 className="text-[15px] font-semibold text-[#E9EBF4]">New Cloud Project</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-[6px] hover:bg-[#272D42] text-[#9BA3C0]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#9BA3C0] mb-1">Project Name</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. dsa-practice or sales-analysis"
              className="w-full px-3 py-2 rounded-[6px] bg-[#171B28] border border-[#343B55] text-[13px] text-[#E9EBF4] focus:outline-none focus:border-[#F2B441]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#9BA3C0] mb-1">
              Description (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Algorithms, SQL exercises, or multi-file app"
              className="w-full px-3 py-2 rounded-[6px] bg-[#171B28] border border-[#343B55] text-[13px] text-[#E9EBF4] focus:outline-none focus:border-[#F2B441]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#9BA3C0] mb-2">Starter Template</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={`p-2.5 rounded-[8px] border text-left transition ${
                    template === t.id
                      ? "bg-[#272D42] border-[#F2B441] text-[#E9EBF4]"
                      : "bg-[#171B28] border-[#343B55] text-[#9BA3C0] hover:text-[#E9EBF4]"
                  }`}
                >
                  <div className="text-[13px] font-semibold">{t.name}</div>
                  <div className="text-[11px] text-[#9BA3C0]">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-[6px] bg-[#272D42] border border-[#343B55] text-[13px] text-[#9BA3C0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded-[6px] bg-[#F2B441] text-[13px] font-semibold text-[#171B28]"
            >
              {submitting ? "Creating..." : "Create project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
