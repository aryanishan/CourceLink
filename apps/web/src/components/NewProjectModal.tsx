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
  const { createProject } = useIdeStore();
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
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-[#111827] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">Create Cloud Workspace</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Workspace Name</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. DSA Practice or Analytics Lab"
              className="w-full px-3 py-2 rounded-lg bg-[#0b0f17] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Description (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Algorithms, SQL exercises, or multi-file app"
              className="w-full px-3 py-2 rounded-lg bg-[#0b0f17] border border-slate-700 text-sm text-white focus:outline-none focus:border-sky-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">Starter Template</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    template === t.id
                      ? "bg-sky-500/15 border-sky-500/50 text-white"
                      : "bg-[#0b0f17] border-slate-800 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  <div className="text-xs font-semibold">{t.name}</div>
                  <div className="text-[11px] text-slate-400">{t.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-slate-950"
            >
              {submitting ? "Creating..." : "Create Workspace"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
