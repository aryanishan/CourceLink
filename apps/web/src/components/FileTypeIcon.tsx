"use client";

import React from "react";
import {
  Braces,
  Database,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Globe,
  Hash,
  Terminal,
} from "lucide-react";

// Crisp graphic file icons per language/extension (no raw ".ext" text pills)
export function FileTypeIcon({ filename, className = "" }: { filename: string; className?: string }) {
  const clean = filename.trim().toLowerCase();
  const ext = clean.includes(".") ? clean.split(".").pop() || "" : "";

  switch (ext) {
    case "py":
    case "pyw":
      return (
        <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
          <path
            fill="#4B8BBE"
            d="M11.9 2C7.8 2 8.1 3.8 8.1 3.8l.01 1.86h3.88v.56H6.57S4 5.93 4 9.7c0 3.77 2.25 3.63 2.25 3.63h1.34v-1.75s-.07-2.25 2.21-2.25h3.81s2.14.03 2.14-2.07V3.77S16.07 2 11.9 2Zm-2.12 1.13a.72.72 0 1 1 0 1.44.72.72 0 0 1 0-1.44Z"
          />
          <path
            fill="#FFD43B"
            d="M12.1 22c4.1 0 3.8-1.8 3.8-1.8l-.01-1.86h-3.88v-.56h5.42S20 18.07 20 14.3c0-3.77-2.25-3.63-2.25-3.63h-1.34v1.75s.07 2.25-2.21 2.25h-3.81s-2.14-.03-2.14 2.07v3.49S7.93 22 12.1 22Zm2.12-1.13a.72.72 0 1 1 0-1.44.72.72 0 0 1 0 1.44Z"
          />
        </svg>
      );

    case "sql":
      return <Database className={`w-4 h-4 shrink-0 text-[#4FD1B8] ${className}`} />;

    case "cpp":
    case "cc":
    case "cxx":
    case "hpp":
    case "hh":
      return (
        <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
          <path
            fill="#9B7BFF"
            d="M12 2 3.5 6.9v10.2L12 22l8.5-4.9V6.9L12 2Zm0 4.2a5.8 5.8 0 0 1 4.95 2.78l-2.14 1.24a3.32 3.32 0 1 0 0 3.56l2.14 1.24A5.8 5.8 0 1 1 12 6.2Zm4.7 4.7h.95v1.05h1.05v.95h-1.05v1.05h-.95v-1.05h-1.05v-.95h1.05V10.9Zm3 0h.95v1.05h1.05v.95h-1.05v1.05h-.95v-1.05h-1.05v-.95h1.05V10.9Z"
          />
        </svg>
      );

    case "c":
    case "h":
      return (
        <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
          <path
            fill="#6FA8FF"
            d="M12 2 3.5 6.9v10.2L12 22l8.5-4.9V6.9L12 2Zm0 4.2a5.8 5.8 0 0 1 4.95 2.78l-2.14 1.24a3.32 3.32 0 1 0 0 3.56l2.14 1.24A5.8 5.8 0 1 1 12 6.2Z"
          />
        </svg>
      );

    case "java":
      return (
        <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
          <path
            fill="#FF8F7D"
            d="M10.5 3.2c1.2 1.4-1.4 2.8-.2 4.3.7.9-.6 1.7-.6 1.7s1.9-.9 1-2.3c-.9-1.2 1-2.2-.2-3.7Zm3.3.7c1.6 1.8-1.9 3.6-.3 5.4.8.9-.7 1.8-.7 1.8s2.2-1 1.2-2.6c-1.1-1.5 1.1-2.7-.2-4.6ZM6 11.5h10.5v2.2A4.3 4.3 0 0 1 12.2 18h-1.9A4.3 4.3 0 0 1 6 13.7v-2.2Zm10.5.7H18a2 2 0 0 1 0 4h-1.5v-1.2H18a.8.8 0 0 0 0-1.6h-1.5v-1.2ZM5 19.5h13v1.6H5v-1.6Z"
          />
        </svg>
      );

    case "js":
    case "mjs":
    case "cjs":
      return (
        <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" fill="#F0DB6A" />
          <path
            fill="#0a0c10"
            d="M11.4 16.3c0 1.4-.8 2.2-2.1 2.2-.9 0-1.6-.4-2-.9l1-.7c.2.4.5.6.9.6.5 0 .8-.2.8-.9v-4.4h1.4v4.1Zm3.8.7c.7 0 1.1-.3 1.1-.8 0-.5-.4-.7-1.2-1l-.4-.2c-1.1-.4-1.8-1-1.8-2.1 0-1.1.9-1.9 2.2-1.9 1 0 1.7.3 2.1 1.1l-1 .7c-.3-.4-.6-.6-1.1-.6-.5 0-.8.3-.8.6 0 .4.3.6 1 .9l.4.2c1.3.5 2 1.1 2 2.2 0 1.3-1 2.1-2.5 2.1-1.3 0-2.1-.6-2.5-1.3l1-.7c.3.5.8.8 1.5.8Z"
          />
        </svg>
      );

    case "ts":
    case "tsx":
      return (
        <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" fill="#3178C6" />
          <path
            fill="#ffffff"
            d="M11.2 12.6H9.4v5.7H8v-5.7H6.2v-1.2h5v1.2Zm3.9 4.5c.7 0 1-.3 1-.7 0-.5-.4-.7-1.1-.9l-.4-.2c-1.1-.4-1.7-1-1.7-2 0-1 .8-1.8 2.1-1.8.9 0 1.6.3 2 1l-1 .6c-.2-.4-.5-.5-1-.5s-.7.2-.7.6.3.6 1 .8l.4.2c1.2.4 1.8 1 1.8 2.1 0 1.2-1 2-2.4 2-1.2 0-2-.5-2.3-1.2l1-.6c.3.4.7.6 1.3.6Z"
          />
        </svg>
      );

    case "html":
    case "htm":
      return <Globe className={`w-4 h-4 shrink-0 text-[#FF8F7D] ${className}`} />;

    case "css":
      return <Hash className={`w-4 h-4 shrink-0 text-[#6FA8FF] ${className}`} />;

    case "json":
      return <Braces className={`w-4 h-4 shrink-0 text-[#F0DB6A] ${className}`} />;

    case "csv":
      return <FileSpreadsheet className={`w-4 h-4 shrink-0 text-[#72D690] ${className}`} />;

    case "go":
    case "rs":
    case "php":
    case "rb":
      return <FileCode2 className={`w-4 h-4 shrink-0 text-[#4FD1B8] ${className}`} />;

    case "sh":
    case "ps1":
    case "bat":
    case "cmd":
      return <Terminal className={`w-4 h-4 shrink-0 text-[#72D690] ${className}`} />;

    default:
      return <FileText className={`w-4 h-4 shrink-0 text-[#8b949e] ${className}`} />;
  }
}
