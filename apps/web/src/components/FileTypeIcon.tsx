"use client";

import React from "react";
import {
  Archive,
  BookOpen,
  Braces,
  Database,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  Globe,
  Hash,
  Image as ImageIcon,
  Settings2,
  Terminal,
} from "lucide-react";

// Crisp graphic file icons matching VS Code Explorer conventions
export function FileTypeIcon({ filename, className = "" }: { filename: string; className?: string }) {
  const baseName = (filename.split("/").pop() || filename).trim().toLowerCase();
  const ext = baseName.includes(".") ? baseName.split(".").pop() || "" : "";

  // Special config / dotfile / project filenames
  if (baseName === ".gitignore" || baseName === ".gitattributes" || baseName === ".gitmodules") {
    return (
      <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
        <path
          fill="#F1502F"
          d="M21.62 11.11 12.89 2.38a1.29 1.29 0 0 0-1.82 0L9.25 4.2l2.31 2.31a1.53 1.53 0 0 1 1.94 1.95l2.22 2.22a1.54 1.54 0 1 1-.92.87l-2.08-2.08v5.47a1.54 1.54 0 1 1-1.27-.04V9.34a1.54 1.54 0 0 1-.84-2.02L8.35 5.06 2.38 11.03a1.29 1.29 0 0 0 0 1.82l8.73 8.73a1.29 1.29 0 0 0 1.82 0l8.69-8.65a1.29 1.29 0 0 0 0-1.82Z"
        />
      </svg>
    );
  }

  if (
    baseName.startsWith("docker-compose") ||
    baseName === "dockerfile" ||
    baseName.endsWith(".dockerfile") ||
    baseName === ".dockerignore"
  ) {
    return (
      <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
        <path
          fill="#2496ED"
          d="M13.98 11.08h2.12v-2.1h-2.12v2.1Zm-2.9 0h2.12v-2.1h-2.12v2.1Zm-2.96 0h2.12v-2.1H8.12v2.1Zm-2.92 0h2.12v-2.1H5.2v2.1Zm0-2.9h2.12v-2.1H5.2v2.1Zm2.92 0h2.12v-2.1H8.12v2.1Zm2.96 0h2.12v-2.1h-2.12v2.1Zm0-2.9h2.12v-2.1h-2.12v2.1Zm10.7 6.08c-.48-.32-1.58-.43-2.42-.26-.12-.86-.63-1.61-1.48-2.25l-.31-.2-.21.3c-.4.58-.53 1.54-.41 2.25.07.43.25.87.52 1.2-.36.2-.84.33-1.45.34H2.32l-.06.35c-.18 1.07-.03 4.38 2.41 6.32 1.38 1.1 3.31 1.68 5.56 1.68 5.29 0 9.19-2.44 10.97-6.86.72.01 2.25.01 3.04-1.51.05-.09.16-.36.21-.48l-.67-.88Z"
        />
      </svg>
    );
  }

  if (baseName.startsWith(".env")) {
    return <Settings2 className={`w-4 h-4 shrink-0 text-[#9BA3C0] ${className}`} />;
  }

  switch (ext) {
    case "ipynb":
      return (
        <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
          <rect x="4" y="3" width="16" height="18" rx="2.5" fill="#181c24" stroke="#F37626" strokeWidth="1.6" />
          <path fill="#F37626" d="M7.5 8.2C9.2 6.8 14.8 6.8 16.5 8.2c-1.8.8-7.2.8-9 0Zm0 7.6c1.8-.8 7.2-.8 9 0-1.7 1.4-7.3 1.4-9 0Z" />
          <circle cx="15.8" cy="12" r="1.4" fill="#F2B441" />
          <circle cx="8.2" cy="12" r="1.1" fill="#8b949e" />
        </svg>
      );

    case "md":
    case "mdx":
    case "markdown":
      return (
        <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
          <path
            fill="#6FA8FF"
            d="M3 6.5h2.2l2.3 3.2 2.3-3.2H12v11h-2.1V9.9L7.5 13.1 5.1 9.9v7.6H3v-11Zm14.8 0h2.1v6.2h2.6l-3.65 4.8-3.65-4.8h2.6V6.5Z"
          />
        </svg>
      );

    case "yml":
    case "yaml":
    case "toml":
    case "ini":
    case "cfg":
    case "conf":
    case "properties":
      return <Settings2 className={`w-4 h-4 shrink-0 text-[#B79CFF] ${className}`} />;

    case "xml":
    case "xsl":
    case "xaml":
    case "plist":
      return <Braces className={`w-4 h-4 shrink-0 text-[#FF8F7D] ${className}`} />;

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
            d="M12.1 22c4.1 0 3.8-1.8 3.8-1.8l-.01-1.86h-3.88v-.56h5.42S20 18.07 20 14.3c0-3.77-2.25-3.63-2.25-3.63h-1.34v1.75s.07 2.25-2.21 2.25h-3.81s-2.14-.03-2.14 2.07v3.49S7.93 22 12.1 22Zm2.12-1.13a.72.72 0 1 1 0-1.44.72.72 0 0 1 0-1.44Z"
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
    case "jsx":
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
    case "scss":
    case "sass":
      return <Hash className={`w-4 h-4 shrink-0 text-[#6FA8FF] ${className}`} />;

    case "json":
    case "jsonc":
      return <Braces className={`w-4 h-4 shrink-0 text-[#F0DB6A] ${className}`} />;

    case "csv":
    case "tsv":
    case "parquet":
    case "xls":
    case "xlsx":
    case "xlsm":
    case "ods":
      return <FileSpreadsheet className={`w-4 h-4 shrink-0 text-[#72D690] ${className}`} />;

    case "pdf":
    case "epub":
    case "mobi":
      return <BookOpen className={`w-4 h-4 shrink-0 text-[#FF7A8A] ${className}`} />;

    case "doc":
    case "docx":
    case "odt":
    case "rtf":
    case "ppt":
    case "pptx":
    case "odp":
      return <FileText className={`w-4 h-4 shrink-0 text-[#6FA8FF] ${className}`} />;

    case "png":
    case "jpg":
    case "jpeg":
    case "gif":
    case "webp":
    case "bmp":
    case "ico":
    case "avif":
    case "svg":
    case "psd":
    case "fig":
      return <ImageIcon className={`w-4 h-4 shrink-0 text-[#B79CFF] ${className}`} />;

    case "mp4":
    case "mkv":
    case "mov":
    case "webm":
    case "mp3":
    case "wav":
    case "flac":
      return <Film className={`w-4 h-4 shrink-0 text-[#F2B441] ${className}`} />;

    case "zip":
    case "tar":
    case "gz":
    case "tgz":
    case "7z":
    case "rar":
    case "jar":
      return <Archive className={`w-4 h-4 shrink-0 text-[#F2B441] ${className}`} />;

    case "go":
    case "rs":
    case "php":
    case "rb":
    case "kt":
    case "kts":
    case "swift":
    case "dart":
    case "cs":
    case "lua":
    case "r":
    case "jl":
    case "hs":
    case "ex":
    case "zig":
    case "sol":
    case "vue":
    case "svelte":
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

// VS Code-style outline/accent folder icons
export function FolderTypeIcon({
  name,
  isOpen = false,
  className = "",
}: {
  name: string;
  isOpen?: boolean;
  className?: string;
}) {
  const clean = name.trim().toLowerCase();

  let badgeColor: string | null = null;
  let badgeKind: "grid" | "dot" | null = null;
  if (clean === "apps" || clean === "packages" || clean === "modules") {
    badgeColor = "#FF7A8A";
    badgeKind = "grid";
  } else if (clean === "api" || clean === "server" || clean === "backend") {
    badgeColor = "#FF7A8A";
    badgeKind = "dot";
  } else if (clean === "web" || clean === "client" || clean === "frontend") {
    badgeColor = "#6FA8FF";
    badgeKind = "dot";
  } else if (clean === "src" || clean === "lib" || clean === "components") {
    badgeColor = "#F2B441";
    badgeKind = "dot";
  } else if (clean === "infra" || clean === "docker" || clean === "deploy") {
    badgeColor = "#4FD1B8";
    badgeKind = "dot";
  } else if (clean === "node_modules" || clean === ".venv" || clean === "venv") {
    badgeColor = "#72D690";
    badgeKind = "dot";
  } else if (clean === "dist" || clean === "build" || clean === "out" || clean === "target") {
    badgeColor = "#FF8F7D";
    badgeKind = "dot";
  } else if (clean === ".vscode" || clean === ".agents" || clean === ".github") {
    badgeColor = "#569CD6";
    badgeKind = "dot";
  }

  return (
    <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${className}`} aria-hidden="true">
      {isOpen ? (
        <path
          fill="none"
          stroke={badgeColor || "#9BA3C0"}
          strokeWidth="1.75"
          strokeLinejoin="round"
          d="M3.5 7.5a2 2 0 0 1 2-2h4l1.8 2H18.5a2 2 0 0 1 2 2v1.2H7.2a1.8 1.8 0 0 0-1.7 1.2L3.5 18.2V7.5Zm2 10.7 1.9-5.8h13.1l-1.9 5.8a1.5 1.5 0 0 1-1.4 1H5.5Z"
        />
      ) : (
        <path
          fill="none"
          stroke="#9BA3C0"
          strokeWidth="1.75"
          strokeLinejoin="round"
          d="M3.5 7a2 2 0 0 1 2-2h4l1.8 2H18.5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7Z"
        />
      )}
      {badgeKind === "grid" && badgeColor && (
        <g fill={badgeColor}>
          <rect x="13" y="11" width="2.4" height="2.4" rx="0.5" />
          <rect x="16.4" y="11" width="2.4" height="2.4" rx="0.5" />
          <rect x="13" y="14.4" width="2.4" height="2.4" rx="0.5" />
          <rect x="16.4" y="14.4" width="2.4" height="2.4" rx="0.5" />
        </g>
      )}
      {badgeKind === "dot" && badgeColor && !isOpen && (
        <circle cx="17.2" cy="15.2" r="2.6" fill={badgeColor} />
      )}
    </svg>
  );
}
